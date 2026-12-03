/**
 * Mọi bài học đã đăng đều mở tự do; Exp chỉ dùng làm điểm tích luỹ trên bảng xếp hạng.
 * Giữ các hằng số và kiểu dữ liệu để tương thích ngược với API và ứng dụng di động.
 */

export const FREE_PICKS = 0;

/** Tình trạng khoá bài — enabled luôn là false (mọi bài đều mở) */
export type LockInfo = { enabled: boolean; loggedIn: boolean; picksLeft: number; price: number; points: number };
