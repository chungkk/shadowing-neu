import "server-only";
import { lessonsFor } from "./access";
import { listOwnLessons, listProgress, type Level, type Progress } from "./db";
import { lessonPath } from "./slug";

/** Bài học dở quá 30 ngày không tương tác sẽ ẩn khỏi "Tiếp tục học" (đồng bộ với chuông nhắc nhở) */
export const STALE_PROGRESS_MS = 30 * 86_400_000;

/** Số câu đã hoàn thành của lượt đang học — đồng bộ công thức với `percent(p)` */
export const doneCount = (p: Progress) =>
  p.total ? Math.min(p.total, Math.max(p.seen.length, Object.keys(p.dictDone).length)) : 0;

/**
 * % đã học: số câu đã nghe hoặc đã làm chính tả, lấy cái nhiều hơn (giống app).
 * Làm tròn xuống (199/200 câu chưa là "xong"); đã học ít nhất 1 câu thì tối thiểu 1%
 */
export const percent = (p: Progress) => {
  const done = doneCount(p);
  return done ? Math.max(1, Math.floor((done * 100) / p.total)) : 0;
};

/**
 * Chế độ đang học thực tế: chỉ coi là Chính tả khi đã chép xong hoặc đang gõ dở ít nhất 1 câu
 * (tránh trường hợp đang nghe Shadowing dở rồi bấm qua tab Chính tả xem thử → hiện "Chính tả · 0%").
 */
export const activeMode = (p: Progress): Progress["mode"] =>
  p.mode === "dictation" && (Object.keys(p.dictDone).length > 0 || Object.keys(p.dictDrafts).length > 0)
    ? "dictation"
    : "shadow";

/** Bài / video đang học dở, mới nhất trước — dùng chung cho "Tiếp tục học", dải "Hôm nay" và chuông nhắc nhở */
export function unfinished(userId: number, limit = 4) {
  const now = Date.now();
  const lessons = new Map([...lessonsFor(userId), ...listOwnLessons(userId)].map((l) => [String(l.id), l]));
  return listProgress(userId)
    // Trang /watch (video tự dán) đã bỏ → không hiện tiến độ cũ của nó; bỏ các bài đã reset về 0% hoặc bỏ dở quá 30 ngày
    .filter(
      (p) =>
        !p.source.startsWith("/watch/") &&
        (doneCount(p) > 0 || Object.keys(p.dictDrafts).length > 0) &&
        percent(p) < 100 &&
        (!p.updatedAt || now - p.updatedAt < STALE_PROGRESS_MS),
    )
    .map((p) => {
      const [, kind, id] = p.source.split("/");
      const lesson = kind === "lesson" ? lessons.get(id) : undefined;
      // Bài đã bị xoá / chuyển về nháp → bỏ qua
      return {
        p,
        href: lesson ? lessonPath(lesson.slug) : p.source,
        title: lesson?.title ?? p.title,
        videoId: kind === "watch" ? id : lesson?.videoId,
        level: lesson && !lesson.ownerId ? (lesson.level as Level) : null,
      };
    })
    .filter((x): x is typeof x & { videoId: string } => !!x.videoId)
    .slice(0, limit);
}
