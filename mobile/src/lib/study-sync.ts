import { File, Paths } from "expo-file-system";
import type { DictationBlocker } from "@shared/lesson-lock";
import { ApiError, api, dictCompleteCount, type Progress, type ProgressSummary } from "./api";
import { setPointsTotal } from "./points";

/**
 * Lưu tiến độ / Exp bài Tiếng Đức khi mạng chập chờn hoặc mất hẳn: ghi xuống máy TRƯỚC rồi mới gửi server.
 * - Tiến độ: mỗi bài giữ bản mới nhất; gửi lỗi mạng → còn "dirty", gửi lại sau (server gộp câu đã chép nên gửi lại không hại gì).
 * - Exp, lượt nói Shadowing: hàng chờ theo đúng thứ tự (server chỉ cộng mỗi từ 1 lần).
 * Bài đã tải về máy (keep) còn giữ bản tiến độ + Exp gần nhất để mở lại khi không có mạng.
 * Gửi lại: lúc mở app / quay lại app (AuthProvider), ở lần lưu kế tiếp, và 30 giây sau khi gửi lỗi.
 */

export type ProgressBody = Pick<Progress, "source" | "title" | "idx" | "total" | "mode" | "dictLevel"> & {
  dictDone: Progress["dictDone"];
  seen: number[];
  spoken?: number[];
  dictPick: number[];
  dictDrafts: NonNullable<Progress["dictDrafts"]>;
};
type ProgressReply = { progress: Progress | null; dictationBlockers?: DictationBlocker[] };
type ResetReply = { at?: number; dictationBlockers?: DictationBlocker[] };
export type PointsSnapshot = { idx: number[]; openWords: Record<number, number>; hinted: Record<number, number> };

type Entry = {
  user: number;
  source: string;
  keep: boolean; // bài đã tải về máy
  p: Progress | null;
  dirty: boolean; // p chưa lên server
  reset: "" | "plain" | "done"; // vừa "Học lại từ đầu" mà chưa báo được server
  points: PointsSnapshot | null;
};
type Queued = { id: number; user: number; path: "/points" | "/progress/shadow"; body: Record<string, unknown> };
type Data = { v: 1; entries: Record<string, Entry>; blockers: Record<string, DictationBlocker[]>; outbox: Queued[]; lastId: number };

const FILE = new File(Paths.document, "study-sync.json");
const SEND_TIMEOUT_MS = 10_000;
const RETRY_MS = 30_000;
const COOLDOWN_MS = 5_000; // vừa lỗi mạng → các lần lưu sát nhau khỏi chờ hết giờ từng lần một

function load(): Data {
  try {
    if (FILE.exists) {
      const d = JSON.parse(FILE.textSync()) as Partial<Data>;
      return { v: 1, entries: d.entries ?? {}, blockers: d.blockers ?? {}, outbox: Array.isArray(d.outbox) ? d.outbox : [], lastId: d.lastId ?? 0 };
    }
  } catch {
    // File hỏng → bắt đầu lại
  }
  return { v: 1, entries: {}, blockers: {}, outbox: [], lastId: 0 };
}

const data = load();
let writeTimer: ReturnType<typeof setTimeout> | undefined;

/** Ghi ngay xuống máy (app sắp bị đưa xuống nền) */
export function persistStudy() {
  if (writeTimer === undefined) return;
  clearTimeout(writeTimer);
  writeTimer = undefined;
  try {
    FILE.writeSync(JSON.stringify(data));
  } catch {
    // Hết dung lượng… → vẫn còn trong bộ nhớ, lần sau ghi lại
  }
}
const persist = () => {
  writeTimer ??= setTimeout(persistStudy, 300);
};

const keyOf = (user: number, source: string) => `${user}|${source}`;
const entryOf = (user: number, source: string): Entry =>
  (data.entries[keyOf(user, source)] ??= { user, source, keep: false, p: null, dirty: false, reset: "", points: null });
/** Bài không tải về máy và đã gửi xong hết → khỏi giữ */
function tidy(e: Entry) {
  if (!e.keep && !e.dirty && !e.reset) delete data.entries[keyOf(e.user, e.source)];
  persist();
}

/** Lỗi tạm (mất mạng, hết phiên, quá nhiều lượt, server lỗi) → giữ lại gửi sau; lỗi khác là server từ chối hẳn */
const transient = (e: unknown) => !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || [401, 408, 429].includes(e.status);

let active: number | null = null; // chỉ gửi dữ liệu của đúng tài khoản đang đăng nhập
let failedAt = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let chain: Promise<unknown> = Promise.resolve();
/** Mọi lần gửi xếp hàng 1 lượt một → bản cũ không tới server sau bản mới */
function run<T>(fn: () => Promise<T>): Promise<T> {
  const p = chain.then(fn);
  chain = p.catch(() => {});
  return p;
}
const canSend = (user: number) => user === active && Date.now() - failedAt >= COOLDOWN_MS;
function failed() {
  failedAt = Date.now();
  retryTimer ??= setTimeout(() => {
    retryTimer = undefined;
    void flushStudy();
  }, RETRY_MS);
}

