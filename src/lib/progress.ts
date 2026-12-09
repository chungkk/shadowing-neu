import "server-only";
import { lessonsFor } from "./access";
import { getLesson, getProgress, getUserById, listOwnLessons, listProgress, type Level, type Progress } from "./db";
import {
  DICTATION_MIN_PERCENT,
  calcDictationPercent,
  hasStartedDictation,
  isDictationPoolFull,
  isIdleDictation,
  minDictationSentences,
  pickClosestBlocker,
  type DictationBlocker,
} from "./lesson-lock";
import { hasWords } from "./dictation";
import { lessonPath } from "./slug";
import { isPodcastId } from "./media";
import { mergeIntoSentences } from "./subtitles";

/** Bài học dở quá 30 ngày không tương tác sẽ ẩn khỏi "Tiếp tục học" (đồng bộ với chuông nhắc nhở) */
export const STALE_PROGRESS_MS = 30 * 86_400_000;

/** Số câu đã hoàn thành của lượt đang học — đồng bộ công thức với `percent(p)` */
export const doneCount = (p: Progress) =>
  p.total ? Math.min(p.total, Math.max(p.seen.length, Object.keys(p.dictDone).length)) : 0;

/**
 * % đã học: số câu đã nghe hoặc đã làm chính tả, lấy cái nhiều hơn (giống app).
 * Làm tròn xuống (199/200 câu chưa là "xong"); đã học ít nhất 1 câu thì tối thiểu 1%
 */
export const percent = (p: Progress, dictTotal?: number) => {
  const done = doneCount(p);
  const base = done ? Math.max(1, Math.floor((done * 100) / p.total)) : 0;
  // p.total = mọi câu của video (kể cả câu chỉ có ♪ / [Musik]) — phần Chính tả phải chia cho số câu chép được,
  // không thì chép hết 95/95 câu vẫn chỉ 95% và bài kẹt mãi ở "Tiếp tục học"
  if (!dictTotal || dictTotal <= 0) return base;
  const dict = Math.min(dictTotal, Object.keys(p.dictDone).length);
  return Math.max(base, dict ? Math.max(1, Math.floor((dict * 100) / dictTotal)) : 0);
};

/** Số câu chép được Chính tả của bài (bỏ câu chỉ có ký hiệu); undefined khi bài không bật Chính tả */
export const lessonDictTotal = (lesson: { dictation?: boolean; dictSentenceCount?: number } | undefined) =>
  lesson?.dictation ? lesson.dictSentenceCount : undefined;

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
  const lessonOf = (p: Progress) => {
    const [, kind, id] = p.source.split("/");
    return kind === "lesson" ? lessons.get(id) : undefined;
  };
  return listProgress(userId)
    // Trang /watch (video tự dán) đã bỏ → không hiện tiến độ cũ của nó; bỏ các bài đã reset về 0% hoặc bỏ dở quá 30 ngày
    .filter(
      (p) =>
        !p.source.startsWith("/watch/") &&
        (doneCount(p) > 0 || Object.keys(p.dictDrafts).length > 0) &&
        percent(p, lessonDictTotal(lessonOf(p))) < 100 &&
        (!p.updatedAt || now - p.updatedAt < STALE_PROGRESS_MS),
    )
    .map((p) => {
      const [, kind, id] = p.source.split("/");
      const lesson = lessonOf(p);
      // Bài đã bị xoá / chuyển về nháp → bỏ qua
      return {
        p,
        href: lesson ? lessonPath(lesson.slug) : p.source,
        title: lesson?.title ?? p.title,
        videoId: kind === "watch" ? id : lesson?.videoId,
        level: lesson && !lesson.ownerId ? (lesson.level as Level) : null,
        lesson,
      };
    })
    .filter((x): x is typeof x & { videoId: string } => !!x.videoId)
    .slice(0, limit);
}

/** Các bài Chính tả đang chép dở (< 100%, đã chép ≥ 1 câu hoặc có bản nháp), mới nhất theo mốc chép trước — dùng cho khối "Tiếp tục học" */
export function unfinishedDictation(userId: number, limit = 12, now = Date.now()) {
  const lessons = new Map([...lessonsFor(userId), ...listOwnLessons(userId)].map((l) => [String(l.id), l]));
  const blockers = getDictationBlockers(userId);
  const blockerById = new Map(blockers.map((b) => [b.lessonId, b]));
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
    dictBlocking: boolean;
    dictNeedMore: number;
    dictAt: number;
  }[] = [];

  for (const p of listProgress(userId)) {
    const [, kind, id] = p.source.split("/");
    if (kind !== "lesson") continue;
    const lesson = lessons.get(id);
    if (!lesson || !lesson.dictation || !lesson.videoId) continue;
    const dictTotal = lesson.dictSentenceCount ?? lesson.sentenceCount ?? p.total;
    if (dictTotal <= 0) continue;
    const dictDone = Math.min(dictTotal, Object.keys(p.dictDone).length);
    if (!hasStartedDictation(dictDone, Object.keys(p.dictDrafts).length)) continue;
    const dictPercent = calcDictationPercent(dictDone, dictTotal);
    if (dictPercent >= 100) continue;
    const blocker = blockerById.get(lesson.id);
    const dictBlocking = !!blocker;
    const dictAt = p.dictAt || p.updatedAt;
    if (!dictBlocking && dictAt && now - dictAt >= STALE_PROGRESS_MS) continue;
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
      dictBlocking,
      dictNeedMore: blocker ? Math.max(1, blocker.need - blocker.done) : 0,
      dictAt,
    });
  }

  // Khi đã đầy suất (≥ 3 bài giữ suất), ưu tiên đưa các bài đang giữ suất lên trước để luôn thấy đủ bài cần hoàn thành
  const poolFull = isDictationPoolFull(blockers);
  out.sort((a, b) => {
    if (poolFull && a.dictBlocking !== b.dictBlocking) return a.dictBlocking ? -1 : 1;
    return b.dictAt - a.dictAt;
  });

  return { items: out.slice(0, limit), activeDictCount: blockers.length };
}

