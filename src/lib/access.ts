import "server-only";
import type { User } from "./auth";
import {
  addFreeLesson,
  buyLesson,
  freePicksLeft,
  getLesson,
  getPoints,
  listLessons,
  ownLessonOfVideo,
  paidLessonIds,
  pickLessons,
} from "./db";
import { POINTS_CORRECT } from "./dictation";
import { LESSON_PRICE, type LessonAccess, type LockInfo } from "./lesson-lock";
import { mergeIntoSentences } from "./subtitles";

/** Quyền xem và học từng bài (luật khoá: lib/lesson-lock.ts) */

/** Tổng Exp cơ bản kiếm được từ các bài đang mở — dưới LESSON_PRICE thì người mới khó mở được bài đầu tiên */
export function earnableFreePoints(): number {
  return listLessons()
    .filter((l) => l.open)
    .reduce((n, l) => n + (l.wordCount ?? 0) * POINTS_CORRECT, 0);
}

/** Bài ẩn (bản nháp) chỉ admin xem được, trừ người từng mở trước đây; bài riêng chỉ chủ bài (và admin) xem */
export function canViewLesson(user: User | null, lesson: { id: number; published: boolean; ownerId?: number | null }): boolean {
  if (lesson.ownerId) return !!user && (user.id === lesson.ownerId || user.role === "admin");
  return lesson.published || user?.role === "admin" || (!!user && paidLessonIds(user.id).has(lesson.id));
}

/** Danh sách bài của 1 người: bài đã đăng + bài ẩn người này từng mở */
export function lessonsFor(userId: number | null) {
  const paid = userId === null ? new Map<number, number>() : paidLessonIds(userId);
  return listLessons({ includeDrafts: true }).filter((l) => l.published || paid.has(l.id));
}

/**
 * Câu idx (sau khi gộp, như màn học) của bài mà người này được học (đã mở khoá) — null = không có. Để server chấm lại trước khi cộng điểm.
 * Bài riêng (tự tạo) không tính Exp xếp hạng để đảm bảo công bằng trên bảng xếp hạng.
 */
export function dictationSentenceFor(user: User, lessonId: number, idx: number): string | null {
  const l = getLesson(lessonId);
  return l && !l.ownerId && canViewLesson(user, l) && accessOf(user)(l) !== "locked" ? (mergeIntoSentences(l.segments)[idx]?.text ?? null) : null;
}

/** Bài "/lesson/<id>" mà người này đang được học (xem được và không khoá); null = bài bịa, bài ẩn hoặc bài đang khoá */
function studyableLesson(user: User, source: string) {
  const id = /^\/lesson\/(\d+)$/.exec(source)?.[1];
  const l = id ? getLesson(Number(id)) : null;
  return l && canViewLesson(user, l) && accessOf(user)(l) !== "locked" ? l : null;
}

/** Được ghi thời gian học / lượt nói cho nguồn này không */
export const canStudySource = (user: User, source: string) => studyableLesson(user, source) !== null;

/** Số câu của bài đang được học; null = không được ghi tiến độ */
export function progressSentenceCount(user: User, source: string): number | null {
  const l = studyableLesson(user, source);
  return l && mergeIntoSentences(l.segments).length;
}

/** Nguồn này có tính Exp chính tả không (chỉ bài của site — bài riêng thì không) */
export function sourceEarnsPoints(source: string): boolean {
  const [, kind, id] = source.split("/");
  if (kind !== "lesson" || !/^\d+$/.test(id)) return false;
  const l = getLesson(Number(id));
  return !!l && !l.ownerId;
}

/** Tra quyền từng bài của 1 người (đọc DB 1 lần — dùng cho cả danh sách bài). Admin và chủ bài riêng học được mọi lúc */
export function accessOf(user: Pick<User, "id" | "role"> | null): (l: { id: number; open: boolean; ownerId?: number | null }) => LessonAccess {
  if (user?.role === "admin") return () => "open";
  const paid = user ? paidLessonIds(user.id) : new Map<number, number>();
  return (l) => (l.open || l.ownerId ? "open" : paid.has(l.id) ? "unlocked" : "locked");
}

export function lockInfo(user: User | null): LockInfo {
  const picksLeft = user && user.role !== "admin" ? freePicksLeft(user.id) : 0;
  return {
    enabled: user?.role !== "admin",
    loggedIn: !!user,
    picksLeft,
    price: picksLeft > 0 ? 0 : LESSON_PRICE,
    points: user ? getPoints(user.id).total : 0,
  };
}

const OWNED = "Bạn đã có bài riêng từ video này trong thư viện rồi, không cần thêm nữa.";

const vn = (n: number) => n.toLocaleString("vi-VN");

/** Chọn miễn phí các bài trong kho vào thư viện (người mới, nhiều bài một lượt) */
export function pickForLibrary(user: User, ids: number[]): { error: string; status: number } | { info: LockInfo } {
  const access = accessOf(user);
  for (const id of ids) {
    const l = getLesson(id);
    if (!l || l.ownerId || !canViewLesson(user, l)) return { error: "Không tìm thấy bài học", status: 404 };
    if (access(l) !== "locked") return { error: `Bài “${l.title}” đã học được rồi, chọn bài khác nhé.`, status: 409 };
    if (ownLessonOfVideo(user.id, l.videoId)) return { error: OWNED, status: 409 };
  }
  if (!pickLessons(user.id, ids)) return { error: `Bạn chỉ còn ${freePicksLeft(user.id)} lượt chọn miễn phí.`, status: 409 };
  return { info: lockInfo(user) };
}

/**
 * Thêm 1 bài vào thư viện: còn lượt chọn miễn phí thì dùng lượt, hết thì trả Exp.
 * Đã có bài riêng cùng video → từ chối (409), để thư viện không có 2 bài giống nhau và không trả Exp 2 lần.
 * Đã có → không làm gì (kind: null); bài học thử, hoặc admin → thêm mà không tốn lượt, không trừ Exp (kind: "free").
 */
export function unlockLesson(user: User, lessonId: number): { error: string; status: number } | { kind: "buy" | "pick" | "free" | null; info: LockInfo } {
  const lesson = getLesson(lessonId);
  if (!lesson || !canViewLesson(user, lesson)) return { error: "Không tìm thấy bài học", status: 404 };
  const access = accessOf(user)(lesson);
  if (lesson.ownerId || access === "unlocked") return { kind: null, info: lockInfo(user) };
  if (ownLessonOfVideo(user.id, lesson.videoId)) return { error: OWNED, status: 409 };
  if (access === "open") return { kind: addFreeLesson(user.id, lessonId) ? "free" : null, info: lockInfo(user) };
  if (pickLessons(user.id, [lessonId])) return { kind: "pick", info: lockInfo(user) };
  const result = buyLesson(user.id, lessonId, LESSON_PRICE);
  const info = lockInfo(user);
  if (result === "short") return { error: `Cần ${vn(LESSON_PRICE)} Exp để mở bài này, bạn đang có ${vn(info.points)}.`, status: 402 };
  return { kind: result === "bought" ? "buy" : null, info };
}
