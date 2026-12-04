"use server";

import { refresh } from "next/cache";
import { envAdminEmail, getCurrentUser } from "@/lib/auth";
import {
  createProvider,
  deleteOwnReview,
  DIR_REQUEST_KINDS,
  DIR_REQUEST_LABEL,
  getProvider,
  isDirCategory,
  saveDirRequest,
  saveReview,
  toggleFavorite,
  type DirRequestKind,
} from "@/lib/danh-ba";
import { mailConfigured, sendMail } from "@/lib/mail";
import { allow, clientIp } from "@/lib/rate-limit";

export type DirFormState = { error?: string; ok?: string };

const HOUR = 60 * 60 * 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (fd: FormData, key: string, max: number) => String(fd.get(key) ?? "").trim().slice(0, max);

/** Báo admin qua email (chạy nền, lỗi gửi không làm hỏng việc lưu) */
function notifyAdmin(subject: string, body: string, replyTo?: string) {
  const admin = envAdminEmail();
  if (!admin || !mailConfigured()) return;
  const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const html = `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;color:#111;white-space:pre-wrap">${esc(body)}</div>`;
  sendMail({ to: admin, replyTo: replyTo || undefined, subject: `[Danh bạ] ${subject}`, text: body, html }).catch((e) =>
    console.error("[mail] báo danh bạ thất bại:", e),
  );
}

/** Lưu / bỏ lưu hồ sơ. Chưa đăng nhập → { login: true } để giao diện mở popup đăng nhập */
export async function toggleFavoriteAction(providerId: number): Promise<{ saved?: boolean; login?: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { login: true };
  if (!getProvider(providerId)) return {};
  const saved = toggleFavorite(user.id, providerId);
  refresh();
  return { saved };
}

/** Viết / sửa đánh giá: cần đăng nhập, chờ admin duyệt trước khi hiện */
export async function reviewAction(_prev: DirFormState, fd: FormData): Promise<DirFormState> {
  const user = await getCurrentUser();
  if (!user) return { error: "Đăng nhập để viết đánh giá." };
  if (!allow(`dir-review:u:${user.id}`, 10, HOUR)) return { error: "Bạn gửi khá nhiều trong thời gian ngắn, thử lại sau nhé." };
  const providerId = Number(fd.get("providerId"));
  const provider = getProvider(providerId);
  if (!provider || provider.status !== "published") return { error: "Không tìm thấy hồ sơ." };
  const rating = Number(fd.get("rating"));
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { error: "Chọn số sao từ 1 đến 5." };
  const body = text(fd, "text", 2000);
  if (body.length < 20) return { error: "Viết ít nhất 20 ký tự về trải nghiệm thật của bạn." };
  saveReview(providerId, user.id, rating, body);
  notifyAdmin(`Đánh giá mới chờ duyệt: ${provider.name}`, `${"★".repeat(rating)} — ${user.name}\n\n${body}`);
  refresh();
  return { ok: "Cảm ơn bạn! Đánh giá sẽ hiện sau khi được kiểm duyệt." };
}

export async function deleteReviewAction(providerId: number) {
  const user = await getCurrentUser();
  if (!user) return;
  deleteOwnReview(providerId, user.id);
  refresh();
}

