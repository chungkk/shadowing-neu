import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

/**
 * Gợi ý chỉ cần tới khi người học đã làm theo một lần (vd. "Chạm vào từ để tra nghĩa"):
 * `useOnceHint(key)` → [còn hiện?, đánh dấu đã dùng]. Lưu trong SecureStore, chung cả app.
 */
const done = new Map<string, boolean>();
const subs = new Set<() => void>();

const storeKey = (key: string) => `hint-done-${key}`;

function isDone(key: string) {
  let v = done.get(key);
  if (v === undefined) {
    try {
      v = SecureStore.getItem(storeKey(key)) === "1";
    } catch {
      v = false;
    }
    done.set(key, v);
  }
  return v;
}

export function markHintDone(key: string) {
  if (isDone(key)) return;
  done.set(key, true);
  SecureStore.setItemAsync(storeKey(key), "1").catch(() => {});
  subs.forEach((f) => f());
}

export function useOnceHint(key: string): [boolean, () => void] {
  const used = useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => isDone(key),
  );
  return [!used, () => markHintDone(key)];
}
