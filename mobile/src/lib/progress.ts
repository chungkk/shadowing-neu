import {
  DICTATION_MIN_PERCENT,
  calcDictationPercent,
  computeGuestDictationBlockers,
  hasStartedDictation,
  isIdleDictation,
  minDictationSentences,
  removeDictationBlocker,
  upsertDictationBlocker,
  type DictationBlocker,
  type GuestDictSession,
} from "@shared/lesson-lock";
import { File, Paths } from "expo-file-system";
import { useSyncExternalStore } from "react";
import type { LessonSummary, ProgressSummary } from "./api";

/**
 * Tiến độ vừa học trên máy này — màn học ghi vào mỗi khi đổi câu / làm xong câu chính tả / học lại từ đầu.
 * Tab Bài học ưu tiên bản này hơn danh sách tải từ server: lúc rời màn học, lần lưu cuối có thể chưa tới server
 * khi tab Bài học tải lại → không hiện tiến độ cũ, và tab không cần tải lại /progress mỗi lần mở.
 * So bản nào mới hơn bằng thời điểm server trả về (updatedAt / at), không dùng đồng hồ máy.
 */
type Entry = {
  user: number;
  source: string;
  p: ProgressSummary | null; // null = vừa "Học lại từ đầu" (tiến độ bị xoá)
  seq: number; // lần ghi thứ mấy — lần lưu cũ trả về muộn không đánh dấu nhầm bản mới hơn
  savedAt: number | null; // giờ server lúc lưu xong bản này (null = chưa lưu xong)
};

let entries = new Map<string, Entry>(); // "<user>|<source>" → bản mới nhất
let lastSeq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** Ghi trạng thái mới nhất của 1 bài (chưa lưu lên server) → số thứ tự, đưa lại cho progressSaved khi lưu xong */
export function noteProgress(user: number, source: string, p: ProgressSummary | null): number {
  const seq = ++lastSeq;
  entries = new Map(entries).set(`${user}|${source}`, { user, source, p, seq, savedAt: null });
  emit();
  return seq;
}

/** Server đã lưu (hoặc xoá) xong bản thứ `seq`, lúc `at` theo giờ server */
export function progressSaved(user: number, source: string, seq: number, at: number) {
  const key = `${user}|${source}`;
  const e = entries.get(key);
  if (e?.seq !== seq) return; // đã có bản mới hơn đang chờ lưu
  entries = new Map(entries).set(key, { ...e, savedAt: at });
  emit();
}

export const useLocalProgress = () => useSyncExternalStore(subscribe, () => entries);

/** Danh sách tiến độ của `user`: bản tải từ server, thay bằng bản trên máy nếu bản trên máy mới hơn · mới nhất trước */
export function mergeProgress(server: ProgressSummary[], user: number | undefined, local: Map<string, Entry>): ProgressSummary[] {
  if (user === undefined) return server;
  const mine = new Map([...local.values()].filter((e) => e.user === user).map((e) => [e.source, e]));
  if (!mine.size) return server;
  // Bản trên máy thắng khi chưa lưu xong, hoặc server chưa có bản nào lưu sau nó (danh sách tải trước lúc lưu)
  const localWins = (e: Entry, s?: ProgressSummary) => e.savedAt === null || !s || s.updatedAt < e.savedAt;
  const out: { p: ProgressSummary; at: number; seq: number }[] = [];
  for (const s of server) {
    const e = mine.get(s.source);
    if (!e || !localWins(e, s)) out.push({ p: s, at: s.updatedAt, seq: 0 });
  }
  for (const e of mine.values()) {
    const s = server.find((x) => x.source === e.source);
    if (e.p && localWins(e, s)) out.push({ p: e.p, at: e.savedAt ?? Infinity, seq: e.seq });
  }
  return out.sort((a, b) => b.at - a.at || b.seq - a.seq).map((x) => x.p);
}

// ---- Khoá Chính tả: tối đa 3 bài đồng thời / đạt ≥ 90% 1 bài mới mở bài tiếp (đồng bộ với web) ----

const EMPTY_BLOCKERS: DictationBlocker[] = [];
const userBlockers = new Map<number, DictationBlocker[]>();
const serverProgressCache = new Map<number, ProgressSummary[]>();

