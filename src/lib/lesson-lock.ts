/**
 * Luật kho bài & thư viện: bài của trang là kho chung, mỗi người học các bài trong thư viện của mình.
 * Người mới được chọn FREE_PICKS bài miễn phí (không đổi lại), muốn thêm thì trả LESSON_PRICE Exp mỗi bài, thêm rồi học mãi.
 * Bài admin để "học thử" (cột lessons.open) thì ai cũng học được, kể cả khách. Dùng được cả trình duyệt, app lẫn server.
 */
export const LESSON_PRICE = 500;
/** Tạo một bài riêng từ link YouTube (lib/own-lesson.ts) */
export const OWN_LESSON_PRICE = 500;
/** Số bài người mới được chọn miễn phí */
export const FREE_PICKS = 2;
/** Thư viện hiện sẵn chừng này bài, nhiều hơn thì có nút xem cả */
export const LIBRARY_PREVIEW = 8;

/** open = bài học thử, ai cũng học được · unlocked = có trong thư viện của người này · locked = còn trong kho */
export type LessonAccess = "open" | "unlocked" | "locked";

/** price = giá mở bài kế tiếp: 0 khi còn lượt chọn miễn phí (app bản cũ không biết picksLeft nên dựa vào giá này) */
export type LockInfo = { enabled: boolean; loggedIn: boolean; picksLeft: number; price: number; points: number };
