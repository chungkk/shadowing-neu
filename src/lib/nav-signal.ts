/**
 * Tín hiệu chuyển trang dùng chung giữa instrumentation-client.ts (Next gọi khi bắt đầu chuyển trang),
 * NavProgress (thanh chạy trên cùng) và KeepWarm (làm ấm lại sau khi để không).
 */
export const NAV_START = "hv:nav-start";

/** Mã của lần build này (next.config.ts sinh ra, gắn cứng vào cả JS trình duyệt lẫn server) */
export const BUILD = process.env.NEXT_PUBLIC_BUILD_STAMP ?? "";

let outdated = false;
/** KeepWarm báo: server đã chạy bản mới hơn bản đang mở trong tab */
export const markOutdated = () => {
  outdated = true;
};
export const isOutdated = () => outdated;
