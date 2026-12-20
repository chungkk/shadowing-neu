import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

/**
 * Ẩn khung video YouTube (chỉ nghe) — một cài đặt chung cho cả app (màn học mọi chế độ, Tra câu).
 * Mặc định ẩn: khung video nạp chậm. Podcast chỉ có ảnh bìa nên không dùng cài đặt này.
 */
const KEY = "yt-hide-video";

let hidden = (() => {
  try {
    const v = SecureStore.getItem(KEY);
    return v === null ? true : v === "1";
  } catch {
    return true;
  }
})();
const subs = new Set<() => void>();

export function setYtHidden(v: boolean) {
  if (v === hidden) return;
  hidden = v;
  SecureStore.setItemAsync(KEY, v ? "1" : "0").catch(() => {});
  subs.forEach((f) => f());
}

export function useYtHidden(): [boolean, (v: boolean | ((prev: boolean) => boolean)) => void] {
  const v = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => hidden,
  );
  return [v, (n) => setYtHidden(typeof n === "function" ? n(hidden) : n)];
}
