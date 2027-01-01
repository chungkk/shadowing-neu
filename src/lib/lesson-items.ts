import "server-only";
import { accessOf, lessonsFor } from "./access";
import type { User } from "./auth";
import { channelAvatarLookup, dictCompleteCount, listOwnLessons, listProgress, ownVideos, paidLessonIds, type LessonSummary } from "./db";
import { calcDictationPercent, hasStartedDictation } from "./dictation-progress";
import { addingIds } from "./lesson-adding";
import { finishedLessons, lessonDictTotal, percent } from "./progress";

const NEW_MS = 3 * 86_400_000;

/** Thẻ bài cho LessonGrid (tiến độ, khoá / mở, ảnh kênh), bài đang khoá xếp sau — lọc thêm bằng `filter` (theo trình độ, theo kênh…) */
export function lessonGridItems(user: User | null, filter?: (l: LessonSummary) => boolean) {
  const lessons = lessonsFor(user?.role === "admin" ? null : (user?.id ?? null));
  return toItems(user, filter ? lessons.filter(filter) : lessons).sort((a, b) => +a.locked - +b.locked);
}

/** Bài của kho cùng video với bài riêng của người này → ẩn với riêng họ, trừ khi đã thêm hoặc đã học bài đó */
export function duplicatesOwn(user: User): (l: { id: number; videoId: string }) => boolean {
  const videos = ownVideos(user.id);
  if (!videos.size) return () => false;
  const paid = paidLessonIds(user.id);
  const studied = new Set(listProgress(user.id).map((p) => p.source));
  return (l) => videos.has(l.videoId) && !paid.has(l.id) && !studied.has(`/lesson/${l.id}`);
}

/**
 * Trang chính của người đã đăng nhập: `mine` = thư viện của họ (bài đã chọn / đã mở, bài riêng, bài học thử đang học; học hoặc thêm
 * gần đây nhất trước), `store` = các bài còn lại của kho. Bài của kho cùng video với bài riêng thì không hiện.
 */
export function libraryAndStore(user: User) {
  const paid = paidLessonIds(user.id);
  const progress = new Map(listProgress(user.id).map((p) => [p.source, p.updatedAt]));
  const recency = (id: number) => Math.max(paid.get(id) ?? 0, progress.get(`/lesson/${id}`) ?? 0);
  const all = lessonGridItems(user);
  const inLibrary = (l: { id: number; locked: boolean }) => !l.locked && recency(l.id) > 0;
  const adding = addingIds();
  const duplicate = duplicatesOwn(user);
  const own = toItems(user, listOwnLessons(user.id).filter((l) => !adding.has(l.id)));
  return {
    mine: [...own, ...all.filter(inLibrary)].sort((a, b) => recency(b.id) - recency(a.id) || b.id - a.id),
    store: all.filter((l) => !inLibrary(l) && !duplicate(l)),
  };
}

/** Trang trình độ / kênh: người đã đăng nhập thì như kho, không hiện bài đã có trong thư viện; khách thấy hết */
export const storeItems = (user: User | null, filter: (l: { level: string; channel: string | null }) => boolean) =>
  user ? libraryAndStore(user).store.filter(filter) : lessonGridItems(null, filter);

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
      locked: access(l) === "locked",
      trial: l.open && user?.role !== "admin",
      own: !!l.ownerId,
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
