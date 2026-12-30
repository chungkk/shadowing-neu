import "server-only";
import { headers } from "next/headers";
import { BoundedWindowCounter, extractClientIp } from "./security-core";

// Giới hạn số lần gọi theo khoá (lưu trong RAM có trần cứng 50.000 khoá, đủ cho 1 server; để ở globalThis → dùng chung giữa các route)
const g = globalThis as unknown as { __rateCounter?: BoundedWindowCounter };
const counter = (g.__rateCounter ??= new BoundedWindowCounter(50_000));

/** true = còn lượt (đã tính lần này); tối đa `max` lần / `windowMs` cho mỗi khoá */
export function allow(key: string, max: number, windowMs: number): boolean {
  return counter.allow(key, max, windowMs);
}

/**
 * IP người gọi (sau proxy của Coolify). Proxy thêm IP nó thấy vào CUỐI x-forwarded-for, phần đầu do người gọi tự gửi nên giả được
 * → đếm từ cuối và gom IPv6 về /64. TRUSTED_PROXY_HOPS = số proxy đứng trước app (mặc định 1; thêm Cloudflare phía trước thì đặt 2).
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return extractClientIp(h.get("x-forwarded-for"), h.get("x-real-ip"), "local");
}

/**
 * Chống lấy hàng loạt nội dung bài học. Tính theo tài khoản, khách thì theo IP; admin không giới hạn.
 * search: tra câu + tìm trong bài học gộp chung (cùng trả về câu của bài) · lesson: 1 bài kèm phụ đề · list: danh sách bài
 */
const CONTENT_LIMITS = {
  search: [[90, 60_000], [400, 3600_000], [1500, 24 * 3600_000]],
  lesson: [[60, 10 * 60_000], [120, 3600_000], [300, 24 * 3600_000]],
  list: [[120, 10 * 60_000]],
} as const;
export function contentAllowed(kind: keyof typeof CONTENT_LIMITS, user: { id: number; role?: string } | null, ip: string): boolean {
  if (user?.role === "admin") return true;
  const who = user ? `u${user.id}` : ip;
  return CONTENT_LIMITS[kind].every(([max, ms]) => allow(`content:${kind}:${ms}:${who}`, max, ms));
}

/**
 * Hạn mức chung cho mọi lời gọi AI theo yêu cầu của người dùng (tra từ, cụm từ, chia cụm, AI ghi nghĩa):
 * 200 lần / 10 phút và 2000 lần / ngày mỗi người. Admin không bị giới hạn.
 * Tài khoản tạo được dễ (Google) nên "cần đăng nhập" không đủ để chặn lạm dụng.
 */
export function aiAllowed(user: { id: number; role?: string }): boolean {
  if (user.role === "admin") return true;
  return allow(`ai:10m:${user.id}`, 200, 10 * 60_000) && allow(`ai:day:${user.id}`, 2000, 24 * 3600_000);
}
/**
 * Trần chung cho MỌI khách chưa đăng nhập cộng lại (mỗi ngày): hạn mức theo IP không chặn được người đổi IP liên tục (proxy / VPN)
 * → chặn tổng chi phí AI từ khách. Hết trần thì khách phải đăng nhập (người đã đăng nhập vẫn tính hạn mức riêng theo tài khoản).
 * Chỉ gọi khi hạn mức theo IP đã qua, để lượt bị chặn theo IP không ăn vào trần chung.
 */
const GUEST_DAILY_CAP = { dub: 150, translate: 1500, channel: 300 } as const;
export function guestAiAllowed(kind: keyof typeof GUEST_DAILY_CAP): boolean {
  return allow(`guest:${kind}:day`, GUEST_DAILY_CAP[kind], 24 * 3600_000);
}

export const AI_LIMIT_MSG ="Bạn dùng AI quá nhiều trong thời gian ngắn, thử lại sau ít phút nhé.";
