import "server-only";
import type { User } from "./auth";
import {
  buyLesson,
  getLesson,
  getPoints,
  listLessons,
  paidLessonIds,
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
  const paid = userId === null ? new Set<number>() : paidLessonIds(userId);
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

/** Số câu của bài "/lesson/<id>" mà người này xem được; null = không có bài. Để không ai ghi tiến độ cho bài bịa */
export function progressSentenceCount(user: User, source: string): number | null {
  const id = /^\/lesson\/(\d+)$/.exec(source)?.[1];
  const l = id ? getLesson(Number(id)) : null;
  return l && canViewLesson(user, l) ? mergeIntoSentences(l.segments).length : null;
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
  const paid = user ? paidLessonIds(user.id) : new Set<number>();
  return (l) => (l.open || l.ownerId ? "open" : paid.has(l.id) ? "unlocked" : "locked");
}

export function lockInfo(user: User | null): LockInfo {
  return {
    enabled: user?.role !== "admin",
    loggedIn: !!user,
    picksLeft: 0,
    price: LESSON_PRICE,
    points: user ? getPoints(user.id).total : 0,
  };
}

const vn = (n: number) => n.toLocaleString("vi-VN");

/** Trả Exp mở 1 bài. Bài đang mở sẵn / đã mua → không trừ gì (kind: null) */
export function unlockLesson(user: User, lessonId: number): { error: string; status: number } | { kind: "buy" | null; info: LockInfo } {
  const lesson = getLesson(lessonId);
  if (!lesson || !canViewLesson(user, lesson)) return { error: "Không tìm thấy bài học", status: 404 };
  if (accessOf(user)(lesson) !== "locked") return { kind: null, info: lockInfo(user) };
  const result = buyLesson(user.id, lessonId, LESSON_PRICE);
  const info = lockInfo(user);
  if (result === "short") return { error: `Cần ${vn(LESSON_PRICE)} Exp để mở bài này, bạn đang có ${vn(info.points)}.`, status: 402 };
  return { kind: result === "bought" ? "buy" : null, info };
}
