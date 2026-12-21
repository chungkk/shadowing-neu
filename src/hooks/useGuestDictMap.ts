"use client";

import { useMemo, useSyncExternalStore } from "react";
import { parseGuestDictMap, readGuestDictRaw, subscribeGuestDict, type GuestDictSession } from "@/lib/dictation-progress";

const EMPTY_GUEST_MAP: Record<string, GuestDictSession> = {};

/**
 * Đọc tiến độ Chính tả của khách từ localStorage (an toàn SSR: server luôn trả {}).
 * Chỉ bật khi `enabled` = true (khách chưa đăng nhập).
 */
export function useGuestDictMap(enabled: boolean): Record<string, GuestDictSession> {
  const raw = useSyncExternalStore(
    subscribeGuestDict,
    () => (enabled ? readGuestDictRaw() : null),
    () => null,
  );
  return useMemo(() => (enabled && raw ? parseGuestDictMap(raw) : EMPTY_GUEST_MAP), [enabled, raw]);
}
