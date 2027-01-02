import * as SecureStore from "expo-secure-store";

/** Cách học chọn gần nhất (Chính tả / Shadowing) — nhớ trên máy, áp dụng cho mọi bài mở sau đó. Chưa chọn lần nào → Chính tả */
export type Practice = "dictation" | "shadow";
const KEY = "lesson-practice";

let last: Practice = (() => {
  try {
    return SecureStore.getItem(KEY) === "shadow" ? "shadow" : "dictation";
  } catch {
    return "dictation";
  }
})();

export const lastPractice = () => last;

export function rememberPractice(p: Practice) {
  if (p === last) return;
  last = p;
  SecureStore.setItemAsync(KEY, p).catch(() => {});
}