function sameBlockers(a: readonly DictationBlocker[], b: readonly DictationBlocker[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.lessonId !== y.lessonId || x.done !== y.done || x.total !== y.total || x.percent !== y.percent || x.need !== y.need) {
      return false;
    }
  }
  return true;
}

/** Cập nhật danh sách bài Chính tả đang dở (< 90%) của người dùng đã đăng nhập */
export function setServerDictationBlockers(userId: number, blockers: DictationBlocker[]): void {
  const prev = userBlockers.get(userId) ?? EMPTY_BLOCKERS;
  const next = blockers.length ? blockers : EMPTY_BLOCKERS;
  if (sameBlockers(prev, next)) return;
  userBlockers.set(userId, next);
  emit();
}

/** Cập nhật tức thì 1 bài Chính tả đang dở lên đầu danh sách mà không xoá các bài đang dở khác */
export function upsertLocalUserDictationBlocker(userId: number, item: DictationBlocker): void {
  const prev = userBlockers.get(userId) ?? EMPTY_BLOCKERS;
  setServerDictationBlockers(userId, upsertDictationBlocker(prev, item));
}

/** Gỡ tức thì 1 bài khỏi danh sách đang dở (khi đã đạt ≥ 90% hoặc hoàn thành) */
export function removeLocalUserDictationBlocker(userId: number, lessonId: number): void {
  const prev = userBlockers.get(userId) ?? EMPTY_BLOCKERS;
  if (!prev.some((b) => b.lessonId === lessonId)) return;
  setServerDictationBlockers(userId, removeDictationBlocker(prev, lessonId));
}

/** Lưu danh sách tiến độ từ server để Player biết ngay trạng thái bài đã học >= 90% mà không nhấp nháy màn khoá */
export function rememberServerProgress(userId: number, list: ProgressSummary[]): void {
  serverProgressCache.set(userId, list);
}

/** Tra nhanh tiến độ Chính tả đã biết (local mới nhất hoặc cache từ danh sách) của 1 bài */
export function getKnownLessonDictProgress(
  userId: number,
  lessonId: number,
  dictTotal: number,
): { known: boolean; dictPercent: number; completed: number } {
  const source = `/lesson/${lessonId}`;
  const local = entries.get(`${userId}|${source}`);
  if (local) {
    if (!local.p) return { known: true, dictPercent: 0, completed: 0 };
    const done = Math.min(dictTotal, local.p.dictCount);
    return {
      known: true,
      dictPercent: calcDictationPercent(done, dictTotal),
      completed: local.p.completed ?? 0,
    };
  }
  const list = serverProgressCache.get(userId);
  if (!list) return { known: false, dictPercent: 0, completed: 0 };
  const found = list.find((x) => x.source === source);
  if (!found) return { known: true, dictPercent: 0, completed: 0 };
  const done = Math.min(dictTotal, found.dictCount);
  return {
    known: true,
    dictPercent: calcDictationPercent(done, dictTotal),
    completed: found.completed ?? 0,
  };
}

/** Tính toàn bộ danh sách bài Chính tả đang dở (< 90%) từ danh sách bài công khai và tiến độ đã gộp (mới nhất trước) */
export function computeBlockersFromProgress(lessons: LessonSummary[], progress: ProgressSummary[]): DictationBlocker[] {
  const byId = new Map(
    lessons
      .filter((l) => l.published && l.dictation && l.ownerId == null)
      .map((l) => [String(l.id), l]),
  );
  const out: DictationBlocker[] = [];
  for (const p of progress) {
    const [, kind, id] = p.source.split("/");
    if (kind !== "lesson") continue;
    const lesson = byId.get(id);
    if (!lesson || (p.completed ?? 0) > 0) continue;
    // Bỏ không chép quá 7 ngày = tạm gác, không chiếm suất (như server getDictationBlockers; dictAt = lần cuối chép, server cũ chưa gửi → updatedAt)
    if (isIdleDictation(p.dictAt ?? p.updatedAt)) continue;
    const total = lesson.dictSentenceCount ?? lesson.sentenceCount ?? p.total;
    if (total <= 0) continue;
    const done = Math.min(total, p.dictCount);
    if (!hasStartedDictation(p.dictWrittenCount ?? p.dictCount, p.dictDraftCount ?? 0)) continue;
    const pct = calcDictationPercent(done, total);
    if (pct < DICTATION_MIN_PERCENT) {
      out.push({
        lessonId: lesson.id,
        slug: lesson.slug ?? String(lesson.id),
        title: lesson.title,
        level: lesson.level,
        videoId: lesson.videoId,
        done,
        total,
        need: minDictationSentences(total),
        percent: pct,
      });
    }
  }
  return out;
}

