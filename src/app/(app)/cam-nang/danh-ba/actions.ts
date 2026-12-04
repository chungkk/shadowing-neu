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
  MAX_PHOTOS,
  removeProviderImage,
  saveDirRequest,
  saveProviderImage,
  saveReview,
  toggleFavorite,
  trackProvider,
  updateProvider,
  listOwnedProviders,
  type DirRequestKind,
  type Provider,
} from "@/lib/danh-ba";
import { readProviderFields } from "@/lib/danh-ba-form";
import { chatJson, translationEnabled } from "@/lib/translate";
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
    // Đang đăng nhập → tài khoản này quản lý hồ sơ luôn (sửa được sau khi admin duyệt đăng)
    ownerUserId: user?.id ?? null,
  });
  notifyAdmin(`Hồ sơ mới chờ duyệt: ${name}`, `${name} · ${city}\nNgười gửi: ${contactEmail}\nMã: #${id}\n\nDuyệt tại /admin/danh-ba?status=pending`, contactEmail);
  return {
    ok: user
      ? "Đã nhận hồ sơ! Chúng tôi sẽ kiểm tra và đăng trong vài ngày. Bạn có thể bổ sung giờ mở cửa, ảnh, logo ngay ở mục “Hồ sơ của tôi”."
      : "Đã nhận hồ sơ! Chúng tôi sẽ kiểm tra và đăng trong vài ngày, có thể liên hệ qua email để xác nhận.",
  };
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
  if (kind === "verify" && (!user || provider?.ownerUserId !== user.id)) return { error: "Chỉ chủ hồ sơ (đã đăng nhập) mới xin xác minh được — hãy gửi “Đây là hồ sơ của tôi” trước." };
  const id = saveDirRequest({ providerId: provider?.id ?? null, kind, name, email, message, userId: user?.id ?? null });
  notifyAdmin(
    `${DIR_REQUEST_LABEL[kind]}: ${provider?.name ?? "(không rõ hồ sơ)"}`,
    `${message || "(không có lời nhắn)"}\n\n— ${name} <${email}>\nMã yêu cầu: #${id}\nXử lý tại /admin/danh-ba/yeu-cau`,
    email,
  );
  return {
    ok:
      kind === "remove"
        ? "Đã nhận yêu cầu xóa. Chúng tôi xử lý trong tối đa 14 ngày và báo lại qua email."
        : kind === "claim" && user
          ? "Đã nhận yêu cầu. Sau khi xác minh, hồ sơ sẽ hiện trong mục “Hồ sơ của tôi” của tài khoản này để bạn tự sửa."
          : "Đã nhận yêu cầu. Chúng tôi sẽ phản hồi qua email trong vài ngày làm việc.",
  };
}

// ---- Chủ hồ sơ ----

/** Hồ sơ mà người đang đăng nhập được quản lý (admin quản lý được mọi hồ sơ) */
async function ownedProvider(id: number): Promise<{ p: Provider; userId: number; isAdmin: boolean } | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const p = getProvider(id);
  if (!p || (p.ownerUserId !== user.id && user.role !== "admin")) return null;
  return { p, userId: user.id, isAdmin: user.role === "admin" };
}

/** Chủ hồ sơ tự sửa: hiện ngay (đã được admin giao quyền), admin nhận email để kiểm tra lại */
export async function ownerSaveAction(_prev: DirFormState, fd: FormData): Promise<DirFormState> {
  const own = await ownedProvider(Number(fd.get("id")));
  if (!own) return { error: "Bạn không quản lý hồ sơ này." };
  if (!allow(`dir-owner:u:${own.userId}`, 30, HOUR)) return { error: "Bạn lưu khá nhiều trong thời gian ngắn, thử lại sau nhé." };
  const input = readProviderFields(fd);
  if (typeof input === "string") return { error: input };
  const { p } = own;
  // Địa chỉ không đổi → giữ toạ độ cũ (thường chính xác hơn toạ độ theo PLZ)
  const sameAddress = input.street === p.street && input.plz === p.plz && input.city === p.city;
  updateProvider(p.id, {
    ...input,
    ...(sameAddress && { lat: p.lat, lon: p.lon }),
    status: p.status,
    confirmed: true,
  });
  if (!own.isAdmin) notifyAdmin(`Chủ hồ sơ vừa sửa: ${input.name}`, `Hồ sơ #${p.id} vừa được chủ hồ sơ cập nhật.\nKiểm tra tại /admin/danh-ba/${p.id}`);
  refresh();
  return { ok: "Đã lưu — trang hồ sơ đã cập nhật." };
}

