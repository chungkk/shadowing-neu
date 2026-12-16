/**
 * Mọi bài học Shadowing đã đăng đều mở tự do; Exp chỉ dùng làm điểm tích luỹ trên bảng xếp hạng.
 * Riêng phần Chính tả (Dictation) trên /tieng-duc: mỗi người học đồng thời tối đa 3 bài cùng lúc;
 * khi đã mở đủ 3 bài đang dở, phải hoàn thành ≥ 90% số câu có chữ ở ít nhất 1 trong 3 bài đó
 * mới mở khoá Chính tả cho bài tiếp theo, tránh học dàn trải lan man.
 *
 * File thuần TypeScript (không import React hay server-only) để dùng chung cho Server, Client và unit test.
 */

export const FREE_PICKS = 0;

/**
 * Công tắc tổng cho 2 giới hạn Chính tả: tối đa 3 bài dở cùng lúc / ≥ 90% mới mở bài mới,
 * và "chép Chính tả xong mới vào Shadowing". false = học thoải mái (2026-12-16), web + server + app dùng chung.
 */
export const DICTATION_LIMITS = false;

/** Tình trạng khoá bài cũ — giữ để tương thích ngược với API và ứng dụng di động */
export type LockInfo = { enabled: boolean; loggedIn: boolean; picksLeft: number; price: number; points: number };

/** Số bài Chính tả tối đa được học dở đồng thời */
export const DICTATION_MAX_CONCURRENT = 3;

/**
 * Bài Chính tả dở mà không đụng tới quá chừng này ngày = tạm gác, không chiếm suất (vẫn giữ tiến độ; học tiếp thì tính lại).
 * Tránh bài dở tồn từ trước khi có giới hạn (vd. 19 bài) khoá Chính tả bài mới tới khi chép xong cả chục bài.
 */
export const DICTATION_IDLE_DAYS = 7;
const DICTATION_IDLE_MS = DICTATION_IDLE_DAYS * 24 * 60 * 60 * 1000;
export const isIdleDictation = (updatedAt: number | undefined, now = Date.now()) => !!updatedAt && now - updatedAt > DICTATION_IDLE_MS;

/** Ngưỡng tối thiểu (%) phần Chính tả cần đạt ở 1 trong 3 bài đang dở trước khi mở Chính tả bài mới */
export const DICTATION_MIN_PERCENT = 90;

/** Bài Chính tả đang học dở dưới 90% (chiếm 1 trong 3 suất học đồng thời) */
export type DictationBlocker = {
  lessonId: number;
  slug: string;
  title: string;
  level: string;
  videoId: string;
  done: number;
  total: number;
  need: number;
  percent: number;
};

export type GuestDictResult = { correct: number; total: number };
export type GuestDictDraft = { input: string; revealed: number[] };

/** Tiến độ Chính tả của khách chưa đăng nhập (lưu localStorage để giữ tiến độ & áp dụng quy tắc 3 bài / ≥ 90%) */
export type GuestDictSession = {
  lessonId: number;
  slug: string;
  title: string;
  level: string;
  videoId: string;
  total: number;
  idx: number;
  dictLevel: string;
  done: Record<number, GuestDictResult>;
  drafts: Record<number, GuestDictDraft>;
  completed: number;
  updatedAt: number;
};

export type UserDictSync = {
  blockers: DictationBlocker[];
  updatedAt: number;
};

/**
 * % hoàn thành Chính tả (làm tròn xuống, khớp công thức progress.ts):
 * - 0 câu xong hoặc total <= 0 → 0%
 * - done >= total → 100%
 * - ngược lại → tối thiểu 1%, tối đa 99%
 */
export function calcDictationPercent(done: number, total: number): number {
  if (total <= 0 || done <= 0) return 0;
  if (done >= total) return 100;
  return Math.max(1, Math.floor((done * 100) / total));
}

/**
 * Số câu tối thiểu cần chép xong để đạt ngưỡng mở bài mới (90%).
 * Với mọi total >= 1: calcDictationPercent(done, total) >= 90 ⇔ done >= minDictationSentences(total).
 */
