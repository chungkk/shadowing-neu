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
    : { light: "#eeece2", dark: "#0f1311" };

/** Chạy trong <head> trước khi vẽ trang để tránh chớp sai giao diện khi tải */
export const THEME_INIT_SCRIPT = FORCE_DARK
  ? `document.documentElement.setAttribute("data-theme","dark")`
  : `(function(){try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="dark")document.documentElement.setAttribute("data-theme","dark")}catch(e){}})()`;

/** Thanh trình duyệt trên điện thoại khớp nền đang hiện (nền đổi theo khu và theo sáng / tối) */
export function syncThemeColor() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--background").trim();
  if (bg) document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", bg));
}

/** Khu vực của trang (nền trang, khối đậm) — tính từ đường dẫn, gắn data-zone lên <html>.
 *  Không dựa vào DOM vì Next giữ trang cũ (ẩn) trong DOM sau khi chuyển trang. */
export type Zone = "de" | "laixe" | "lid" | "guide";
const ZONE_PATHS: [string, Zone][] = [
  ["/tieng-duc", "de"],
  ["/vocab", "de"],
  ["/ngu-phap", "de"],
  ["/tra-cau", "de"],
  ["/blog", "de"],
  ["/sprechen", "de"],
  ["/lai-xe", "laixe"],
  ["/leben-in-deutschland", "lid"],
  ["/cam-nang", "guide"],
];
export function zoneOf(pathname: string): Zone | null {
  return ZONE_PATHS.find(([base]) => pathname === base || pathname.startsWith(`${base}/`))?.[1] ?? null;
}

/** Gắn data-zone trước khi vẽ trang để màu khu đúng ngay từ lần tải đầu */
export const ZONE_INIT_SCRIPT = `(function(){var p=location.pathname,z=${JSON.stringify(ZONE_PATHS)};for(var i=0;i<z.length;i++)if(p===z[i][0]||p.indexOf(z[i][0]+"/")===0){document.documentElement.setAttribute("data-zone",z[i][1]);break}})()`;
