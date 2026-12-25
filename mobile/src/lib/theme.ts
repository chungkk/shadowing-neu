import * as SecureStore from "expo-secure-store";
import * as SystemUI from "expo-system-ui";
import { Appearance } from "react-native";
import { useSyncExternalStore } from "react";

export type Scheme = "light" | "dark";
export type ThemePref = Scheme | "system";

/**
 * Cùng token với web (src/app/(app)/styles/foundation/tokens.css, DESIGN.md): phẳng và thoáng —
 * nền kem, thẻ trắng không đổ bóng, chữ xanh đen; xanh lá chỉ dành cho thương hiệu và hành động.
 * Tên khoá cũ (ink, inkLine, card2, bar…) giữ nguyên để mọi màn vẫn chạy.
 */
const LIGHT = {
  background: "#f7f6f1", // nền toàn trang
  card: "#ffffff", // card, tile, khung bài học
  card2: "#eceee4", // bề mặt phụ, hover, header bảng
  raised: "#ffffff", // lớp nổi (popover, dialog)
  bar: "#f7f6f1", // thanh trên cùng
  border: "#d8dad0", // viền nút / input
  line: "#e6e6dd", // đường kẻ phân cách, viền card mảnh
  ink: "#10291d", // chữ chính / nút đen
  inkLine: "#10291d",
  text: "#10291d",
  muted: "#55655c",
  link: "#14713a",
  accent: "#16a34a", // xanh lá Emerald thương hiệu
  accentDark: "#15803d",
  accentText: "#14713a",
  accentSoft: "#e8f5ec",
  onAccent: "#ffffff",
  buttonBg: "#15803d", // .btn-primary trên nền sáng
  amber: "#92400e",
  onAmber: "#09090b",
  gold: "#d97706",
  goldDark: "#b45309",
  goldSoft: "#fefce8",
  coral: "#ea580c",
  coralDark: "#c2410c",
  coralBtn: "#c2410c", // .btn-record
  coralSoft: "#fff7ed",
  coralText: "#c2410c",
  grape: "#7c3aed",
  grapeDark: "#6d28d9",
  grapeSoft: "#f5f3ff",
  grapeText: "#6d28d9",
  ok: "#16a34a",
  okDark: "#15803d",
  okSoft: "#e8f5ec",
  okText: "#14713a",
  phrase: "#0f766e", // cụm từ cố định AI tìm thấy
  gem: "#047857", // Exp ngọc lục bảo
  gemFill: "#059669",
  gemDark: "#047857",
  gemSoft: "#e8f5ec",
  red: "#dc2626",
  redDark: "#b91c1c",
  redText: "#b91c1c",
  redSoft: "#fef2f2",
  // Màu nền dịu cho từng bước học trong transcript (như tokens.css)
  candy: "#eceee4", // nói
  sun: "#fefce8", // chép chính tả
  leaf: "#dcfce7", // đúng / so sánh
  aqua: "#e8f5ec", // nghe
};

/** Tối: nền xanh rêu rất đậm, chữ trắng ngả xanh (như [data-theme="dark"] của web) */
const DARK: typeof LIGHT = {
  background: "#111815",
  card: "#19231e",
  card2: "#212d27",
  raised: "#1c2822",
  bar: "#111815",
  border: "#31423a",
  line: "#27352e",
  ink: "#eef4f0",
  inkLine: "#eef4f0",
  text: "#eef4f0",
  muted: "#9fb1a7",
  link: "#4ade80",
  accent: "#22c55e",
  accentDark: "#16a34a",
  accentText: "#4ade80",
  accentSoft: "#143322",
  onAccent: "#052010", // chữ tối trên nền #22c55e đạt AAA
  buttonBg: "#22c55e",
  amber: "#fcd34d",
  onAmber: "#09090b",
  gold: "#fbbf24",
  goldDark: "#d97706",
  goldSoft: "#261d0a",
  coral: "#fb923c",
  coralDark: "#ea580c",
  coralBtn: "#c2410c",
  coralSoft: "#28170d",
  coralText: "#fdba74",
  grape: "#a78bfa",
  grapeDark: "#7c3aed",
  grapeSoft: "#1d1633",
  grapeText: "#c4b5fd",
  ok: "#22c55e",
  okDark: "#16a34a",
  okSoft: "#143322",
  okText: "#4ade80",
  phrase: "#2dd4bf",
  gem: "#34d399",
  gemFill: "#10b981",
  gemDark: "#143329",
  gemSoft: "#143329",
  red: "#f87171",
  redDark: "#dc2626",
  redText: "#f87171",
  redSoft: "#2a1215",
  candy: "#212d27",
  sun: "#241e0d",
  leaf: "#143322",
  aqua: "#143322",
};

export const PALETTE: Record<Scheme, typeof LIGHT> = { light: LIGHT, dark: DARK };

const STORE_KEY = "ds-theme"; // cùng tên khoá với web

function readPref(): ThemePref {
  try {
    const v = SecureStore.getItem(STORE_KEY);
    return v === "dark" || v === "system" ? v : "light";
  } catch {
    return "light";
  }
}

const resolve = (p: ThemePref): Scheme => {
  if (p !== "system") return p;
  return Appearance.getColorScheme() === "dark" ? "dark" : "light";
};

let pref: ThemePref = readPref();
let scheme: Scheme = resolve(pref);
const listeners = new Set<() => void>();
let pendingSysTimer: ReturnType<typeof setTimeout> | undefined;