export function minDictationSentences(total: number): number {
  if (total <= 0) return 0;
  return Math.ceil((total * DICTATION_MIN_PERCENT) / 100);
}

/** Bài chỉ tính là "đã bắt đầu Chính tả" khi đã chép xong ít nhất 1 câu hoặc có bản nháp / từ đã xem */
export function hasStartedDictation(doneCount: number, draftCount: number): boolean {
  return doneCount > 0 || draftCount > 0;
}

/** Đã chạm trần số bài Chính tả học đồng thời (≥ 3 bài đang dở) chưa */
export function isDictationPoolFull(blockers: readonly DictationBlocker[]): boolean {
  return DICTATION_LIMITS && blockers.length >= DICTATION_MAX_CONCURRENT;
}

/** Số bài đang dở cần đạt ≥ 90% để giải phóng ít nhất 1 suất mở bài mới (0 nếu chưa đầy; thông thường = 1 khi đủ 3 bài) */
export function lessonsNeededToUnlock(blockers: readonly DictationBlocker[]): number {
  return DICTATION_LIMITS && blockers.length >= DICTATION_MAX_CONCURRENT ? blockers.length - DICTATION_MAX_CONCURRENT + 1 : 0;
}

/** Số câu còn thiếu của 1 bài đang dở để cán mốc 90% */
export function remainingToUnlock(b: Pick<DictationBlocker, "done" | "need">): number {
  return Math.max(1, b.need - b.done);
}

/** Chọn bài đang dở nhanh cán mốc 90% nhất (ít câu còn thiếu nhất → % cao nhất → giữ thứ tự mới học gần nhất) */
export function pickClosestBlocker(blockers: readonly DictationBlocker[]): DictationBlocker | null {
  if (!blockers.length) return null;
  let best = blockers[0]!;
  for (let i = 1; i < blockers.length; i++) {
    const cur = blockers[i]!;
    const remDiff = remainingToUnlock(cur) - remainingToUnlock(best);
    if (remDiff < 0 || (remDiff === 0 && cur.percent > best.percent)) {
      best = cur;
    }
  }
  return best;
}

/** Thêm hoặc cập nhật 1 bài đang dở lên đầu danh sách (mới nhất trước) mà không xoá các bài đang dở khác */
export function upsertDictationBlocker(
  blockers: readonly DictationBlocker[],
  item: DictationBlocker,
): DictationBlocker[] {
  return [item, ...blockers.filter((b) => b.lessonId !== item.lessonId)];
}

/** Gỡ 1 bài khỏi danh sách đang dở (khi đã đạt ≥ 90% hoặc hoàn thành) */
export function removeDictationBlocker(
  blockers: readonly DictationBlocker[],
  lessonId: number,
): DictationBlocker[] {
  return blockers.filter((b) => b.lessonId !== lessonId);
}

/** Kiểm tra bài có được mở khung Chính tả không */
export function isDictationUnlocked(opts: {
  lessonId: number;
  dictPercent: number;
  completed: number;
  blockers: readonly DictationBlocker[];
}): boolean {
  if (!DICTATION_LIMITS) return true;
  if (opts.completed > 0) return true;
  if (opts.dictPercent >= DICTATION_MIN_PERCENT) return true;
  if (opts.blockers.some((b) => b.lessonId === opts.lessonId)) return true;
  return opts.blockers.length < DICTATION_MAX_CONCURRENT;
}

