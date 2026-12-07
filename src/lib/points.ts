/**
 * Báo cho huy hiệu điểm & chuỗi ngày trên thanh trên cùng (PointsBadge / StreakBadge) — chạy trên trình duyệt.
 * delta: cộng / trừ vào số đang hiện. earned: delta này là điểm vừa kiếm được → hiện "+N" lấp lánh cạnh Exp.
 * total: số điểm thật từ server (sửa lại nếu số tạm tính lệch, vd. câu đã được tính điểm trên máy khác).
 * dayStreak / studiedToday: chuỗi ngày học tiếng Đức hiện tại; fromSync = đồng bộ nền (không bật thông báo ăn mừng).
 */
export type PointsEvent = {
  delta?: number;
  total?: number;
  earned?: boolean;
  dayStreak?: number;
  studiedToday?: boolean;
  fromSync?: boolean;
};

export const POINTS_EVENT = "points";

export const emitPoints = (detail: PointsEvent) => window.dispatchEvent(new CustomEvent<PointsEvent>(POINTS_EVENT, { detail }));
