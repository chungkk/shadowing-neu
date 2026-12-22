import { timingSafeEqual } from "node:crypto";
import "server-only";
import { envAdminEmail, getCurrentUser, type User } from "./auth";
import { getVocabAutoSave } from "./db";

/** Tiện ích cho API JSON của app di động (/api/v1/…). Lỗi luôn có dạng { error: "…" }. */

export const fail = (error: string, status = 400) => Response.json({ error }, { status });

/** Đọc body JSON có giới hạn dung lượng (mặc định 2 MB); vượt trần hoặc sai định dạng → {} */
export async function body<T extends object>(req: Request, maxBytes = 2 * 1024 * 1024): Promise<Partial<T>> {
  try {
    const len = Number(req.headers.get("content-length"));
    if (Number.isFinite(len) && len > maxBytes) return {};
    if (!req.body) return {};
    const reader = req.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        return {};
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const data = JSON.parse(new TextDecoder().decode(merged));
    return data && typeof data === "object" ? (data as Partial<T>) : {};
  } catch {
    return {};
  }
}

export const str = (v: unknown) => (typeof v === "string" ? v : "");

/** Bắt buộc đăng nhập (header Authorization: Bearer <token>) */
export async function apiUser(): Promise<User | Response> {
  return (await getCurrentUser()) ?? fail("Chưa đăng nhập", 401);
}

/** Bắt buộc là admin (401 chưa đăng nhập · 403 không phải admin) */
export async function apiAdmin(): Promise<User | Response> {
  const user = await apiUser();
  if (user instanceof Response) return user;
  return user.role === "admin" ? user : fail("Chỉ admin mới làm được việc này", 403);
}

/** Dữ liệu người dùng trả cho app (không bao giờ có mật khẩu) */
/** Route chạy nền: bộ hẹn giờ trong instrumentation.ts (mã ngẫu nhiên tạo lúc khởi động) hoặc admin. Trả Response = từ chối */
export async function internalOrAdmin(req: Request): Promise<Response | null> {
  const token = (globalThis as unknown as { __autoPostToken?: string }).__autoPostToken;
  const sent = Buffer.from(req.headers.get("x-auto-post-token") ?? "");
  if (token && sent.length === token.length && timingSafeEqual(sent, Buffer.from(token))) return null;
  const admin = await apiAdmin();
  return admin instanceof Response ? admin : null;
}

export const publicUser = (u: User) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  lang: u.lang,
  hasPassword: u.hasPassword, // false → app hiện "Đặt mật khẩu" thay cho "Đổi mật khẩu"
  fixedAdmin: u.email === envAdminEmail(), // admin chính: email + mật khẩu lấy từ biến môi trường, không đổi / xoá được
  createdAt: u.createdAt,
  // Ảnh đại diện (cần đăng nhập để xem); ?v= đổi khi đổi ảnh → app không dùng ảnh cũ trong cache
  avatarUrl: u.avatarAt ? `/api/v1/avatar/${u.id}?v=${u.avatarAt}` : null,
  vocabAutoSave: getVocabAutoSave(u.id), // cài đặt cá nhân: tự lưu từ vừa tra trong bài học vào sổ từ vựng
});

/** Ngôn ngữ giao diện app hỗ trợ */
export const APP_LANGS = ["vi", "de"] as const;
export const appLang = (v: unknown) => (APP_LANGS as readonly unknown[]).includes(v) ? (v as string) : null;
