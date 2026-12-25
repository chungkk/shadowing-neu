import "server-only";
import { accessOf, lessonsFor } from "./access";
import type { User } from "./auth";
import { channelAvatarLookup, dictCompleteCount, listProgress, type LessonSummary } from "./db";
import { calcDictationPercent, hasStartedDictation } from "./dictation-progress";
import { finishedLessons, lessonDictTotal, percent } from "./progress";

const NEW_MS = 3 * 86_400_000;

/** Thẻ bài cho LessonGrid (tiến độ, khoá / mở, ảnh kênh), bài đang khoá xếp sau — lọc thêm bằng `filter` (theo trình độ, theo kênh…) */
export function lessonGridItems(user: User | null, filter?: (l: LessonSummary) => boolean) {
  const lessons = lessonsFor(user?.role === "admin" ? null : (user?.id ?? null));
  return toItems(user, filter ? lessons.filter(filter) : lessons).sort((a, b) => +a.locked - +b.locked);
}

/** Thẻ của các bài đã học xong, học gần đây nhất trước (trang /tieng-duc/da-hoc-xong) */
export const finishedGridItems = (user: User) => toItems(user, finishedLessons(user.id));

function toItems(user: User | null, lessons: LessonSummary[]) {
  const now = Date.now();
  const progress = new Map(user ? listProgress(user.id).map((p) => [p.source, p]) : []);
  const findAvatar = channelAvatarLookup();
  const access = accessOf(user);
  return lessons.map((l) => {
    const p = progress.get(`/lesson/${l.id}`);
    const dictSentences = l.dictSentenceCount ?? l.sentenceCount ?? l.segmentCount;
    const dictDoneCount = p ? Math.min(dictSentences, dictCompleteCount(p)) : 0;
    return {
      id: l.id,
      title: l.title,
      slug: l.slug,
      videoId: l.videoId,
      coverUrl: l.coverUrl, // ảnh bìa bài podcast
      level: l.level,
      description: l.description,
      sentences: l.sentenceCount ?? l.segmentCount,
      dictSentences,
      duration: l.duration ?? 0,
      dictation: l.dictation,
      locked: access(l) === "locked",
      percent: p ? percent(p, lessonDictTotal(l)) : 0,
      dictPercent: p ? calcDictationPercent(dictDoneCount, dictSentences) : 0,
      dictStarted: p ? hasStartedDictation(Object.keys(p.dictDone).length, Object.keys(p.dictDrafts).length) : false,
      completed: p?.completed ?? 0,
      isNew: now - +new Date(l.createdAt.replace(" ", "T") + "Z") < NEW_MS,
      channel: l.channel,
      channelUrl: l.channelUrl || null,
      channelAvatar: findAvatar(l),
    };
  });
}
