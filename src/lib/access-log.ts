import "server-only";
import http, { type IncomingMessage, type ServerResponse } from "node:http";
import { chmodSync, mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { userIdFromToken } from "./auth";
import { isVerifiedSearchBot } from "./crawl-guard";
import { DB_PATH, dbConn } from "./db";
import { extractClientIp } from "./security-core";

/**
 * Nhật ký truy cập: IP (IPv6 gom /64), user ID, đường dẫn, mã trả về → tìm người crawl (trang /admin/access-log).
 * - File SQLite RIÊNG cạnh DB chính: backup chỉ chép shadow.db (giữ tới 60 bản) nên IP không nằm lại quá hạn trong backup.
 * - Giữ LOG_DAYS ngày rồi xoá. Đổi số này thì sửa cả chính sách bảo mật (lib/company/legal/website.ts, mục hosting).
 * - Không ghi phần sau dấu "?" (có thể chứa mã xác nhận, từ khoá tìm kiếm).
 * - Bắt ở tầng http của Node vì proxy.ts không biết mã trả về.
 */
export const LOG_DAYS = 14;
const DAY = 86_400_000;
const HOUR = 3_600_000;
const MAX_ROWS = 3_000_000; // bị bắn request liên tục cũng không đầy ổ đĩa
const MAX_QUEUE = 20_000;
const FLUSH_MS = 5000;

/** Ngưỡng cảnh báo cho một tài khoản / IP. Người học thật (12/2026) mở nhiều nhất 6 bài / giờ */
export const ALERT = { lessonsHour: 20, lessonsDay: 50, searchesHour: 200, searchesDay: 600, blockedDay: 20 } as const;

export type LogEntry = {
  at: number; // ms
  ip: string;
  token: string | null; // phiên đăng nhập, chỉ để tra user ID, không lưu
  method: string;
  path: string;
  status: number;
  ua: string;
  prefetch: boolean; // Next tải trước khi link hiện trên màn hình, không phải người dùng mở
};

const g = globalThis as unknown as {
  __accessLog?: { db: DatabaseSync; queue: LogEntry[]; hooked: boolean; alerts: { at: number; value: Promise<CrawlAlert[]> } | null };
};

function state() {
  if (g.__accessLog) return g.__accessLog;
  const file = path.join(path.dirname(DB_PATH), "access-log.db");
  mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file, { timeout: 3000 });
  chmodSync(file, 0o600);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;
    CREATE TABLE IF NOT EXISTS requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      at INTEGER NOT NULL, -- ms
      ip TEXT NOT NULL,
      user_id INTEGER, -- NULL = khách
      method TEXT NOT NULL,
      path TEXT NOT NULL,
      status INTEGER NOT NULL, -- 499 = người gọi ngắt trước khi có trả lời
      ua TEXT NOT NULL,
      kind TEXT, -- 'lesson' (mở 1 bài) | 'search' (tra câu / tìm trong bài) | NULL
      lesson_id INTEGER
    );
    CREATE INDEX IF NOT EXISTS requests_at ON requests (at);
    CREATE INDEX IF NOT EXISTS requests_user ON requests (user_id, id) WHERE user_id IS NOT NULL;
    CREATE INDEX IF NOT EXISTS requests_ip ON requests (ip, id);
  `);
  return (g.__accessLog = { db, queue: [], hooked: false, alerts: null });
}

// ---- Ghi ----

const SKIP = /^\/(?:_next\/|api\/health\/?$)|\.(?:js|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|mp3|mp4|webmanifest)$/i;

const header = (req: IncomingMessage, name: string) => {
  const v = req.headers[name];
  return Array.isArray(v) ? v.join(",") : (v ?? "");
};

function sessionToken(req: IncomingMessage): string | null {
  const bearer = /^Bearer\s+(\S+)$/i.exec(header(req, "authorization"))?.[1];
  return bearer ?? /(?:^|;\s*)session=([^;]+)/.exec(header(req, "cookie"))?.[1] ?? null;
}

/** Đọc ngay lúc request tới (Next có thể sửa url / header về sau). null = không ghi */
export function describeRequest(req: IncomingMessage): Omit<LogEntry, "status"> | null {
  const pathname = (req.url ?? "/").split("?")[0];
  if (SKIP.test(pathname) || req.headers["x-auto-post-token"]) return null; // file tĩnh, healthcheck, việc nền tự gọi
  return {
    at: Date.now(),
    ip: extractClientIp(header(req, "x-forwarded-for"), header(req, "x-real-ip") || req.socket?.remoteAddress, "unknown"),
    token: sessionToken(req),
    method: req.method ?? "GET",
    path: pathname.slice(0, 300),
    ua: header(req, "user-agent").slice(0, 200),
    prefetch: !!req.headers.rsc && !!req.headers["next-router-prefetch"],
  };
}

export function record(e: LogEntry) {
  const { queue } = state();
  if (queue.length < MAX_QUEUE) queue.push(e);
}

/** Bài học: web /tieng-duc/<slug>, app /api/v1/lessons/<id> → cùng một mã bài */
function classify(e: LogEntry): { kind: string | null; lessonId: number | null } {
  if (e.method === "GET" && !e.prefetch) {
    if (/^\/api\/v1\/(?:sentences|lessons)\/search\/?$/.test(e.path)) return { kind: "search", lessonId: null };
    const id = /^\/api\/v1\/lessons\/(\d{1,9})\/?$/.exec(e.path)?.[1];
    if (id) return { kind: "lesson", lessonId: Number(id) };
    const slug = /^\/tieng-duc\/([^/]+)\/?$/.exec(e.path)?.[1];
    const row = slug ? (dbConn().prepare("SELECT id FROM lessons WHERE slug = ?").get(slug) as { id: number } | undefined) : undefined;
    if (row) return { kind: "lesson", lessonId: row.id };
  }
  return { kind: null, lessonId: null };
}

export function flush() {
  const s = state();
  if (!s.queue.length) return;
  const batch = s.queue.splice(0);
  const users = new Map<string, number | null>(); // mỗi lượt ghi chỉ kiểm tra 1 phiên 1 lần
  const userOf = (token: string | null) => {
    if (!token) return null;
    if (!users.has(token)) users.set(token, userIdFromToken(token));
    return users.get(token)!;
  };
  const add = s.db.prepare("INSERT INTO requests (at, ip, user_id, method, path, status, ua, kind, lesson_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
  s.db.exec("BEGIN");
  try {
    for (const e of batch) {
      const { kind, lessonId } = classify(e);
      add.run(e.at, e.ip, userOf(e.token), e.method, e.path, e.status, e.ua, kind, lessonId);
    }
    s.db.exec("COMMIT");
  } catch (err) {
    s.db.exec("ROLLBACK");
    throw err;
  }
}

export function prune(now = Date.now()) {
  const { db } = state();
  db.prepare("DELETE FROM requests WHERE at < ?").run(now - LOG_DAYS * DAY);
  db.prepare("DELETE FROM requests WHERE id <= (SELECT MAX(id) FROM requests) - ?").run(MAX_ROWS);
}

const quietly = (what: string, fn: () => void) => {
  try {
    fn();
  } catch (e) {
    console.error(`[access-log] ${what}:`, (e as Error).message);
  }
};

/** Gắn vào mọi http.Server của tiến trình (gọi 1 lần từ instrumentation.ts). Lỗi ghi nhật ký không được làm hỏng request */
export function startAccessLog() {
  const s = state();
  if (s.hooked) return;
  s.hooked = true;
  const emit = http.Server.prototype.emit;
  http.Server.prototype.emit = function (this: http.Server, event: string | symbol, ...args: unknown[]) {
    if (event === "request") {
      quietly("đọc request", () => {
        const [req, res] = args as [IncomingMessage, ServerResponse];
        const entry = describeRequest(req);
        if (entry) res.once("close", () => quietly("xếp hàng", () => record({ ...entry, status: res.headersSent ? res.statusCode : 499 })));
      });
    }
    return Reflect.apply(emit, this, [event, ...args]) as boolean;
  } as typeof emit;
  quietly("xoá bản cũ", () => prune());
  setInterval(() => quietly("ghi", flush), FLUSH_MS).unref();
  setInterval(() => quietly("xoá bản cũ", () => prune()), HOUR).unref();
  process.once("exit", () => quietly("ghi lúc tắt", flush));
}

// ---- Đọc (admin) ----

export type CrawlAlert = {
  userId: number | null; // null = cảnh báo theo IP
  ip: string | null;
  lessonsHour: number; // nhiều nhất trong 1 giờ đồng hồ
  lessonsDay: number;
  searchesHour: number;
  searchesDay: number;
  blockedDay: number; // số lần bị chặn vì quá nhanh (429)
  users: number; // IP: số tài khoản khác nhau · tài khoản: 0
  ips: number; // tài khoản: số IP khác nhau · IP: 0
  lastAt: number;
  ua: string;
};

/** Tài khoản / IP vượt ngưỡng ALERT trong `days` ngày qua. Bỏ admin và bot tìm kiếm đã xác minh bằng DNS */
export async function crawlAlerts(days = 1, now = Date.now()): Promise<CrawlAlert[]> {
  const { db } = state();
  const admins = (dbConn().prepare("SELECT id FROM users WHERE role = 'admin'").all() as { id: number }[]).map((r) => r.id);
  const notAdmin = `(user_id IS NULL OR user_id NOT IN (${admins.join(",") || "0"}))`;
  const since = now - days * DAY;

  const collect = (col: "user_id" | "ip") => {
    const out = new Map<string | number, CrawlAlert>();
    // CAST: node:sqlite gửi số JS dạng số thực → không CAST thì phép chia ra số lẻ, mỗi request thành 1 nhóm
    const by = (bucket: number) =>
      db
        .prepare(
          `SELECT ${col} AS who, COUNT(DISTINCT lesson_id) AS lessons, SUM(kind IS 'search') AS searches, SUM(status = 429) AS blocked,
             MAX(at) AS last, MAX(ua) AS ua
           FROM requests WHERE at >= ? AND ${col} IS NOT NULL AND ${notAdmin} AND (kind IS NOT NULL OR status = 429)
           GROUP BY ${col}, (CAST(? AS INTEGER) - at) / ${bucket}`,
        )
        .all(since, now) as { who: string | number; lessons: number; searches: number; blocked: number; last: number; ua: string }[];
    for (const bucket of [HOUR, DAY]) {
      for (const r of by(bucket)) {
        let a = out.get(r.who);
        if (!a) {
          a = { userId: col === "user_id" ? Number(r.who) : null, ip: col === "ip" ? String(r.who) : null, lessonsHour: 0, lessonsDay: 0, searchesHour: 0, searchesDay: 0, blockedDay: 0, users: 0, ips: 0, lastAt: 0, ua: r.ua };
          out.set(r.who, a);
        }
        if (bucket === HOUR) {
          a.lessonsHour = Math.max(a.lessonsHour, r.lessons);
          a.searchesHour = Math.max(a.searchesHour, r.searches);
        } else {
          a.lessonsDay = Math.max(a.lessonsDay, r.lessons);
          a.searchesDay = Math.max(a.searchesDay, r.searches);
          a.blockedDay = Math.max(a.blockedDay, r.blocked);
        }
        a.lastAt = Math.max(a.lastAt, r.last);
      }
    }
    return [...out.values()].filter((a) => (Object.keys(ALERT) as (keyof typeof ALERT)[]).some((k) => a[k] >= ALERT[k]));
  };

  const users = collect("user_id");
  for (const a of users) a.ips = (db.prepare("SELECT COUNT(DISTINCT ip) AS n FROM requests WHERE user_id = ? AND at >= ?").get(a.userId, since) as { n: number }).n;

  const flagged = new Set(users.map((a) => a.userId));
  const ips = await Promise.all(
    collect("ip").map(async (a) => {
      const who = db.prepare("SELECT DISTINCT user_id AS id FROM requests WHERE ip = ? AND at >= ? AND kind IS NOT NULL").all(a.ip, since) as { id: number | null }[];
      if (who.length === 1 && who[0].id !== null && flagged.has(who[0].id)) return null; // chính là tài khoản đã nêu ở trên
      a.users = who.filter((w) => w.id !== null).length;
      return (await isVerifiedSearchBot(a.ua.toLowerCase(), a.ip!)) ? null : a;
    }),
  );
  return [...users, ...ips.filter((a) => a !== null)].sort((a, b) => b.lessonsDay - a.lessonsDay || b.searchesDay - a.searchesDay);
}

/** Số cảnh báo 24 giờ qua cho menu admin, tính lại tối đa 1 lần / phút */
export async function crawlAlertCount(now = Date.now()): Promise<number> {
  try {
    const s = state();
    if (!s.alerts || now - s.alerts.at > 60_000) s.alerts = { at: now, value: crawlAlerts(1, now) };
    return (await s.alerts.value).length;
  } catch (e) {
    console.error("[access-log] cảnh báo:", (e as Error).message);
    return 0;
  }
}

export type LogRow = { id: number; at: number; ip: string; userId: number | null; method: string; path: string; status: number; ua: string };

export function listRequests({ userId, ip, limit = 200 }: { userId?: number; ip?: string; limit?: number }): LogRow[] {
  const where = userId ? "WHERE user_id = ?" : ip ? "WHERE ip = ?" : "";
  return state()
    .db.prepare(`SELECT id, at, ip, user_id AS userId, method, path, status, ua FROM requests ${where} ORDER BY id DESC LIMIT ?`)
    .all(...(userId ? [userId] : ip ? [ip] : []), limit) as LogRow[];
}

export function logSize(): { rows: number; oldest: number | null } {
  return state().db.prepare("SELECT COUNT(*) AS rows, MIN(at) AS oldest FROM requests").get() as { rows: number; oldest: number | null };
}

/** Xoá tài khoản → xoá luôn nhật ký của người đó */
export function forgetUserLog(userId: number) {
  quietly("xoá theo tài khoản", () => {
    flush();
    state().db.prepare("DELETE FROM requests WHERE user_id = ?").run(userId);
  });
}

/** Cho bản xuất dữ liệu cá nhân (GDPR) */
export function exportUserLog(userId: number) {
  return state().db.prepare("SELECT at, ip, method, path, status, ua FROM requests WHERE user_id = ? ORDER BY id").all(userId);
}
