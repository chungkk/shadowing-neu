import "server-only";
import { accessOf, lessonsFor } from "./access";
import { dictCompleteCount, getUserById, listOwnLessons, listProgress, type Level, type Progress } from "./db";
import { calcDictationPercent, hasStartedDictation } from "./dictation-progress";
import { lessonPath } from "./slug";

/** Bài học dở quá 30 ngày không tương tác sẽ ẩn khỏi "Tiếp tục học" (đồng bộ với chuông nhắc nhở) */
export const STALE_PROGRESS_MS = 30 * 86_400_000;

/** Số câu đã hoàn thành của lượt đang học — đồng bộ công thức với `percent(p)` */
export const doneCount = (p: Progress) =>
  p.total ? Math.min(p.total, Math.max(p.seen.length, dictCompleteCount(p))) : 0;

/**
 * % đã học. Quy trình là Chính tả trước rồi mới Shadowing → bài bật Chính tả (có dictTotal) chỉ tính số câu đã xong (chép + nói đạt) /
 * số câu chép được (bỏ câu chỉ có ♪ / [Musik]); bài không có Chính tả mới tính số câu đã nghe.
 * Làm tròn xuống (199/200 câu chưa là "xong"); đã học ít nhất 1 câu thì tối thiểu 1%
 */
export const percent = (p: Progress, dictTotal?: number) => {
  if (dictTotal && dictTotal > 0) return calcDictationPercent(Math.min(dictTotal, dictCompleteCount(p)), dictTotal);
  const done = doneCount(p);
  return done ? Math.max(1, Math.floor((done * 100) / p.total)) : 0;
};

/** Số câu chép được Chính tả của bài (bỏ câu chỉ có ký hiệu); undefined khi bài không bật Chính tả */
export const lessonDictTotal = (lesson: { dictation?: boolean; dictSentenceCount?: number; sentenceCount?: number } | undefined) =>
  lesson?.dictation ? (lesson.dictSentenceCount ?? lesson.sentenceCount) : undefined;

/** Bài người này học tiếp được ngay (bỏ bài đang khoá), theo id dạng chuỗi */
function studyableLessons(userId: number) {
  const access = accessOf(getUserById(userId));
  return new Map([...lessonsFor(userId), ...listOwnLessons(userId)].flatMap((l) => (access(l) === "locked" ? [] : [[String(l.id), l] as const])));
}

/**
 * Bài đang học dở, mới nhất theo mốc chép trước — dùng cho nút "Học tiếp" ở trang kênh và chuông nhắc nhở.
 * Quy trình học là Chính tả trước rồi mới Shadowing → "đang học dở" chỉ tính phần Chính tả: bài bật Chính tả,
 * đã chép ≥ 1 câu (hoặc có bản nháp), chưa chép hết và còn đụng tới trong 30 ngày. Nghe / Shadowing dở không tính.
 */
export function unfinished(userId: number, limit = 4, now = Date.now()) {
  const lessons = studyableLessons(userId);
  return listProgress(userId)
    .flatMap((p) => {
      const [, kind, id] = p.source.split("/");
      if (kind !== "lesson") return [];
      // Bài đã bị xoá / chuyển về nháp / không bật Chính tả → bỏ qua
      const lesson = lessons.get(id);
      if (!lesson?.dictation || !lesson.videoId) return [];
      const dictTotal = lesson.dictSentenceCount ?? lesson.sentenceCount ?? p.total;
      if (dictTotal <= 0) return [];
      const dictDone = Math.min(dictTotal, dictCompleteCount(p));
      if (!hasStartedDictation(Object.keys(p.dictDone).length, Object.keys(p.dictDrafts).length) || dictDone >= dictTotal) return [];
      const at = p.dictAt || p.updatedAt;
      if (at && now - at >= STALE_PROGRESS_MS) return [];
      return [
        {
          p,
          href: lessonPath(lesson.slug),
          title: lesson.title,
          videoId: lesson.videoId,
          level: !lesson.ownerId ? (lesson.level as Level) : null,
          lesson,
          dictDone,
          dictTotal,
          dictPercent: calcDictationPercent(dictDone, dictTotal),
          at,
        },
      ];
    })
    .sort((a, b) => b.at - a.at)
    .slice(0, limit);
}

/** Bài đã học xong (gồm bài riêng, bài đang học lại), học gần đây nhất trước — cùng luật với nhãn "Đã hoàn thành" trên thẻ bài */
export function finishedLessons(userId: number, progress = listProgress(userId)) {
  const lessons = new Map([...lessonsFor(userId), ...listOwnLessons(userId)].map((l) => [`/lesson/${l.id}`, l]));
  return progress.flatMap((p) => {
    const lesson = lessons.get(p.source); // bài đã xoá / chuyển về nháp → bỏ qua
    return lesson && (p.completed > 0 || percent(p, lessonDictTotal(lesson)) >= 100) ? [lesson] : [];
  });
}

/** Các bài Chính tả đang chép dở (< 100%, đã chép ≥ 1 câu hoặc có bản nháp), mới nhất theo mốc chép trước — dùng cho khối "Tiếp tục học" */
export function unfinishedDictation(userId: number, limit = 12, now = Date.now()) {
  const lessons = studyableLessons(userId);
  const out: {
    p: Progress;
    href: string;
    title: string;
    videoId: string;
    coverUrl: string | null;
    level: Level | null;
    dictDone: number;
    dictTotal: number;
    dictPercent: number;
    dictAt: number;
  }[] = [];

  for (const p of listProgress(userId)) {
    const [, kind, id] = p.source.split("/");
    if (kind !== "lesson") continue;
    const lesson = lessons.get(id);
    if (!lesson || !lesson.dictation || !lesson.videoId) continue;
    const dictTotal = lesson.dictSentenceCount ?? lesson.sentenceCount ?? p.total;
    if (dictTotal <= 0) continue;
    const dictDone = Math.min(dictTotal, dictCompleteCount(p));
    if (!hasStartedDictation(Object.keys(p.dictDone).length, Object.keys(p.dictDrafts).length)) continue;
    const dictPercent = calcDictationPercent(dictDone, dictTotal);
    if (dictPercent >= 100) continue;
    const dictAt = p.dictAt || p.updatedAt;
    if (dictAt && now - dictAt >= STALE_PROGRESS_MS) continue;
    out.push({
      p,
      href: lessonPath(lesson.slug),
      title: lesson.title,
      videoId: lesson.videoId,
      coverUrl: lesson.coverUrl ?? null,
      level: !lesson.ownerId ? (lesson.level as Level) : null,
      dictDone,
      dictTotal,
      dictPercent,
      dictAt,
    });
  }

  return out.sort((a, b) => b.dictAt - a.dictAt).slice(0, limit);
}
