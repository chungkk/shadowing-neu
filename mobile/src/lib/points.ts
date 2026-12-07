import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";
import { todayKey } from "@shared/milestones";
import { haptic } from "./haptics";

/**
 * Tổng điểm chính tả & chuỗi ngày học dùng chung cho cả app (như thanh trên cùng của web):
 * màn học cộng / trừ ngay rồi sửa theo số server trả về, các tab đọc cùng một số.
 * Kèm tài khoản của nó — đổi tài khoản không hiện điểm / chuỗi của người trước.
 */
let state: { user: number; total: number } | null = null;
let streakState: { user: number; streak: number; studiedToday: boolean; unstudiedDay: string | null; bump: number } | null = null;
let streakToast: { id: number; streak: number } | null = null;
const EMPTY_STREAK = { streak: null as number | null, studiedToday: false, bump: 0 };
let cachedStreakSnap: { streak: number | null; studiedToday: boolean; bump: number } = EMPTY_STREAK;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const keptKey = (user: number) => `streak-kept-${user}`;
const readKept = (user: number): string | null => {
  try {
    return SecureStore.getItem(keptKey(user));
  } catch {
    return null;
  }
};
const writeKept = (user: number, day: string) => {
  try {
    SecureStore.setItem(keptKey(user), day);
  } catch {}
};

function updateStreakSnap(user: number, streak: number, studiedToday: boolean, unstudiedDay: string | null, bump: number) {
  streakState = { user, streak, studiedToday, unstudiedDay, bump };
  cachedStreakSnap = { streak, studiedToday, bump };
}

/** Số điểm thật từ server */
export function setPointsTotal(user: number, total: number) {
  state = { user, total };
  emit();
}

/** Cộng / trừ tạm vào số đang hiện — chưa có số của tài khoản này thì bỏ qua, chờ số từ server */
export function addPoints(user: number, delta: number) {
  if (state?.user !== user) return;
  state = { user, total: state.total + delta };
  emit();
}

/** Đồng bộ nền chuỗi ngày từ GET /points (không bật thông báo ăn mừng) */
export function syncDayStreak(user: number, streak: number, studiedToday: boolean) {
  const today = todayKey();
  if (studiedToday) writeKept(user, today);
  const prevBump = streakState?.user === user ? streakState.bump : 0;
  updateStreakSnap(user, streak, studiedToday, studiedToday ? null : today, prevBump);
  emit();
}

/** Báo kết quả chuỗi ngày ngay sau hành động học — vừa chuyển chưa học → đã học thì báo "Đã giữ chuỗi N ngày" đúng 1 lần */
export function reportDayStreak(user: number, streak: number, studiedToday: boolean) {
  const today = todayKey();
  const prev = streakState?.user === user ? streakState : null;
  const wasStudied = prev?.studiedToday ?? false;
  const unstudiedDay = prev?.unstudiedDay ?? null;
  let bump = prev?.bump ?? 0;

  if (studiedToday && streak > 0 && (!wasStudied || unstudiedDay === today) && readKept(user) !== today) {
    writeKept(user, today);
    bump += 1;
    streakToast = { id: Date.now(), streak };
    haptic.success();
  }
  updateStreakSnap(user, streak, studiedToday, studiedToday ? null : (unstudiedDay ?? today), bump);
  emit();
}

export function dismissStreakToast(id: number) {
  if (streakToast?.id !== id) return;
  streakToast = null;
  emit();
}

/** Tổng điểm của `user` — null = chưa tải được */
export const usePoints = (user: number | undefined) => useSyncExternalStore(subscribe, () => (user !== undefined && state?.user === user ? state.total : null));

/** Chuỗi ngày của `user` trên thanh trên cùng */
export const useDayStreak = (user: number | undefined) =>
  useSyncExternalStore(subscribe, () => (user !== undefined && streakState?.user === user ? cachedStreakSnap : EMPTY_STREAK));

/** Thông báo ăn mừng "Đã giữ chuỗi N ngày" (hiện 1 lần trong ngày trên mọi màn hình) */
export const useStreakToast = () => useSyncExternalStore(subscribe, () => streakToast);
