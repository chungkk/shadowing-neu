import "server-only";
import { createLesson, dbConn, setLessonPublished, type Level, type LessonInput } from "./db";
import type { PolishReport } from "./lesson-polish";

/**
 * Bài mới thêm chưa hiện ngay: lưu ẩn ("đang thêm") → các máy nghe, sửa phụ đề và canh giờ chạy ngầm (lib/lesson-align.ts) → xong thì
 * tự hiện với người học. Dịch vụ tắt, lỗi hết lượt hoặc quá MAX_WAIT → vẫn hiện với phụ đề đang có, không để bài kẹt.
 * Trang báo cáo: /admin/new-lessons.
 */
const MAX_WAIT = 3 * 3600_000;
const ALIGN_TRIES = 4; // = ALIGN_ATTEMPTS trong db.ts

/** done: hoàn thiện xong · skipped: không canh được giờ · error: lỗi hết lượt · timeout: chờ quá lâu · manual: admin cho hiện · cancelled: admin chuyển thành nháp */
export type AddingEnd = "done" | "skipped" | "error" | "timeout" | "manual" | "cancelled";
export type AddingStep = "listen" | "fix" | "time";

const g = globalThis as unknown as { __addingReady?: boolean; __addingStep?: { id: number; step: AddingStep } | null };

function db() {
  const d = dbConn();
  if (!g.__addingReady) {
    d.exec(`
      CREATE TABLE IF NOT EXISTS lesson_adding (
        lesson_id INTEGER PRIMARY KEY,
        started_at INTEGER NOT NULL, -- ms
        ended_at INTEGER, -- ms, NULL = đang thêm
        result TEXT -- AddingEnd
      );
      CREATE INDEX IF NOT EXISTS lesson_adding_open ON lesson_adding (lesson_id) WHERE ended_at IS NULL;
      CREATE TRIGGER IF NOT EXISTS lesson_adding_gone AFTER DELETE ON lessons
        BEGIN DELETE FROM lesson_adding WHERE lesson_id = old.id; END;
    `);
    g.__addingReady = true;
  }
  return d;
}

/** Tạo bài học của site. Có dịch vụ canh chữ → bài ẩn cho tới khi hoàn thiện xong; không có → hiện ngay như cũ */
export function addLesson(l: LessonInput): number {
  if (!l.published || !process.env.ALIGN_URL) return createLesson(l);
  const id = createLesson({ ...l, published: false });
  startAdding(id);
  return id;
}

/** Ghi "đang thêm" cho bài vừa tạo ẩn. Không có dịch vụ canh chữ → không có gì để chờ */
export function startAdding(id: number) {
  if (process.env.ALIGN_URL) db().prepare("INSERT OR REPLACE INTO lesson_adding (lesson_id, started_at) VALUES (?, ?)").run(id, Date.now());
}

/** Bài riêng vừa xong của 1 người, cho chuông thông báo */
export const readyOwnLessons = (userId: number, since: number) =>
  db()
    .prepare(
      `SELECT l.id, l.title, l.slug, n.ended_at AS at FROM lesson_adding n JOIN lessons l ON l.id = n.lesson_id
       WHERE l.owner_id = ? AND n.ended_at > ? ORDER BY n.ended_at DESC LIMIT 5`,
    )
    .all(userId, since) as { id: number; title: string; slug: string; at: number }[];

const openIds = () => (db().prepare("SELECT lesson_id FROM lesson_adding WHERE ended_at IS NULL").all() as { lesson_id: number }[]).map((r) => r.lesson_id);
export const addingIds = () => new Set(openIds());
export const isAdding = (id: number) => !!db().prepare("SELECT 1 FROM lesson_adding WHERE lesson_id = ? AND ended_at IS NULL").get(id);

function end(id: number, result: AddingEnd) {
  return db().prepare("UPDATE lesson_adding SET ended_at = ?, result = ? WHERE lesson_id = ? AND ended_at IS NULL").run(Date.now(), result, id).changes > 0;
}

/** Cho bài hiện với người học (bài riêng: chỉ chủ bài, không bao giờ đăng công khai). Ngày của bài = lúc hiện ra → bài nằm đầu danh sách mới nhất dù phải chờ lâu */
export function showLesson(id: number, result: Exclude<AddingEnd, "cancelled">) {
  if (!end(id, result)) return;
  db().prepare("UPDATE lessons SET created_at = datetime('now') WHERE id = ?").run(id);
  const own = db().prepare("SELECT 1 FROM lessons WHERE id = ? AND owner_id IS NOT NULL").get(id);
  if (!own) setLessonPublished(id, true);
  console.log(`[adding] bài ${id}: đã hiện (${result})`);
}