const applyScheme = (next: Scheme) => {
  if (pendingSysTimer) {
    clearTimeout(pendingSysTimer);
    pendingSysTimer = undefined;
  }
  if (next === scheme) {
    SystemUI.setBackgroundColorAsync(PALETTE[scheme].background).catch(() => {});
    return false;
  }
  scheme = next;
  SystemUI.setBackgroundColorAsync(PALETTE[scheme].background).catch(() => {});
  return true;
};

/** Thanh tab, thanh tiêu đề, bàn phím, hộp thoại hệ thống đi theo giao diện của app */
function applyNative() {
  Appearance.setColorScheme(pref === "system" ? "auto" : pref);
  scheme = resolve(pref);
  SystemUI.setBackgroundColorAsync(PALETTE[scheme].background).catch(() => {});
}
applyNative();

Appearance.addChangeListener(({ colorScheme }) => {
  if (pref !== "system") return;
  const next: Scheme = colorScheme === "dark" ? "dark" : "light";
  if (applyScheme(next)) listeners.forEach((l) => l());
});

export const isDark = () => scheme === "dark";
export const getScheme = () => scheme;
export const getThemePref = () => pref;

export function setThemePref(next: ThemePref) {
  if (next === pref) return;
  const wasSystem = pref === "system";
  pref = next;
  SecureStore.setItemAsync(STORE_KEY, next).catch(() => {});
  if (next === "system" && !wasSystem) {
    Appearance.setColorScheme("auto");
    if (pendingSysTimer) clearTimeout(pendingSysTimer);
    pendingSysTimer = setTimeout(() => {
      pendingSysTimer = undefined;
      if (pref !== "system") return;
      if (applyScheme(resolve("system"))) listeners.forEach((l) => l());
    }, 120);
  } else {
    applyNative();
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useScheme = () => useSyncExternalStore(subscribe, getScheme);
export const useThemePref = () => useSyncExternalStore(subscribe, getThemePref);

/**
 * Giá trị đọc theo giao diện hiện tại, dùng như một object thường (kể cả ở cấp module).
 * Đổi giao diện thì cây màn hình được dựng lại (ThemeRoot) nên mọi chỗ đọc đều lấy màu mới.
 */
export function themed<T extends object>(make: () => T): T {
  const cache: Partial<Record<Scheme, T>> = {};
  const cur = () => (cache[scheme] ??= make());
  return new Proxy({} as T, {
    get: (_, k) => Reflect.get(cur(), k),
    has: (_, k) => Reflect.has(cur(), k),
    ownKeys: () => Reflect.ownKeys(cur()),
    getOwnPropertyDescriptor: (_, k) => {
      const d = Reflect.getOwnPropertyDescriptor(cur(), k);
      return d && { ...d, configurable: true };
    },
  });
}

export const C = themed(() => PALETTE[scheme]);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Màu #rrggbb với độ trong suốt */
export function alpha(hex: string, a: number) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** Khung phẳng như .card của web: thẻ trắng + viền mảnh 1px, không bóng */
export const STICKER = themed(() => ({ borderWidth: 1, borderColor: C.line }));

/** Bo góc chung, khớp --radius-* của web: khung 20 · ô / nút 14 · nhỏ 10 */
export const R = { sm: 10, md: 14, lg: 20, xl: 24 } as const;

/** Khối màu đậm (.on-band của web) — chỉ dùng cho thẻ chính của màn, chữ trắng */
export const BAND = themed(() => (isDark() ? { bg: "#14382a", deep: "#0f2c21" } : { bg: "#0f3f2a", deep: "#0b3322" }));

/** Màu nhận diện khu vực (data-sec của web): toàn app dùng xanh lá Emerald, riêng ink màu mực */
export type Sec = "de" | "laixe" | "lid" | "ink";
export type SecColors = { sec: string; secDark: string; secSoft: string; secText: string; onSec: string };
export const SEC = themed((): Record<Sec, SecColors> => ({
  de: { sec: C.buttonBg, secDark: C.accentDark, secSoft: C.accentSoft, secText: C.accentText, onSec: C.onAccent },
  laixe: { sec: C.buttonBg, secDark: C.accentDark, secSoft: C.accentSoft, secText: C.accentText, onSec: C.onAccent },
  lid: { sec: C.buttonBg, secDark: C.accentDark, secSoft: C.accentSoft, secText: C.accentText, onSec: C.onAccent },
  ink: { sec: C.text, secDark: C.text, secSoft: C.card2, secText: C.text, onSec: C.background },
}));

/** Nhãn trình độ: A xanh lá · B đơn sắc đen/trắng · C tím (như LevelBadge của web) */
export const LEVEL_COLORS: Record<string, { bg: string; fg: string; border: string }> = themed(() => ({
  A: { bg: C.okSoft, fg: C.okText, border: alpha(C.ok, 0.25) },
  B: { bg: C.card2, fg: C.text, border: alpha(C.text, 0.2) },
  C: { bg: C.grapeSoft, fg: C.grapeText, border: alpha(C.grape, 0.25) },
}));

export const LEVELS = [
  { level: "A1", name: "Mới bắt đầu" },
  { level: "A2", name: "Sơ cấp" },
  { level: "B1", name: "Trung cấp" },
  { level: "B2", name: "Trung cấp cao" },
  { level: "C1", name: "Nâng cao" },
  { level: "C2", name: "Thành thạo" },
] as const;