// ---- Tiến độ Chính tả cho khách chưa đăng nhập (lưu file cục bộ) ----

const GUEST_FILE = new File(Paths.document, "guest-dictation.json");
const MAX_GUEST_SESSIONS = 20;
const EMPTY_GUEST_MAP: Record<string, GuestDictSession> = {};

let guestMapCache: Record<string, GuestDictSession> | null = null;
let guestBlockersCache: DictationBlocker[] = EMPTY_BLOCKERS;

function ensureGuestLoaded(): Record<string, GuestDictSession> {
  if (guestMapCache !== null) return guestMapCache;
  try {
    if (GUEST_FILE.exists) {
      const parsed = JSON.parse(GUEST_FILE.textSync()) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        guestMapCache = parsed as Record<string, GuestDictSession>;
        const computed = computeGuestDictationBlockers(guestMapCache);
        guestBlockersCache = computed.length ? computed : EMPTY_BLOCKERS;
        return guestMapCache;
      }
    }
  } catch {
    // Bỏ qua file hỏng
  }
  guestMapCache = {};
  guestBlockersCache = EMPTY_BLOCKERS;
  return guestMapCache;
}

function writeGuestMap(next: Record<string, GuestDictSession>) {
  const trimmed = Object.fromEntries(
    Object.entries(next)
      .sort(([, a], [, b]) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0))
      .slice(0, MAX_GUEST_SESSIONS),
  );
  guestMapCache = trimmed;
  const computed = computeGuestDictationBlockers(trimmed);
  guestBlockersCache = computed.length ? computed : EMPTY_BLOCKERS;
  try {
    GUEST_FILE.write(JSON.stringify(trimmed));
  } catch {
    // Bỏ qua lỗi ghi file
  }
  emit();
}

export function readMobileGuestDictSession(lessonId: number): GuestDictSession | null {
  return ensureGuestLoaded()[String(lessonId)] ?? null;
}

export function saveMobileGuestDictSession(session: Omit<GuestDictSession, "updatedAt">): void {
  const cur = ensureGuestLoaded();
  writeGuestMap({
    ...cur,
    [String(session.lessonId)]: { ...session, updatedAt: Date.now() },
  });
}

export function resetMobileGuestDictSession(lessonId: number, finished: boolean): void {
  const cur = { ...ensureGuestLoaded() };
  const key = String(lessonId);
  const prev = cur[key];
  const completed = (prev?.completed ?? 0) + (finished ? 1 : 0);
  if (!prev || !completed) {
    delete cur[key];
  } else {
    cur[key] = { ...prev, idx: 0, done: {}, drafts: {}, completed, updatedAt: Date.now() };
  }
  writeGuestMap(cur);
}

/** Xoá dữ liệu Chính tả cục bộ của khách (gọi khi xoá tài khoản theo Guideline 5.1.1(v)) */
export function clearMobileGuestDictation(): void {
  guestMapCache = {};
  guestBlockersCache = EMPTY_BLOCKERS;
  try {
    if (GUEST_FILE.exists) GUEST_FILE.delete();
  } catch {
    // Bỏ qua
  }
  emit();
}

export function useMobileGuestDictMap(enabled: boolean): Record<string, GuestDictSession> {
  return useSyncExternalStore(
    subscribe,
    () => (enabled ? ensureGuestLoaded() : EMPTY_GUEST_MAP),
  );
}

/** Danh sách bài Chính tả đang dở (< 90%) hiện tại (tự cập nhật khi người học gõ câu mới hoặc đạt mốc 90%) */
export function useDictationBlockers(userId: number | null): DictationBlocker[] {
  return useSyncExternalStore(subscribe, () => {
    if (userId !== null) return userBlockers.get(userId) ?? EMPTY_BLOCKERS;
    ensureGuestLoaded();
    return guestBlockersCache;
  });
}
