import * as SecureStore from "expo-secure-store";
import { useEffect, useSyncExternalStore } from "react";

/** Tắt nhắc học hằng ngày theo từng khu vực (lưu trên máy, theo tài khoản) — chỉnh ở Cài đặt › Nhắc học */
export type ReminderSection = "de" | "laixe" | "lid";
export type ReminderMutes = Partial<Record<ReminderSection, boolean>>;

const LEGACY_MUTES_KEY = "reminder-mutes";

let activeUid: number | null = null;
const mutesByKey = new Map<string, ReminderMutes>();
const loadedMuteKeys = new Set<string>();
const EMPTY_MUTES: ReminderMutes = {};
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const muteKeyFor = (uid?: number | null) => {
  const id = uid === undefined ? activeUid : uid;
  return id != null ? `reminder-mutes-${id}` : LEGACY_MUTES_KEY;
};

export function setReminderUser(uid: number | null) {
  if (activeUid === uid) return;
  activeUid = uid;
  emit();
}

export function getReminderMutes(uid?: number | null): ReminderMutes {
  return mutesByKey.get(muteKeyFor(uid)) ?? EMPTY_MUTES;
}

export async function loadReminderMutes(uid?: number | null): Promise<ReminderMutes> {
  const key = muteKeyFor(uid);
  if (loadedMuteKeys.has(key)) return mutesByKey.get(key) ?? EMPTY_MUTES;
  let parsed: ReminderMutes = {};
  try {
    let raw = await SecureStore.getItemAsync(key);
    if (!raw && key !== LEGACY_MUTES_KEY) raw = await SecureStore.getItemAsync(LEGACY_MUTES_KEY);
    if (raw) parsed = JSON.parse(raw) as ReminderMutes;
  } catch {
    parsed = {};
  }
  mutesByKey.set(key, parsed);
  loadedMuteKeys.add(key);
  emit();
  return parsed;
}

export async function toggleReminderMute(section: ReminderSection, uid?: number | null): Promise<ReminderMutes> {
  const cur = await loadReminderMutes(uid);
  const key = muteKeyFor(uid);
  const next: ReminderMutes = { ...cur, [section]: !cur[section] };
  mutesByKey.set(key, next);
  loadedMuteKeys.add(key);
  emit();
  SecureStore.setItemAsync(key, JSON.stringify(next)).catch(() => {});
  return next;
}

/** Xoá tuỳ chọn nhắc học của tài khoản khỏi máy (khi xoá tài khoản) — kể cả khoá "đã xem" của chuông nhắc học cũ */
export async function clearUserReminderPrefs(uid: number | null) {
  const muteKey = muteKeyFor(uid);
  mutesByKey.delete(muteKey);
  loadedMuteKeys.delete(muteKey);
  activeUid = null;
  emit();
  await Promise.all([
    SecureStore.deleteItemAsync(muteKey).catch(() => {}),
    SecureStore.deleteItemAsync(LEGACY_MUTES_KEY).catch(() => {}),
    ...(uid != null ? [SecureStore.deleteItemAsync(`reminders-seen-${uid}`).catch(() => {})] : []),
  ]);
}

export function useReminderMutes(uid?: number | null): ReminderMutes {
  const snap = useSyncExternalStore(subscribe, () => getReminderMutes(uid));
  useEffect(() => {
    if (uid !== undefined) setReminderUser(uid);
    void loadReminderMutes(uid);
  }, [uid]);
  return snap;
}
