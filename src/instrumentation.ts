import type { Instrumentation } from "next";

/**
 * Lỗi server (trang, API, server action, proxy) → email cho ADMIN_EMAIL qua SMTP sẵn có (lib/mail.ts). Không dùng dịch vụ ngoài.
 * Chống spam: cùng một lỗi (route + thông điệp) chỉ báo 1 lần mỗi giờ, tối đa 10 email mỗi giờ. Lỗi vẫn được ghi log như cũ.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  const { reportServerError } = await import("./lib/error-report");
  await reportServerError(err, request, context);
};