// Trả lời của server cho bản vừa gửi — nhiều lần lưu gộp chung 1 lần gửi thì cùng nhận kết quả này
const lastReply = new Map<string, ProgressReply>();
const lastReset = new Map<string, ResetReply>();

function keepBlockers(user: number, r: { dictationBlockers?: DictationBlocker[] }) {
  if (Array.isArray(r.dictationBlockers)) data.blockers[user] = r.dictationBlockers;
}

/** Gửi bản tiến độ mới nhất của 1 bài → false khi chưa gửi được */
async function sendEntry(key: string): Promise<boolean> {
  const e = data.entries[key];
  if (!e || (!e.dirty && !e.reset)) return true;
  if (!canSend(e.user)) return false;
  try {
    if (e.reset) {
      const sent = e.reset;
      const r = await api<ResetReply>(`/progress?source=${encodeURIComponent(e.source)}${sent === "done" ? "&done=1" : ""}`, {
        method: "DELETE",
        timeoutMs: SEND_TIMEOUT_MS,
      });
      e.reset = "";
      keepBlockers(e.user, r);
      lastReset.set(key, r);
    }
    const p = e.p;
    if (e.dirty && p) {
      const body: ProgressBody = {
        source: p.source,
        title: p.title,
        idx: p.idx,
        total: p.total,
        mode: p.mode,
        dictLevel: p.dictLevel,
        dictDone: p.dictDone,
        seen: p.seen ?? [],
        ...(p.spoken && { spoken: p.spoken }),
        dictPick: p.dictPick ?? [],
        dictDrafts: p.dictDrafts ?? {},
      };
      const r = await api<ProgressReply>("/progress", { method: "PUT", body, timeoutMs: SEND_TIMEOUT_MS });
      lastReply.set(key, r);
      keepBlockers(e.user, r);
      if (e.p === p) {
        e.dirty = false; // trong lúc gửi không có bản mới hơn
        if (r.progress) e.p = { ...r.progress, dictRoundPts: r.progress.dictRoundPts ?? p.dictRoundPts };
      }
    }
    tidy(e);
    return true;
  } catch (err) {
    if (transient(err)) {
      failed();
      persist();
      return false;
    }
    e.dirty = false;
    e.reset = "";
    tidy(e);
    return true;
  }
}
/** Lưu tiến độ 1 bài → trả lời của server, null = chưa gửi được (đã giữ trên máy, tự gửi sau) */
export async function saveProgress(user: number, body: ProgressBody): Promise<ProgressReply | null> {
  const key = keyOf(user, body.source);
  const e = entryOf(user, body.source);
  const now = Date.now();
  e.p = { ...e.p, ...body, dictAt: body.mode === "dictation" ? now : e.p?.dictAt, updatedAt: now };
  e.dirty = true;
  persist();
  lastReply.delete(key);
  await run(() => sendEntry(key));
  return lastReply.get(key) ?? null;
}

/** "Học lại từ đầu" → trả lời của server, null = chưa báo được (tự báo sau) */
export async function resetProgress(user: number, source: string, finished: boolean): Promise<ResetReply | null> {
  const key = keyOf(user, source);
  const e = entryOf(user, source);
  const completed = (e.p?.completed ?? 0) + (finished ? 1 : 0);
  // Giữ dấu "đã học xong" để lúc offline không khoá lại phần Shadowing
  e.p = e.p && completed ? { ...e.p, idx: 0, dictDone: {}, seen: [], spoken: [], dictPick: [], dictDrafts: {}, dictRoundPts: {}, completed } : null;
  e.dirty = false;
  e.reset = finished || e.reset === "done" ? "done" : "plain";
  persist();
  lastReset.delete(key);
  await run(() => sendEntry(key));
  return lastReset.get(key) ?? null;
}

/** Tiến độ của 1 bài: gửi nốt bản trên máy rồi hỏi server; không có mạng → bản trên máy. `keep` = bài đã tải về máy */
export async function loadProgress(user: number, source: string, keep: boolean): Promise<ProgressReply> {
  const key = keyOf(user, source);
  const synced = await run(() => sendEntry(key));
  const local = (): ProgressReply => ({ progress: data.entries[key]?.p ?? null, dictationBlockers: data.blockers[user] });
  if (!synced) return local();
  try {
    const r = await api<ProgressReply>(`/progress?source=${encodeURIComponent(source)}`, keep ? { timeoutMs: SEND_TIMEOUT_MS } : {});
    keepBlockers(user, r);
    const cur = data.entries[key];
    if (keep || cur) {
      const e = entryOf(user, source);
      e.keep ||= keep;
      if (!e.dirty && !e.reset) e.p = r.progress;
      tidy(e);
    }
    return r;
  } catch (e) {
    if (transient(e) && data.entries[key]) return local();
    throw e;
  }
}

