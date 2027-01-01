import "server-only";
import { accessOf } from "./access";
import type { User } from "./auth";
import { createOwnLesson, dbConn, getPoints, getUserById, listLessons, ownLessonOfVideo } from "./db";
import { addingIds, isAdding, startAdding } from "./lesson-adding";
import { OWN_LESSON_PRICE, type LessonAccess } from "./lesson-lock";
import { prewarmPhrases } from "./phrases";
import { allow } from "./rate-limit";
import { AgeLimitedError } from "./ytdlp";
import { extractVideoId, GeoBlockedError, getYouTubeTranscript, NotGermanError, VideoTooLongError } from "./youtube";

/**
 * Bài học riêng: người đã đăng nhập dán link YouTube → server lấy phụ đề ở nền, trừ OWN_LESSON_PRICE Exp lúc tạo được bài
 * (không tạo được thì không trừ), rồi bài đi qua đúng lượt hoàn thiện phụ đề + canh giờ như bài mới của site (lib/lesson-adding.ts).
 * Chỉ chủ bài thấy; lưu tiến độ, có Chính tả, không tính Exp.
 */
const MAX_SECONDS = 15 * 60;
const MAX_UNFINISHED = 3; // bài đang làm cùng lúc / người: máy canh chữ làm lần lượt
const MAX_ATTEMPTS = 3; // server khởi động lại giữa chừng thì làm lại; quá số này là video có vấn đề
const KEEP_ERROR = 24 * 3600_000;

const g = globalThis as unknown as { __ownReady?: boolean; __ownRunning?: Promise<void> };

function db() {
  const d = dbConn();
  if (!g.__ownReady) {
    d.exec(`
      CREATE TABLE IF NOT EXISTS own_lesson_requests (
        user_id INTEGER NOT NULL,
        video_id TEXT NOT NULL,
        title TEXT NOT NULL,
        channel_title TEXT,
        channel_url TEXT,
        status TEXT NOT NULL, -- 'working' (đang xếp hàng / lấy phụ đề) | 'error'; tạo được bài thì xoá dòng
        error TEXT NOT NULL DEFAULT '',
        attempts INTEGER NOT NULL DEFAULT 0,
        at INTEGER NOT NULL, -- ms
        PRIMARY KEY (user_id, video_id)
      );
      CREATE TRIGGER IF NOT EXISTS own_lesson_requests_gone AFTER DELETE ON users
        BEGIN DELETE FROM own_lesson_requests WHERE user_id = old.id; END;
    `);
    g.__ownReady = true;
  }
  return d;
}

type Request = { user_id: number; video_id: string; title: string; channel_title: string | null; channel_url: string | null; status: "working" | "error"; error: string; attempts: number };

/** working: đang lấy phụ đề · polish: có bài rồi, đang soát phụ đề và canh giờ · error: không làm được, chưa trừ Exp */
export type OwnPending = { videoId: string; title: string; state: "working" | "polish" | "error"; error: string };

export const ownLessonPrice = (user: Pick<User, "role">) => (user.role === "admin" ? 0 : OWN_LESSON_PRICE);

/** Bài của người này chưa học được: đang lấy phụ đề, đang hoàn thiện, hoặc lỗi trong 24 giờ qua */
export function ownPending(userId: number): OwnPending[] {
  const rows = db()
    .prepare("SELECT * FROM own_lesson_requests WHERE user_id = ? AND (status = 'working' OR at > ?) ORDER BY at DESC")
    .all(userId, Date.now() - KEEP_ERROR) as Request[];
  const adding = addingIds();
  const made = (db().prepare("SELECT id, video_id, title FROM lessons WHERE owner_id = ? ORDER BY id DESC").all(userId) as { id: number; video_id: string; title: string }[])
    .filter((l) => adding.has(l.id))
    .map((l): OwnPending => ({ videoId: l.video_id, title: l.title, state: "polish", error: "" }));
  return [...rows.map((r): OwnPending => ({ videoId: r.video_id, title: r.title, state: r.status, error: r.error })), ...made];
}