/**
 * Danh sách toàn bộ bài Chính tả công khai đang học dở dưới 90% của người dùng (mới nhất trước).
 * Chỉ tính bài đã thực sự bắt đầu chép (có ít nhất 1 câu xong hoặc bản nháp) và chưa từng hoàn thành cả bài (completed === 0).
 */
export function getDictationBlockers(userId: number): DictationBlocker[] {
  // Admin học không giới hạn: không bao giờ chiếm suất → không bị khoá Chính tả (web, API, app mobile)
  if (getUserById(userId)?.role === "admin") return [];
  const lessons = new Map(
    lessonsFor(userId)
      // Bài podcast không tính vào khoá (app mobile chưa phát được audio podcast → không bắt người học quay lại bài đó)
      .filter((l) => l.dictation && !l.ownerId && !isPodcastId(l.videoId))
      .map((l) => [String(l.id), l]),
  );
  const out: DictationBlocker[] = [];
  const now = Date.now();
  for (const p of listProgress(userId)) {
    const [, kind, id] = p.source.split("/");
    if (kind !== "lesson") continue;
    const lesson = lessons.get(id);
    // Bỏ không quá DICTATION_IDLE_DAYS ngày = tạm gác, không chiếm suất
    if (!lesson || p.completed > 0 || isIdleDictation(p.dictAt, now)) continue;
    const total = lesson.dictSentenceCount ?? lesson.sentenceCount ?? p.total;
    if (total <= 0) continue;
    const done = Math.min(total, Object.keys(p.dictDone).length);
    if (!hasStartedDictation(done, Object.keys(p.dictDrafts).length)) continue;
    const pct = calcDictationPercent(done, total);
    if (pct < DICTATION_MIN_PERCENT) {
      out.push({
        lessonId: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        level: lesson.level,
        videoId: lesson.videoId,
        done,
        total,
        need: minDictationSentences(total),
        percent: pct,
      });
    }
  }
  return out;
}

/**
 * Server chặn Chính tả (không tin client): bài Chính tả công khai chưa bắt đầu chép, chưa từng hoàn thành,
 * trong khi đã có đủ 3 bài khác đang dở dưới 90% → khoá, không nhận câu chép / bản nháp / Exp của bài này.
 * Bài đã nằm trong 3 suất đang dở, hoặc đã bắt đầu mà không nằm trong danh sách (tức đã ≥ 90%) → vẫn mở.
 */
export function isDictationLockedFor(
  userId: number,
  source: string,
  prev: Progress | null = getProgress(userId, source),
  blockers: DictationBlocker[] = getDictationBlockers(userId),
): boolean {
  if (!isDictationPoolFull(blockers)) return false;
  const [, kind, id] = source.split("/");
  if (kind !== "lesson" || !/^\d+$/.test(id)) return false;
  const lessonId = Number(id);
  const lesson = getLesson(lessonId);
  if (!lesson?.dictation || lesson.ownerId) return false;
  if (blockers.some((b) => b.lessonId === lessonId)) return false;
  if (prev && prev.completed > 0) return false;
  if (prev && hasStartedDictation(Object.keys(prev.dictDone).length, Object.keys(prev.dictDrafts).length)) {
    // Đã bắt đầu mà không nằm trong 3 suất: hoặc đã ≥ 90% (mở), hoặc đang tạm gác quá 7 ngày —
    // học tiếp bài tạm gác = chiếm thêm suất → khoá như client (isDictationUnlocked)
    if (!isIdleDictation(prev.dictAt)) return false;
    const total = mergeIntoSentences(lesson.segments).filter((x) => hasWords(x.text)).length;
    const done = Math.min(total, Object.keys(prev.dictDone).length);
    return total > 0 && calcDictationPercent(done, total) < DICTATION_MIN_PERCENT;
  }
  return true;
}

/** Tương thích ngược cho client cũ / app mobile: chỉ trả bài chặn khi đã đầy ≥ 3 bài đang dở */
export function getDictationBlocker(userId: number): DictationBlocker | null {
  const blockers = getDictationBlockers(userId);
  return isDictationPoolFull(blockers) ? pickClosestBlocker(blockers) : null;
}

/** Trả kèm thời điểm đọc phía server để client so sánh với bản đồng bộ tức thì */
export function getDictationBlockersSnapshot(userId: number | null): {
  blockers: DictationBlocker[];
  at: number;
} {
  return {
    blockers: userId !== null ? getDictationBlockers(userId) : [],
    at: Date.now(),
  };
}

/** Tiến độ Chính tả hiện tại của 1 bài cụ thể (dùng SSR cho ShadowPlayer để không nhấp nháy màn khoá) */
export function getLessonDictationProgress(
  userId: number,
  lessonId: number,
  dictTotal: number,
): { dictPercent: number; completed: number } {
  const p = getProgress(userId, `/lesson/${lessonId}`);
  if (!p) return { dictPercent: 0, completed: 0 };
  const done = Math.min(dictTotal, Object.keys(p.dictDone).length);
  return {
    dictPercent: calcDictationPercent(done, dictTotal),
    completed: p.completed,
  };
}