// ---- Exp & lượt nói ----

const waiting = new Set<number>(); // mục có nơi gọi đang chờ trả lời (mục gửi lại sau thì không ai chờ nữa)
const results = new Map<number, { ok: unknown } | { error: unknown }>();

async function sendQueue(): Promise<void> {
  for (;;) {
    const item = data.outbox.find((x) => x.user === active);
    if (!item || !canSend(item.user)) return;
    try {
      const r = await api<{ total?: number }>(item.path, { method: "POST", body: item.body, timeoutMs: SEND_TIMEOUT_MS });
      if (waiting.has(item.id)) results.set(item.id, { ok: r });
      data.outbox = data.outbox.filter((x) => x !== item);
      if (typeof r.total === "number" && !data.outbox.some((x) => x.user === item.user)) setPointsTotal(item.user, r.total);
    } catch (e) {
      if (transient(e)) return failed();
      if (waiting.has(item.id)) results.set(item.id, { error: e });
      data.outbox = data.outbox.filter((x) => x !== item);
    } finally {
      persist();
    }
  }
}

/** Gửi Exp / lượt nói qua hàng chờ → trả lời của server, null = chưa gửi được (đã giữ trên máy); server từ chối → ném lỗi */
export function postQueued<T>(user: number, path: Queued["path"], body: Record<string, unknown>): Promise<T | null> {
  const id = ++data.lastId;
  data.outbox = [...data.outbox, { id, user, path, body }];
  persist();
  waiting.add(id);
  const p = run(sendQueue).then(() => {
    waiting.delete(id);
    const r = results.get(id);
    results.delete(id);
    if (!r) return null;
    if ("error" in r) throw r.error;
    return r.ok as T;
  });
  p.catch(() => {}); // nơi gọi có thể gắn .catch muộn
  return p;
}

/** Exp đã nhận của từng câu: hỏi server; không có mạng → bản trên máy (nếu có) */
export async function loadPoints<T extends Partial<PointsSnapshot>>(user: number, source: string, keep: boolean): Promise<T | PointsSnapshot> {
  await run(sendQueue);
  const local = () => data.entries[keyOf(user, source)]?.points;
  const unsent = data.outbox.some((x) => x.user === user && x.body.source === source);
  const saved = local();
  if (unsent && saved) return saved;
  try {
    return await api<T>(
      `/points?source=${encodeURIComponent(source)}&tz=${new Date().getTimezoneOffset()}`,
      keep ? { timeoutMs: SEND_TIMEOUT_MS } : {},
    );
  } catch (e) {
    const snap = local();
    if (transient(e) && snap) return snap;
    throw e;
  }
}

/** Ghi lại Exp từng câu của bài đã tải (để mở lại khi không có mạng không hiện cộng Exp lần nữa) */
export function rememberPoints(user: number, source: string, points: PointsSnapshot) {
  const e = entryOf(user, source);
  e.keep = true;
  e.points = points;
  persist();
}

/** Xoá bài khỏi máy → thôi giữ tiến độ (phần chưa gửi vẫn giữ tới khi gửi xong) */
export function forgetStudy(user: number, source: string) {
  const e = data.entries[keyOf(user, source)];
  if (!e) return;
  e.keep = false;
  e.points = null;
  tidy(e);
}

/** Tiến độ các bài đang giữ trên máy, dạng tóm tắt như GET /progress — cho tab Bài học khi không có mạng */
export function localSummaries(user: number): ProgressSummary[] {
  return Object.values(data.entries).flatMap((e) => {
    if (e.user !== user || !e.p) return [];
    const { dictDone, seen, spoken, dictPick: _pick, dictDrafts, ...p } = e.p;
    return [{ ...p, dictCount: dictCompleteCount(dictDone, spoken), dictWrittenCount: Object.keys(dictDone).length, dictDraftCount: Object.keys(dictDrafts ?? {}).length, seenCount: seen?.length ?? 0 }];
  });
}

/** Gửi hết phần đang chờ của tài khoản đang đăng nhập (tiến độ trước: Exp của bài chưa bắt đầu có thể bị server từ chối) */
export function flushStudy(): Promise<void> {
  return run(async () => {
    for (const [key, e] of Object.entries(data.entries)) if (e.user === active && !(await sendEntry(key))) return;
    await sendQueue();
  });
}

/** Tài khoản vừa đăng nhập / đăng xuất, hoặc vừa quay lại app → gửi ngay phần đang chờ */
export function setStudyUser(user: number | null) {
  active = user;
  failedAt = 0;
  if (user !== null) void flushStudy();
}

/** Xoá tài khoản → xoá dữ liệu học của tài khoản đó trên máy */
export function purgeStudy(user: number) {
  for (const [key, e] of Object.entries(data.entries)) if (e.user === user) delete data.entries[key];
  data.outbox = data.outbox.filter((x) => x.user !== user);
  delete data.blockers[user];
  persist();
  persistStudy();
}