/** Danh sách các bài Chính tả đang học dở (< 90%) của khách chưa đăng nhập, mới nhất trước */
export function computeGuestDictationBlockers(map: Record<string, GuestDictSession>): DictationBlocker[] {
  if (!DICTATION_LIMITS) return [];
  const entries = Object.values(map).sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  const out: DictationBlocker[] = [];
  for (const s of entries) {
    if (!s || s.completed > 0 || s.total <= 0 || isIdleDictation(s.updatedAt)) continue;
    const doneCount = Math.min(s.total, Object.keys(s.done ?? {}).length);
    const draftCount = Object.keys(s.drafts ?? {}).length;
    if (!hasStartedDictation(doneCount, draftCount)) continue;
    const pct = calcDictationPercent(doneCount, s.total);
    if (pct < DICTATION_MIN_PERCENT) {
      out.push({
        lessonId: s.lessonId,
        slug: s.slug,
        title: s.title,
        level: s.level,
        videoId: s.videoId,
        done: doneCount,
        total: s.total,
        need: minDictationSentences(s.total),
        percent: pct,
      });
    }
  }
  return out;
}

// ---- Bộ lưu trữ localStorage (chỉ chạy trên trình duyệt, an toàn khi gọi từ client) ----

export const GUEST_DICT_KEY = "hallovn-guest-dict";
export const userDictSyncKey = (userId: number) => `hallovn-dict-lock:v2:u:${userId}`;
const MAX_GUEST_SESSIONS = 20;

const lockListeners = new Set<() => void>();

function emitLockChange() {
  lockListeners.forEach((cb) => cb());
}

export function subscribeDictationLock(cb: () => void): () => void {
  lockListeners.add(cb);
  if (typeof window === "undefined") {
    return () => {
      lockListeners.delete(cb);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === GUEST_DICT_KEY || e.key.startsWith("hallovn-dict-lock:")) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    lockListeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function readStorageRaw(key: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function parseGuestDictMap(raw: string | null): Record<string, GuestDictSession> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, GuestDictSession>;
    }
  } catch {
    // Bỏ qua JSON hỏng
  }
  return {};
}

export function readGuestDictMap(): Record<string, GuestDictSession> {
  return parseGuestDictMap(readStorageRaw(GUEST_DICT_KEY));
}

export function readGuestDictSession(lessonId: number): GuestDictSession | null {
  const map = readGuestDictMap();
  return map[String(lessonId)] ?? null;
}

export function saveGuestDictSession(session: Omit<GuestDictSession, "updatedAt">): void {
  if (typeof window === "undefined") return;
  const map = readGuestDictMap();
  map[String(session.lessonId)] = { ...session, updatedAt: Date.now() };
  const entries = Object.entries(map).sort(([, a], [, b]) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  const trimmed = Object.fromEntries(entries.slice(0, MAX_GUEST_SESSIONS));
  try {
    window.localStorage.setItem(GUEST_DICT_KEY, JSON.stringify(trimmed));
  } catch {
    // Bỏ qua nếu bộ nhớ bị chặn / đầy
  }
  emitLockChange();
}

export function resetGuestDictSession(lessonId: number, finished: boolean): void {
  if (typeof window === "undefined") return;
  const map = readGuestDictMap();
  const key = String(lessonId);
  const prev = map[key];
  const completed = (prev?.completed ?? 0) + (finished ? 1 : 0);
  if (!prev || !completed) {
    delete map[key];
  } else {
    map[key] = {
      ...prev,
      idx: 0,
      done: {},
      drafts: {},
      completed,
      updatedAt: Date.now(),
    };
  }
  try {
    window.localStorage.setItem(GUEST_DICT_KEY, JSON.stringify(map));
  } catch {
    // Bỏ qua
  }
  emitLockChange();
}

export function parseUserDictSync(raw: string | null): UserDictSync | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as UserDictSync;
    if (parsed && typeof parsed === "object" && typeof parsed.updatedAt === "number" && Array.isArray(parsed.blockers)) {
      return { blockers: parsed.blockers, updatedAt: parsed.updatedAt };
    }
  } catch {
    // Bỏ qua JSON hỏng
  }
  return null;
}

export function writeUserDictationBlockers(userId: number, blockers: DictationBlocker[]): void {
  if (typeof window === "undefined") return;
  const payload: UserDictSync = { blockers, updatedAt: Date.now() };
  try {
    window.localStorage.setItem(userDictSyncKey(userId), JSON.stringify(payload));
  } catch {
    // Bỏ qua
  }
  emitLockChange();
}