/** Hỏi YouTube: video có thật và cho phép nhúng không (oEmbed trả 401 khi chủ kênh tắt nhúng hoặc video riêng tư) */
async function lookup(videoId: string): Promise<{ title: string; channel: string | null; channelUrl: string | null } | string> {
  const later = "Chưa hỏi được YouTube về video này, thử lại sau ít phút nhé.";
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}`;
    const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (res.status === 401 || res.status === 403) return "Video này để riêng tư hoặc chủ kênh không cho phát ngoài YouTube. Chọn video khác nhé.";
    if (res.status === 400 || res.status === 404) return "Không tìm thấy video này trên YouTube.";
    if (!res.ok) return later;
    const d = (await res.json()) as { title?: string; author_name?: string; author_url?: string };
    return {
      title: d.title?.trim().slice(0, 200) || "Video YouTube",
      channel: d.author_name?.trim().slice(0, 120) || null,
      channelUrl: d.author_url?.startsWith("https://www.youtube.com/") ? d.author_url : null,
    };
  } catch {
    return later;
  }
}

export type OwnResult =
  | { error: string; status: number }
  | { slug: string; title: string; where: "own" | "site"; access: LessonAccess } // đã có sẵn → chỉ tới bài đó, không trừ Exp
  | { creatable: true } // chỉ kiểm tra: video chưa có bài, đủ Exp để tạo
  | { started: true };

const COMING = "Video này sắp có trong kho, đang được hoàn thiện. Bạn quay lại sau ít phút nhé.";
/** Bài của site từ video này: đã đăng, hoặc đang hoàn thiện (`coming`). Bản nháp thường của admin thì không nói ra */
function siteLesson(videoId: string) {
  const all = listLessons({ includeDrafts: true }).filter((l) => l.videoId === videoId);
  return { lesson: all.find((l) => l.published), coming: all.some((l) => !l.published && isAdding(l.id)) };
}

/** Nhận link, kiểm tra rồi đưa vào hàng làm nền. checkOnly: dừng trước khi hỏi YouTube, chưa tạo gì (để hỏi người học có dùng Exp không) */
export async function requestOwnLesson(user: User, link: string, checkOnly = false): Promise<OwnResult> {
  const videoId = extractVideoId(link);
  if (!videoId) return { error: "Link YouTube không hợp lệ", status: 400 };
  const pending = ownPending(user.id).filter((p) => p.state !== "error");
  if (pending.some((p) => p.videoId === videoId)) return { error: "Video này đang được chuẩn bị rồi.", status: 409 };
  const own = ownLessonOfVideo(user.id, videoId);
  if (own) return { slug: own.slug, title: own.title, where: "own", access: "unlocked" };
  const { lesson: site, coming } = siteLesson(videoId);
  if (site) return { slug: site.slug, title: site.title, where: "site", access: accessOf(user)(site) };
  if (coming) return { error: COMING, status: 409 };
  if (pending.length >= MAX_UNFINISHED) return { error: `Bạn đang có ${pending.length} bài chờ làm. Đợi xong một bài rồi thêm tiếp nhé.`, status: 429 };

  // Bài đang lấy phụ đề chưa trừ Exp → tính luôn phần đó
  const price = ownLessonPrice(user);
  const need = price * (pending.filter((p) => p.state === "working").length + 1);
  const { total } = getPoints(user.id);
  if (total < need) return { error: `Video này chưa có trong kho. Tạo bài cần ${need.toLocaleString("vi-VN")} Exp, bạn đang có ${total.toLocaleString("vi-VN")}.`, status: 402 };
  if (checkOnly) return { creatable: true };
  if (!allow(`own-lesson:${user.id}`, 10, 3600_000)) return { error: "Bạn thêm video quá nhanh, thử lại sau một lúc nhé.", status: 429 };

  const video = await lookup(videoId);
  if (typeof video === "string") return { error: video, status: 422 };
  db()
    .prepare(
      `INSERT INTO own_lesson_requests (user_id, video_id, title, channel_title, channel_url, status, at) VALUES (?, ?, ?, ?, ?, 'working', ?)
       ON CONFLICT (user_id, video_id) DO UPDATE SET status = 'working', error = '', attempts = 0, at = excluded.at WHERE status = 'error'`,
    )
    .run(user.id, videoId, video.title, video.channel, video.channelUrl, Date.now());
  void runOwnLessons().catch((e) => console.error("[own-lesson]", e));
  return { started: true };
}

/** Lỗi nói thẳng cho người học; còn lại (mạng, YouTube chặn, AI hết lượt) → câu chung, chi tiết ghi log */
class UserError extends Error {}
const publicError = (e: unknown) =>
  e instanceof UserError || e instanceof VideoTooLongError || e instanceof NotGermanError || e instanceof AgeLimitedError || e instanceof GeoBlockedError
    ? e.message
    : "Chưa lấy được phụ đề của video này. Thử lại sau, hoặc chọn video khác nhé.";

async function make(r: Request) {
  const { segments } = await getYouTubeTranscript(r.video_id, undefined, { whisper: true, background: true, maxSeconds: MAX_SECONDS, germanOnly: true });
  if (!segments.length) throw new UserError("Video này không có lời nói để học.");
  // Phụ đề đã lưu sẵn thì chưa qua bước kiểm tra độ dài
  const length = segments[segments.length - 1].end;
  if (length > MAX_SECONDS + 30) throw new VideoTooLongError(length, MAX_SECONDS);
  const user = getUserById(r.user_id);
  if (!user) return; // xoá tài khoản trong lúc làm
  // Trong lúc chờ lấy phụ đề, admin có thể vừa thêm đúng video này → không tạo bài trùng, không trừ Exp
  const site = siteLesson(r.video_id);
  if (site.lesson) throw new UserError("Video này vừa có trong kho, bạn thêm từ kho nhé.");
  if (site.coming) throw new UserError(COMING);
  const made = createOwnLesson(
    r.user_id,
    { title: r.title, videoId: r.video_id, channel: r.channel_title, channelUrl: r.channel_url, segments },
    ownLessonPrice(user),
  );
  if (made === "short") throw new UserError(`Lúc tạo bài bạn không còn đủ ${OWN_LESSON_PRICE} Exp. Tích thêm rồi thử lại nhé.`);
  if (made.created) {
    startAdding(made.id);
    prewarmPhrases(segments);
  }
}

/** Làm lần lượt mọi yêu cầu đang chờ, kể cả cái dở dang do server khởi động lại. Đang chạy → dùng chung lượt đó */
export function runOwnLessons(): Promise<void> {
  return (g.__ownRunning ??= (async () => {
    const next = db().prepare("SELECT * FROM own_lesson_requests WHERE status = 'working' ORDER BY at LIMIT 1");
    const fail = db().prepare("UPDATE own_lesson_requests SET status = 'error', error = ?, at = ? WHERE user_id = ? AND video_id = ?");
    db().prepare("DELETE FROM own_lesson_requests WHERE status = 'error' AND at < ?").run(Date.now() - KEEP_ERROR);
    for (let r = next.get() as Request | undefined; r; r = next.get() as Request | undefined) {
      try {
        if (r.attempts >= MAX_ATTEMPTS) throw new Error("server dừng giữa chừng quá nhiều lần");
        db().prepare("UPDATE own_lesson_requests SET attempts = attempts + 1 WHERE user_id = ? AND video_id = ?").run(r.user_id, r.video_id);
        await make(r);
        db().prepare("DELETE FROM own_lesson_requests WHERE user_id = ? AND video_id = ?").run(r.user_id, r.video_id);
      } catch (e) {
        console.error(`[own-lesson] ${r.video_id}:`, (e as Error).message.slice(0, 200));
        fail.run(publicError(e), Date.now(), r.user_id, r.video_id);
      }
    }
  })().finally(() => {
    g.__ownRunning = undefined;
  }));
}
