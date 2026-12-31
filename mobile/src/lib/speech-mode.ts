/**
 * Chọn cách nghe khi chấm phát âm: "online" (bộ nhận dạng mặc định của máy, có thể gửi tiếng lên Apple / Google)
 * hay "device" (nghe hẳn trên máy, không cần mạng). File thuần, test: tools/speech-mode.test.mjs
 */
export type ListenMode = "online" | "device";
/** ready: nghe được khi mất mạng · missing: Android chưa tải gói tiếng Đức · none: máy không có · unknown: chưa biết, cứ thử */
export type Pack = "ready" | "missing" | "none" | "unknown";

export const firstMode = (online: boolean, pack: Pack): ListenMode =>
  !online && (pack === "ready" || pack === "unknown") ? "device" : "online";

/** Lỗi do chính chế độ đang dùng không chạy được (khác với lỗi micro, không nghe thấy gì, bị huỷ…) */
const MODE_ERRORS: Record<ListenMode, string[]> = {
  online: ["network"],
  device: ["not-allowed", "service-not-allowed", "language-not-supported", "network"],
};

/** Chế độ nên thử tiếp sau lỗi, null = thôi. Mỗi lượt chỉ đổi một lần, kẻo nhảy qua lại mãi. */
export function nextMode(mode: ListenMode, error: string, pack: Pack, switched: boolean): ListenMode | null {
  if (switched || !MODE_ERRORS[mode].includes(error)) return null;
  if (mode === "device") return "online";
  return pack === "ready" || pack === "unknown" ? "device" : null;
}

const tag = (s: string) => s.toLowerCase().replace("_", "-");
const has = (list: string[], locale: string) => list.some((l) => tag(l) === tag(locale));

export const packOf = (r: { locales: string[]; installedLocales: string[] }, locale: string): Pack =>
  has(r.installedLocales, locale) ? "ready" : has(r.locales, locale) ? "missing" : "none";