/** Admin bỏ chọn "Đăng công khai" khi bài đang thêm → thành bản nháp thường, xong cũng không tự hiện */
export const cancelAdding = (id: number) => void end(id, "cancelled");

/** Bài nào đã xong (hoặc không chờ được nữa) thì cho hiện. Gọi sau mỗi bài và mỗi lượt hẹn giờ 2 phút */
export function showReadyLessons(now = Date.now()) {
  const rows = db()
    .prepare(
      `SELECT n.lesson_id AS id, n.started_at AS startedAt, l.published, a.status, a.attempts FROM lesson_adding n
       JOIN lessons l ON l.id = n.lesson_id LEFT JOIN lesson_align a ON a.lesson_id = n.lesson_id WHERE n.ended_at IS NULL`,
    )
    .all() as { id: number; startedAt: number; published: number; status: "done" | "skipped" | "error" | null; attempts: number | null }[];
  for (const r of rows) {
    if (r.published) end(r.id, "manual"); // admin bấm đăng ở danh sách bài / trong app
    else if (r.status === "done" || r.status === "skipped") showLesson(r.id, r.status);
    else if (r.status === "error" && (r.attempts ?? 0) >= ALIGN_TRIES) showLesson(r.id, "error");
    else if (now - r.startedAt > MAX_WAIT) showLesson(r.id, "timeout");
  }
}

/** Bài đang được làm và đang ở bước nào (chỉ để hiện cho admin; server khởi động lại thì bài làm lại từ đầu) */
export const setAddingStep = (id: number, step: AddingStep | null) => void (g.__addingStep = step ? { id, step } : null);

export type NewLesson = {
  id: number;
  title: string;
  slug: string;
  level: Level;
  channel: string | null;
  owners: number; // số người đã tự thêm video này làm bài riêng
  published: boolean;
  startedAt: number;
  endedAt: number | null;
  result: AddingEnd | null; // null: đang thêm, hoặc bài cũ admin cho nghe lại
  adding: boolean;
  step: AddingStep | null; // null: đang xếp hàng
  report: PolishReport | null;
  polishFailed: boolean;
  align: { status: "done" | "skipped" | "error"; good: number | null; reason: string } | null;
};

/** Các bài vừa thêm (và bài cũ vừa cho nghe lại), mới nhất trước */
export function newLessons(limit = 50): NewLesson[] {
  const rows = db()
    .prepare(
      `SELECT l.id, l.title, l.slug, l.level, l.channel_title AS channel, (SELECT COUNT(DISTINCT o.owner_id) FROM lessons o WHERE o.video_id = l.video_id AND o.owner_id IS NOT NULL) AS owners, l.published, COALESCE(n.started_at, p.updated_at) AS startedAt, n.ended_at AS endedAt, n.result,
              n.lesson_id IS NOT NULL AND n.ended_at IS NULL AS adding, p.status AS polish, p.report, a.status AS alignStatus, a.good, a.reason
       FROM lessons l LEFT JOIN lesson_adding n ON n.lesson_id = l.id LEFT JOIN lesson_polish p ON p.lesson_id = l.id LEFT JOIN lesson_align a ON a.lesson_id = l.id
       WHERE l.owner_id IS NULL AND (n.lesson_id IS NOT NULL OR p.status IN ('done', 'error'))
       ORDER BY adding DESC, COALESCE(n.ended_at, p.updated_at) DESC, startedAt DESC LIMIT ?`,
    )
    .all(limit) as {
    id: number; title: string; slug: string; level: Level; channel: string | null; owners: number; published: number; startedAt: number; endedAt: number | null; result: AddingEnd | null;
    adding: number; polish: string | null; report: string | null; alignStatus: "done" | "skipped" | "error" | null; good: number | null; reason: string | null;
  }[];
  const now = g.__addingStep;
  return rows.map(({ polish, report, alignStatus, good, reason, adding, published, ...r }) => ({
    ...r,
    published: !!published,
    adding: !!adding,
    step: now?.id === r.id ? now.step : null,
    report: polish === "done" && report ? (JSON.parse(report) as PolishReport) : null,
    polishFailed: polish === "error",
    align: alignStatus ? { status: alignStatus, good, reason: reason ?? "" } : null,
  }));
}
