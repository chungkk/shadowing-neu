import "server-only";
import { isDirCategory, WEEKDAYS, type OpeningHours } from "./danh-ba-types";
import type { ProviderInput } from "./danh-ba";

const s = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Đọc các ô chung của form hồ sơ (admin + chủ hồ sơ). Không gồm trạng thái / xác nhận / xác minh — admin tự thêm.
 * Trả chuỗi = lỗi để hiện cho người dùng.
 */
export function readProviderFields(fd: FormData): Omit<ProviderInput, "status" | "confirmed" | "verified"> | string {
  const name = s(fd, "name", 160);
  const category = s(fd, "category", 40);
  if (name.length < 2) return "Thiếu tên";
  if (!isDirCategory(category)) return "Chọn ngành";
  const plz = s(fd, "plz", 5);
  if (plz && !/^\d{5}$/.test(plz)) return "PLZ gồm 5 chữ số";
  const email = s(fd, "email", 254).toLowerCase();
  if (email && !EMAIL_RE.test(email)) return "Email không hợp lệ";
  const lat = s(fd, "lat", 20);
  const lon = s(fd, "lon", 20);
  const hours: OpeningHours = {};
  for (const d of WEEKDAYS) {
    const v = s(fd, `hours_${d}`, 60);
    if (v) hours[d] = v;
  }
  return {
    name,
    category,
    description: s(fd, "description", 5000),
    descriptionDe: s(fd, "descriptionDe", 5000),
    services: s(fd, "services", 2000)
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 30),
    street: s(fd, "street", 120),
    plz,
    city: s(fd, "city", 80),
    ...(fd.has("lat") && { lat: lat ? Number(lat.replace(",", ".")) : null, lon: lon ? Number(lon.replace(",", ".")) : null }),
    phone: s(fd, "phone", 40),
    email,
    website: s(fd, "website", 300),
    whatsapp: s(fd, "whatsapp", 40),
    contactPerson: s(fd, "contactPerson", 120),
    hours,
    facebook: s(fd, "facebook", 200),
    instagram: s(fd, "instagram", 200),
    tiktok: s(fd, "tiktok", 200),
    youtube: s(fd, "youtube", 200),
    online: fd.get("online") === "on",
    evening: fd.get("evening") === "on",
  };
}
