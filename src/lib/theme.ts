/** light: nền kem chữ xanh đen mặc định · dark: nền xanh đêm chữ sáng */
export type Theme = "light" | "dark";

/** Chủ đề mùa vụ toàn trang ("noel" | null). Đặt về null cho giao diện Trắng–Đen–Xanh lá chuẩn. */
export type Season = "noel" | null;
export const SEASONAL_THEME: Season = null;

export const THEME_KEY = "ds-theme";

/** Cho phép chuyển đổi Sáng (mặc định) ↔ Tối. */
export const FORCE_DARK = false;

/** Giao diện mặc định (dùng cho màu thanh trình duyệt, manifest) */
export const DEFAULT_THEME: Theme = FORCE_DARK ? "dark" : "light";

/** Thứ tự khi bấm nút đổi giao diện */
export const THEME_NEXT: Record<Theme, Theme> = { dark: "light", light: "dark" };

/** Màu thanh trình duyệt trên điện thoại, khớp nền trang (--background) vì header cùng màu nền */
export const THEME_COLOR: Record<Theme, string> =
  SEASONAL_THEME === "noel"
    ? { light: "#faf9f6", dark: "#060607" }
    : { light: "#f7f6f1", dark: "#111815" };

/** Chạy trong <head> trước khi vẽ trang để tránh chớp sai giao diện khi tải */
export const THEME_INIT_SCRIPT = FORCE_DARK
  ? `document.documentElement.setAttribute("data-theme","dark")`
  : `(function(){try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="dark")document.documentElement.setAttribute("data-theme","dark")}catch(e){}})()`;

/** Khu vực của trang (màu nhấn trên khối đậm) — tính từ đường dẫn, gắn data-zone lên <html>.
 *  Không dựa vào DOM vì Next giữ trang cũ (ẩn) trong DOM sau khi chuyển trang. */
export type Zone = "laixe" | "lid";
export function zoneOf(pathname: string): Zone | null {
  if (pathname === "/lai-xe" || pathname.startsWith("/lai-xe/")) return "laixe";
  if (pathname === "/leben-in-deutschland" || pathname.startsWith("/leben-in-deutschland/")) return "lid";
  return null;
}

/** Gắn data-zone trước khi vẽ trang để dải màu đúng ngay từ lần tải đầu */
export const ZONE_INIT_SCRIPT = `(function(){var p=location.pathname,z=p==="/lai-xe"||p.indexOf("/lai-xe/")===0?"laixe":p==="/leben-in-deutschland"||p.indexOf("/leben-in-deutschland/")===0?"lid":"";if(z)document.documentElement.setAttribute("data-zone",z)})()`;
