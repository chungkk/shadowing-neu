"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  computeGuestDictationBlocker,
  GUEST_DICT_KEY,
  parseGuestDictMap,
  parseUserDictSync,
  readStorageRaw,
  subscribeDictationLock,
  userDictSyncKey,
  type DictationBlocker,
  type GuestDictSession,
} from "@/lib/lesson-lock";

const EMPTY_GUEST_MAP: Record<string, GuestDictSession> = {};

/**
 * Đọc tiến độ Chính tả của khách từ localStorage (an toàn SSR: server luôn trả {}).
 * Chỉ bật khi `enabled` = true (khách chưa đăng nhập).
 */
export function useGuestDictMap(enabled: boolean): Record<string, GuestDictSession> {
  const raw = useSyncExternalStore(
    subscribeDictationLock,
    () => (enabled ? readStorageRaw(GUEST_DICT_KEY) : null),
    () => null,
  );
  return useMemo(() => (enabled && raw ? parseGuestDictMap(raw) : EMPTY_GUEST_MAP), [enabled, raw]);
}

/**
 * Bài Chính tả đang học dở (< 60%) hiện tại:
 * - Đã đăng nhập: kết hợp `serverBlocker` (SSR) với đồng bộ tức thì trên client (`hallovn-dict-lock:u:<id>`), bản mới hơn thắng.
 * - Khách: tính trực tiếp từ `hallovn-guest-dict` trong localStorage (SSR trả null).
 */
export function useActiveDictationBlocker({
  userId,
  serverBlocker,
  serverAt,
}: {
  userId: number | null;
  serverBlocker: DictationBlocker | null;
  serverAt: number;
}): DictationBlocker | null {
  const key = userId !== null ? userDictSyncKey(userId) : GUEST_DICT_KEY;
  const raw = useSyncExternalStore(
    subscribeDictationLock,
    () => readStorageRaw(key),
    () => null,
  );

  return useMemo(() => {
    if (userId !== null) {
      const synced = parseUserDictSync(raw);
      if (synced && synced.updatedAt > serverAt) return synced.blocker;
      return serverBlocker;
    }
    if (!raw) return null;
    return computeGuestDictationBlocker(parseGuestDictMap(raw));
  }, [userId, raw, serverBlocker, serverAt]);
}