/** Tải logo / ảnh giới thiệu (trình duyệt đã thu nhỏ thành JPEG trước khi gửi) */
export async function ownerImageAction(_prev: DirFormState, fd: FormData): Promise<DirFormState> {
  const own = await ownedProvider(Number(fd.get("id")));
  if (!own) return { error: "Bạn không quản lý hồ sơ này." };
  if (!allow(`dir-img:u:${own.userId}`, 40, HOUR)) return { error: "Bạn tải khá nhiều ảnh trong thời gian ngắn, thử lại sau nhé." };
  const slot = fd.get("slot") === "logo" ? "logo" : "photo";
  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Chọn ảnh." };
  const err = saveProviderImage(own.p.id, slot, new Uint8Array(await file.arrayBuffer()));
  if (err) return { error: err };
  refresh();
  return { ok: slot === "logo" ? "Đã cập nhật logo." : `Đã thêm ảnh (tối đa ${MAX_PHOTOS}).` };
}

export async function ownerRemoveImageAction(id: number, file: "logo" | number) {
  const own = await ownedProvider(id);
  if (!own) return;
  removeProviderImage(id, file);
  refresh();
}

/** Dịch phần giới thiệu tiếng Việt sang tiếng Đức bằng AI (chủ hồ sơ / admin) */
export async function translateToGermanAction(vi: string): Promise<{ text?: string; error?: string }> {
  const user = await getCurrentUser();
  if (!user) return { error: "Đăng nhập để dùng dịch tự động." };
  if (user.role !== "admin" && !listOwnedProviders(user.id).length) return { error: "Chỉ chủ hồ sơ mới dùng được dịch tự động." };
  if (!translationEnabled()) return { error: "Server chưa cấu hình AI để dịch." };
  if (!allow(`dir-tr:u:${user.id}`, 20, HOUR)) return { error: "Bạn dịch khá nhiều trong thời gian ngắn, thử lại sau nhé." };
  const source = String(vi ?? "").trim().slice(0, 5000);
  if (source.length < 20) return { error: "Phần giới thiệu tiếng Việt quá ngắn." };
  try {
    const r = await chatJson<{ de: string }>(
      "Bạn là biên dịch viên chuyên nghiệp Việt → Đức. Dịch đoạn giới thiệu doanh nghiệp/dịch vụ sau sang tiếng Đức chuẩn, lịch sự (Sie), tự nhiên như văn bản doanh nghiệp Đức. " +
        "Giữ nguyên tên riêng, số điện thoại, địa chỉ, xuống dòng và gạch đầu dòng. Không thêm thông tin mới. Trả về JSON {\"de\": \"<bản dịch>\"}.",
      { text: source },
      (x): x is { de: string } => typeof (x as { de?: unknown })?.de === "string" && (x as { de: string }).de.trim().length > 0,
      { prefer: "large", timeoutMs: 45_000 },
    );
    return { text: r.de.trim() };
  } catch (e) {
    return { error: (e as Error).message || "Không dịch được lúc này." };
  }
}

/** Đếm lượt bấm gọi / nhắn / email / website trên trang hồ sơ (thống kê cho chủ hồ sơ) */
export async function trackContactAction(providerId: number) {
  if (!Number.isInteger(providerId)) return;
  if (!allow(`dir-click:ip:${await clientIp()}:${providerId}`, 5, HOUR)) return;
  const p = getProvider(providerId);
  if (p?.status === "published") trackProvider(providerId, "contacts");
}