/** Nhà cung cấp tự đăng hồ sơ (khách cũng gửi được) → chờ admin duyệt */
export async function submitProviderAction(_prev: DirFormState, fd: FormData): Promise<DirFormState> {
  const user = await getCurrentUser();
  if (!allow(`dir-submit:ip:${await clientIp()}`, 5, HOUR)) return { error: "Bạn gửi khá nhiều trong thời gian ngắn, thử lại sau nhé." };
  if (text(fd, "website2", 100)) return { ok: "Đã gửi." }; // ô bẫy bot (ẩn với người thật)

  const name = text(fd, "name", 160);
  const category = text(fd, "category", 40);
  const city = text(fd, "city", 80);
  const plz = text(fd, "plz", 5);
  const email = text(fd, "email", 254).toLowerCase();
  const contactEmail = text(fd, "submitterEmail", 254).toLowerCase() || email || user?.email || "";
  if (name.length < 3) return { error: "Nhập tên doanh nghiệp / văn phòng." };
  if (!isDirCategory(category)) return { error: "Chọn ngành nghề." };
  if (!city) return { error: "Nhập thành phố." };
  if (plz && !/^\d{5}$/.test(plz)) return { error: "Mã bưu chính (PLZ) gồm 5 chữ số." };
  if (!contactEmail || !EMAIL_RE.test(contactEmail)) return { error: "Cần một email hợp lệ để chúng tôi liên hệ xác nhận." };
  if (email && !EMAIL_RE.test(email)) return { error: "Email liên hệ của hồ sơ không hợp lệ." };
  if (fd.get("consent") !== "on") return { error: "Cần xác nhận bạn có quyền đăng thông tin này." };

  const services = text(fd, "services", 1000)
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);
  const { id } = createProvider({
    name,
    category,
    description: text(fd, "description", 3000),
    services,
    street: text(fd, "street", 120),
    plz,
    city,
    phone: text(fd, "phone", 40),
    email,
    website: text(fd, "website", 300),
    whatsapp: text(fd, "whatsapp", 40),
    online: fd.get("online") === "on",
    evening: fd.get("evening") === "on",
    status: "pending",
    confirmed: true,
    origin: "submit",
    submitterEmail: contactEmail,
    submittedBy: user?.id ?? null,
  });
  notifyAdmin(`Hồ sơ mới chờ duyệt: ${name}`, `${name} · ${city}\nNgười gửi: ${contactEmail}\nMã: #${id}\n\nDuyệt tại /admin/danh-ba?status=pending`, contactEmail);
  return { ok: "Đã nhận hồ sơ! Chúng tôi sẽ kiểm tra và đăng trong vài ngày, có thể liên hệ qua email để xác nhận." };
}

/** Nhận quản lý / yêu cầu xóa / báo sai / báo vi phạm một hồ sơ (khách cũng gửi được) */
export async function requestAction(_prev: DirFormState, fd: FormData): Promise<DirFormState> {
  const user = await getCurrentUser();
  if (!allow(`dir-request:ip:${await clientIp()}`, 10, HOUR)) return { error: "Bạn gửi khá nhiều trong thời gian ngắn, thử lại sau nhé." };
  const kind = String(fd.get("kind") ?? "") as DirRequestKind;
  if (!DIR_REQUEST_KINDS.includes(kind)) return { error: "Chọn loại yêu cầu." };
  const providerId = Number(fd.get("providerId")) || null;
  const provider = providerId ? getProvider(providerId) : null;
  const name = text(fd, "name", 120) || user?.name || "";
  const email = (text(fd, "email", 254) || user?.email || "").toLowerCase();
  const message = text(fd, "message", 3000);
  if (!EMAIL_RE.test(email)) return { error: "Cần email hợp lệ để chúng tôi phản hồi." };
  if (kind !== "remove" && message.length < 10) return { error: "Mô tả ngắn gọn yêu cầu của bạn (ít nhất 10 ký tự)." };
  const id = saveDirRequest({ providerId: provider?.id ?? null, kind, name, email, message });
  notifyAdmin(
    `${DIR_REQUEST_LABEL[kind]}: ${provider?.name ?? "(không rõ hồ sơ)"}`,
    `${message || "(không có lời nhắn)"}\n\n— ${name} <${email}>\nMã yêu cầu: #${id}\nXử lý tại /admin/danh-ba/yeu-cau`,
    email,
  );
  return {
    ok:
      kind === "remove"
        ? "Đã nhận yêu cầu xóa. Chúng tôi xử lý trong tối đa 14 ngày và báo lại qua email."
        : "Đã nhận yêu cầu. Chúng tôi sẽ phản hồi qua email trong vài ngày làm việc.",
  };
}
