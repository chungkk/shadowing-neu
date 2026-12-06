"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  computeGuestDictationBlockers,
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
const EMPTY_BLOCKERS: DictationBlocker[] = [];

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
 * Danh sách bài Chính tả đang học dở (< 90%) hiện tại (tối đa 3 bài đồng thời):
 * - Đã đăng nhập: kết hợp `serverBlockers` (SSR) với đồng bộ tức thì trên client (`hallovn-dict-lock:v2:u:<id>`), bản mới hơn thắng.
 * - Khách: tính trực tiếp từ `hallovn-guest-dict` trong localStorage (SSR trả mảng rỗng cố định).
 */
export function useActiveDictationBlockers({
  userId,
  serverBlockers,
  serverAt,
}: {
  userId: number | null;
  serverBlockers: DictationBlocker[];
  serverAt: number;
}): DictationBlocker[] {
  const key = userId !== null ? userDictSyncKey(userId) : GUEST_DICT_KEY;
  const raw = useSyncExternalStore(
    subscribeDictationLock,
    () => readStorageRaw(key),
    () => null,
  );

  return useMemo(() => {
    if (userId !== null) {
      const synced = parseUserDictSync(raw);
      if (synced && synced.updatedAt > serverAt) return synced.blockers;
      return serverBlockers;
    }
    if (!raw) return EMPTY_BLOCKERS;
    return computeGuestDictationBlockers(parseGuestDictMap(raw));
  }, [userId, raw, serverBlockers, serverAt]);
}
