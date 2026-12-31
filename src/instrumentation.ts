import type { Instrumentation } from "next";

/**
 * Khởi động server: hẹn giờ tự động đăng bài từ các kênh YouTube bật "Tự động đăng" (trang admin Kênh YouTube).
 * Mỗi AUTO_POST_MINUTES phút (mặc định 30) gọi route nội bộ /api/v1/admin/auto-post — chạy trong bundle của app nên dùng chung
 * DB, hàng đợi lấy phụ đề với các route khác. Chỉ chạy ở production (dev: đặt AUTO_POST=1 để thử); AUTO_POST=0 để tắt hẳn.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Nhật ký truy cập (lib/access-log.ts): chỉ ở production; dev đặt ACCESS_LOG=1 để thử, ACCESS_LOG=0 để tắt hẳn
  const log = process.env.ACCESS_LOG;
  if (log !== "0" && (process.env.NODE_ENV === "production" || log === "1")) {
    try {
      (await import("./lib/access-log")).startAccessLog();
    } catch (e) {
      console.error("[access-log] không bật được:", (e as Error).message);
    }
  }
  // Dựng sẵn chỉ mục tìm câu (/tra-cau, ô tra từ) ở nền → người tra đầu tiên sau khi lên bản mới không phải chờ
  if (process.env.NODE_ENV === "production") {
    import("./lib/lesson-search").then((m) => m.searchReady()).catch((e) => console.error("[lesson-search] không dựng sẵn được:", (e as Error).message));
  }
  const flag = process.env.AUTO_POST;
  if (flag === "0" || (process.env.NODE_ENV !== "production" && flag !== "1")) return;
  const g = globalThis as unknown as { __autoPostToken?: string; __autoPostTimer?: ReturnType<typeof setInterval> };
  if (g.__autoPostTimer) return;
  const { randomBytes } = await import("node:crypto");
  g.__autoPostToken = randomBytes(24).toString("hex");
  const minutes = Math.max(5, Number(process.env.AUTO_POST_MINUTES) || 30);
  const port = process.env.PORT || "3000";
  const call = (name: string) =>
    fetch(`http://127.0.0.1:${port}/api/v1/admin/${name}`, { method: "POST", headers: { "x-auto-post-token": g.__autoPostToken! } })
      .then((r) => {
        if (!r.ok) console.error(`[${name}] gọi route lỗi HTTP ${r.status}`);
      })
      .catch((e) => console.error(`[${name}] không gọi được route:`, (e as Error).message));
  const tick = () => call("auto-post");
  g.__autoPostTimer = setInterval(tick, minutes * 60_000);
  setTimeout(tick, 2 * 60_000); // lần đầu: 2 phút sau khi server lên
  // Dịch sẵn + soát bản dịch bài mới (lib/lesson-translate.ts) — bài đã xong thì chỉ đọc DB
  setInterval(() => call("lesson-translate"), 2 * 60_000);
  // Canh chữ theo audio cho bài mới / vừa sửa phụ đề (lib/lesson-align.ts) — không có bài chờ thì chỉ tốn 1 câu SQL
  if (process.env.ALIGN_URL) setInterval(() => call("align"), 2 * 60_000);
}

/**
 * Lỗi server (trang, API, server action, proxy) → email cho ADMIN_EMAIL qua SMTP sẵn có (lib/mail.ts). Không dùng dịch vụ ngoài.
 * Chống spam: cùng một lỗi (route + thông điệp) chỉ báo 1 lần mỗi giờ, tối đa 10 email mỗi giờ. Lỗi vẫn được ghi log như cũ.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { reportServerError } = await import("./lib/error-report");
  await reportServerError(err, request, context);
};
