// Đường dẫn của phần Lái xe — file nhẹ (không đọc bộ câu hỏi, không server-only) để proxy.ts dùng được.
// lib/laixe/index.ts kiểm lúc chạy rằng các hằng số này khớp dữ liệu (như lib/lid/routes.ts).

export const LAIXE_BASE = "/lai-xe";

/** Chủ đề (Thema) có trong bộ câu hỏi — /lai-xe/hoc/1.1 */
export const LAIXE_THEMES: readonly string[] = [
  "1.1", "1.2", "1.3", "1.4", "1.5", "1.7", "1.8", "2.1", "2.2", "2.4", "2.5", "2.6", "2.7", "2.8",
];

/** Chương (Kapitel) có trong bộ câu hỏi — /lai-xe/hoc/1.1.01 */
export const LAIXE_CHAPTERS: readonly string[] = [
  "1.1.01", "1.1.02", "1.1.03", "1.1.04", "1.1.05", "1.1.06", "1.1.07", "1.1.09", "1.1.10", "1.2.01", "1.2.02",
  "1.2.03", "1.2.04", "1.2.05", "1.2.06", "1.2.07", "1.2.09", "1.2.10", "1.2.11", "1.2.12", "1.2.16", "1.2.17",
  "1.2.19", "1.2.20", "1.2.22", "1.2.23", "1.2.26", "1.2.34", "1.2.36", "1.2.37", "1.2.38", "1.3.01", "1.4.40",
  "1.4.41", "1.4.42", "1.4.43", "1.5.01", "1.7.01", "1.8.01", "2.1.01", "2.1.02", "2.1.03", "2.1.04", "2.1.05",
  "2.1.06", "2.1.07", "2.1.08", "2.1.09", "2.1.10", "2.1.11", "2.2.02", "2.2.03", "2.2.04", "2.2.05", "2.2.06",
  "2.2.07", "2.2.09", "2.2.11", "2.2.12", "2.2.13", "2.2.14", "2.2.15", "2.2.16", "2.2.17", "2.2.18", "2.2.21",
  "2.2.22", "2.2.23", "2.2.26", "2.2.29", "2.2.30", "2.2.32", "2.2.34", "2.2.36", "2.2.37", "2.2.38", "2.4.40",
  "2.4.41", "2.4.42", "2.4.43", "2.5.01", "2.6.01", "2.6.02", "2.6.03", "2.6.04", "2.6.05", "2.6.06", "2.6.07",
  "2.7.01", "2.7.02", "2.7.03", "2.7.04", "2.7.05", "2.7.06", "2.7.07", "2.7.08", "2.7.09", "2.7.10", "2.8.01",
];

/** Mọi giá trị hợp lệ của /lai-xe/hoc/[scope] (theo hạng nào đó; hạng đang học không có phạm vi này thì trang tự báo trống) */
/** Phạm vi đặc biệt: cả bộ câu của hạng theo thứ tự · chỉ các câu 5 điểm (sai 2 câu là trượt) */
export const LAIXE_SPECIAL_SCOPES = ["tat-ca", "5-diem"] as const;

export const LAIXE_SCOPES: readonly string[] = ["grund", "zusatz", ...LAIXE_SPECIAL_SCOPES, ...LAIXE_THEMES, ...LAIXE_CHAPTERS];

/** Web chỉ mở vài đề mẫu đầu; số còn lại học trên app (API /api/v1 cho app vẫn trả đủ). */
export const WEB_BOGEN_LIMIT = 3;

/** Trang con cố định một cấp */
export const LAIXE_PAGES = ["hoc", "thi-thu", "de-mau", "cau-sai", "danh-dau", "thong-ke", "hang", "cai-dat"] as const;

/** Trang cần đăng nhập: chưa có cookie phiên thì proxy chuyển sang /login (HTTP 307 thật, thay vì chuyển hướng giữa luồng stream) */
export const LAIXE_PRIVATE = /^\/lai-xe\/(cau-sai|danh-dau|thong-ke|thi-thu\/\d+)\/?$/;

/** Đường dẫn /lai-xe/... có khớp route nào không (đường dẫn sau /lai-xe/, đã tách theo "/") */
export function isLaixePath(parts: string[]): boolean {
  if (parts.length === 0) return true;
  const [a, b] = parts;
  if (parts.length === 1) return (LAIXE_PAGES as readonly string[]).includes(a) || a.startsWith("opengraph-image");
  if (parts.length !== 2) return false;
  if (a === "hoc") return LAIXE_SCOPES.includes(b);
  if (a === "thi-thu") return b === "lam-bai" || /^\d{1,10}$/.test(b);
  if (a === "de-mau") return /^[1-9]\d*$/.test(b) && Number(b) <= WEB_BOGEN_LIMIT;
  return false;
}
