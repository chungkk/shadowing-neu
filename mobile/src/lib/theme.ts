import * as SecureStore from "expo-secure-store";
import * as SystemUI from "expo-system-ui";
import { Appearance } from "react-native";
import { useSyncExternalStore } from "react";

export type Scheme = "light" | "dark";
export type ThemePref = Scheme | "system";

/**
 * Design system "Monochrome Editorial + Emerald Green" — cùng token với web (src/app/(app)/styles/foundation/tokens.css, DESIGN.md).
 * Trắng & Đen tối giản, sắc nét, pha xanh lá Emerald cho thương hiệu và điểm nhấn hành động.
 * Tên khoá cũ (ink, inkLine, card2, bar…) giữ nguyên để mọi màn vẫn chạy.
 */
const LIGHT = {
  background: "#fafafa", // nền toàn trang
  card: "#ffffff", // card, tile, khung bài học
  card2: "#f4f4f5", // bề mặt phụ, hover, header bảng
  raised: "#ffffff", // lớp nổi (popover, dialog)
  bar: "#ffffff", // thanh trên cùng
  border: "#d4d4d8", // viền nút / input
  line: "#e4e4e7", // đường kẻ phân cách, viền card mảnh
  ink: "#09090b", // chữ chính / nút đen
  inkLine: "#09090b",
  text: "#09090b",
  muted: "#52525b",
  link: "#15803d",
  accent: "#16a34a", // xanh lá Emerald thương hiệu
  accentDark: "#15803d",
  accentText: "#15803d",
  accentSoft: "#ecfdf5",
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
  okSoft: "#ecfdf5",
  okText: "#15803d",
  phrase: "#0f766e", // cụm từ cố định AI tìm thấy
  gem: "#059669", // kim cương ngọc lục bảo
  gemFill: "#059669",
  gemDark: "#047857",
  gemSoft: "#ecfdf5",
  red: "#dc2626",
  redDark: "#b91c1c",
  redText: "#b91c1c",
  redSoft: "#fef2f2",
  // Màu nền dịu cho từng bước học trong transcript (như tokens.css)
  candy: "#f4f4f5", // nói
  sun: "#fefce8", // chép chính tả
  leaf: "#dcfce7", // đúng / so sánh
  aqua: "#ecfdf5", // nghe
};

/** Tối: Đen Obsidian & Trắng tinh khiết + Xanh lá Emerald sáng rõ (như [data-theme="dark"] của web) */
const DARK: typeof LIGHT = {
  background: "#09090b",
  card: "#141417",
  card2: "#1c1c21",
  raised: "#18181c",
  bar: "#111113",
  border: "#2e2e35",
  line: "#27272a",
  ink: "#fafafa",
  inkLine: "#fafafa",
  text: "#fafafa",
  muted: "#a1a1aa",
  link: "#4ade80",
  accent: "#22c55e",
  accentDark: "#16a34a",
  accentText: "#4ade80",
  accentSoft: "#092616",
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
  okSoft: "#092616",
  okText: "#4ade80",
  phrase: "#2dd4bf",
  gem: "#34d399",
  gemFill: "#10b981",
  gemDark: "#09261b",
  gemSoft: "#09261b",
  red: "#f87171",
  redDark: "#dc2626",
  redText: "#f87171",
  redSoft: "#2a1215",
  candy: "#1f1f24",
  sun: "#241e0d",
  leaf: "#092616",
  aqua: "#092417",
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

export function setScheme(next: Scheme) {
  setThemePref(next);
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

/** Nền dòng đang học: màu nền dịu đã pha sẵn theo từng giao diện (như --aqua/--leaf/--sun/--candy của web) */
export function stageBg(hex: string) {
  return hex;
}

/** Khung phẳng như .card của web: nền trắng/obsidian + viền mảnh 1px */
export const STICKER = themed(() => ({ borderWidth: 1, borderColor: C.line }));

/** Bóng mềm — chỉ cho thứ thật sự nổi (popover, sheet, toast, nút nổi) */
export const FLOAT = themed(() => ({ boxShadow: isDark() ? "0 6px 20px rgba(0,0,0,0.55)" : "0 4px 16px rgba(9,9,11,0.09)" }));

/** Bo góc chung: khung 16 · ô / nút 12 · nhỏ 8 */
export const R = { sm: 8, md: 12, lg: 16, xl: 20 } as const;

/** Dải màu khung trang (header / thẻ chính) theo khu vực — khớp --band / --band-deep / --band-accent của web */
export type BandZone = "default" | "laixe" | "lid";
export const BAND = themed((): Record<BandZone, { bg: string; deep: string; accent: string }> =>
  isDark()
    ? {
        default: { bg: "#0f3d24", deep: "#0b301c", accent: "#86efac" },
        laixe: { bg: "#0b2e1b", deep: "#082414", accent: "#fcd34d" },
        lid: { bg: "#0b2e1b", deep: "#082414", accent: "#fdba74" },
      }
    : {
        default: { bg: "#166534", deep: "#135a2e", accent: "#86efac" },
        laixe: { bg: "#0f3f27", deep: "#0c3420", accent: "#fcd34d" },
        lid: { bg: "#0f3f27", deep: "#0c3420", accent: "#fdba74" },
      },
);

/** Màu nhận diện khu vực (data-sec của web): toàn app dùng xanh lá Emerald, riêng ink đơn sắc đen/trắng */
export type Sec = "de" | "laixe" | "lid" | "dub" | "ink";
export type SecColors = { sec: string; secDark: string; secSoft: string; secText: string; onSec: string };
export const SEC = themed((): Record<Sec, SecColors> => ({
  de: { sec: C.buttonBg, secDark: C.accentDark, secSoft: C.accentSoft, secText: C.accentText, onSec: C.onAccent },
  laixe: { sec: C.buttonBg, secDark: C.accentDark, secSoft: C.accentSoft, secText: C.accentText, onSec: C.onAccent },
  lid: { sec: C.buttonBg, secDark: C.accentDark, secSoft: C.accentSoft, secText: C.accentText, onSec: C.onAccent },
  dub: { sec: C.buttonBg, secDark: C.accentDark, secSoft: C.accentSoft, secText: C.accentText, onSec: C.onAccent },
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
