/**
 * Luật khoá bài học: mặc định chỉ bài A1 mở, các trình độ khác khoá; admin mở / khoá riêng từng bài (cột lessons.open).
 * Bài khoá: mỗi người trả LESSON_PRICE Exp để mở, mở rồi học mãi. Dùng được cả trình duyệt, app lẫn server.
 */
export const LESSON_PRICE = 500;
export const OPEN_LEVEL = "A1";

/** open = ai cũng học được · unlocked = người này đã trả Exp · locked = chưa mở */
export type LessonAccess = "open" | "unlocked" | "locked";

/** picksLeft luôn 0 (lượt chọn miễn phí đã bỏ) — giữ cho app mobile bản cũ */
export type LockInfo = { enabled: boolean; loggedIn: boolean; picksLeft: number; price: number; points: number };
