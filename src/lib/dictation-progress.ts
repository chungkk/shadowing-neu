/**
 * Tiến độ Chính tả: công thức % dùng chung cho server, web và app, và nơi lưu tiến độ của khách chưa đăng nhập (localStorage).
 * File thuần TypeScript (không import React hay server-only).
 */

export type GuestDictResult = { correct: number; total: number };
export type GuestDictDraft = { input: string; revealed: number[] };

/** Tiến độ Chính tả của khách chưa đăng nhập (lưu localStorage) */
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

/** Bài chỉ tính là "đã bắt đầu Chính tả" khi đã chép xong ít nhất 1 câu hoặc có bản nháp / từ đã xem */
export function hasStartedDictation(doneCount: number, draftCount: number): boolean {
  return doneCount > 0 || draftCount > 0;
}

// ---- Đoạn: bài dài chia thành từng đoạn ngắn, xong mỗi đoạn thì luyện nói ----

export const DICT_SECTION_SIZE = 10;

/** Chia các câu chép được (`all`: số thứ tự) thành đoạn khoảng 10 câu; đoạn cuối quá ngắn (< 5 câu) thì gộp vào đoạn trước */
export function dictSections(all: number[], size = DICT_SECTION_SIZE): number[][] {
  const out: number[][] = [];
  for (let k = 0; k < all.length; k += size) out.push(all.slice(k, k + size));
  if (out.length > 1 && out.at(-1)!.length < size / 2) out.at(-2)!.push(...out.pop()!);
  return out;
}

/** Các câu phải bấm xem từ, câu xem nhiều nhất trước (câu chép xong thì từ nào không tính đúng là từ đã xem) */
export function hardSentences(done: Record<number, { correct: number; total: number }>): number[] {
  const miss = (d: { correct: number; total: number }) => (d.total ? (d.total - d.correct) / d.total : 0);
  return Object.entries(done)
    .filter(([, d]) => miss(d) > 0)
    .sort(([a, x], [b, y]) => miss(y) - miss(x) || Number(a) - Number(b))
    .map(([k]) => Number(k));
}

// ---- Bộ lưu trữ localStorage (chỉ chạy trên trình duyệt, an toàn khi gọi từ client) ----

const GUEST_DICT_KEY = "hallovn-guest-dict";
const MAX_GUEST_SESSIONS = 20;

const guestListeners = new Set<() => void>();

function emitGuestChange() {
  guestListeners.forEach((cb) => cb());
}

export function subscribeGuestDict(cb: () => void): () => void {
  guestListeners.add(cb);
  if (typeof window === "undefined") {
    return () => {
      guestListeners.delete(cb);
    };
  }
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key === GUEST_DICT_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    guestListeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function readGuestDictRaw(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(GUEST_DICT_KEY);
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

function readGuestDictMap(): Record<string, GuestDictSession> {
  return parseGuestDictMap(readGuestDictRaw());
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
  emitGuestChange();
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
  emitGuestChange();
}
