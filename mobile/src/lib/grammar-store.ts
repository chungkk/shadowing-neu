import { useSyncExternalStore } from "react";
import { File, Paths } from "expo-file-system";
import type { GrammarAnswer } from "@shared/grammar-grade";
import { ApiError, api } from "./api";
import { reportDayStreak, setPointsTotal } from "./points";

/**
 * Tiến độ Ngữ pháp, cùng API với web (/api/v1/grammar).
 * - Khách: chỉ nằm trên máy; đăng nhập thì gộp vào tài khoản 1 lần.
 * - Đã đăng nhập: ghi xuống máy + hàng chờ trước rồi mới gửi, nên làm bài lúc mất mạng vẫn giữ được (server tự chấm, cộng Exp khi nhận).
 */
type Best = Record<string, { correct: number; total: number }>;
type Progress = { done: string[]; best: Best };
type QuizItem = { slug: string; answers: GrammarAnswer[]; tz: number; correct: number; passed: boolean };
type OutItem = QuizItem | { slug: string; done: boolean } | { merge: string[] };
type Data = Progress & { owner: number | null; outbox: OutItem[] };
type QuizReply = Progress & { gain: number; points: number; dayStreak: number; studiedToday: boolean };

const EMPTY: Data = { owner: null, done: [], best: {}, outbox: [] };
const FILE = new File(Paths.document, "grammar-progress.json");
const PULL_EVERY_MS = 30_000;

function load(): Data {
  try {
    if (FILE.exists) return { ...EMPTY, ...(JSON.parse(FILE.textSync()) as Partial<Data>) };
  } catch {
    // File hỏng → bắt đầu lại
  }
  return EMPTY;
}

let data = load();
let pulledAt = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

function commit(patch: Partial<Data>) {
  data = { ...data, ...patch };
  listeners.forEach((l) => l());
  try {
    FILE.writeSync(JSON.stringify(data));
  } catch {
    // Hết dung lượng… → vẫn còn trong bộ nhớ
  }
}

const withSlug = (list: string[], slug: string, on: boolean) => (on ? [...new Set([...list, slug])] : list.filter((s) => s !== slug));

/** Áp một thao tác lên tiến độ (hiện ngay, không chờ server) */
function apply(p: Progress, item: OutItem): Progress {
  if ("merge" in item) return { ...p, done: [...new Set([...p.done, ...item.merge])] };
  if ("done" in item) return { ...p, done: withSlug(p.done, item.slug, item.done) };
  const old = p.best[item.slug];
  const total = item.answers.length;
  const better = !old || item.correct * old.total >= old.correct * total;
  return {
    done: item.passed ? withSlug(p.done, item.slug, true) : p.done,
    best: better ? { ...p.best, [item.slug]: { correct: item.correct, total } } : p.best,
  };
}

/** Số của server + các thao tác còn chờ gửi */
const fromServer = (r: Progress, outbox: OutItem[]) => outbox.reduce(apply, { done: r.done, best: r.best });

function push(item: OutItem) {
  commit({ ...apply(data, item), outbox: [...data.outbox, item] });
}

/** Vừa đăng nhập: gộp phần học lúc chưa có tài khoản; máy đang giữ tiến độ của người khác thì bỏ */
function adopt(user: number) {
  if (data.owner === user) return;
  pulledAt = 0;
  const guestDone = data.owner === null ? data.done : [];
  commit({ ...EMPTY, owner: user });
  if (guestDone.length) push({ merge: guestDone });
}

/** Đăng xuất / xoá tài khoản */
export function clearGrammar() {
  pulledAt = 0;
  commit(EMPTY);
}

const transient = (e: unknown) => !(e instanceof ApiError) || e.status === 0 || e.status >= 500 || [401, 408, 429].includes(e.status);
const gains = new WeakMap<OutItem, number>();

async function flush(user: number) {
  while (data.owner === user && data.outbox.length) {
    const item = data.outbox[0];
    const rest = () => data.outbox.filter((x) => x !== item);
    try {
      if ("answers" in item) {
        const r = await api<QuizReply>("/grammar", { method: "POST", body: { slug: item.slug, answers: item.answers, tz: item.tz } });
        if (data.owner !== user) return;
        gains.set(item, r.gain);
        setPointsTotal(user, r.points);
        reportDayStreak(user, r.dayStreak, r.studiedToday);
        commit({ ...fromServer(r, rest()), outbox: rest() });
      } else {
        const r = await api<Progress>("/grammar", { method: "POST", body: item });
        if (data.owner !== user) return;
        commit({ ...fromServer(r, rest()), outbox: rest() });
      }
      pulledAt = Date.now();
    } catch (e) {
      if (transient(e)) throw e;
      if (data.owner !== user) return;
      // Server đã đổi số câu của bài so với bản app này (409) → không chấm lại được, vẫn giữ kết quả "đã xong"
      const keepDone: OutItem[] = "answers" in item && item.passed && e instanceof ApiError && e.status === 409 ? [{ slug: item.slug, done: true }] : [];
      commit({ outbox: [...keepDone, ...rest()] });
    }
  }
}

let chain: Promise<unknown> = Promise.resolve();

/** Gửi phần còn chờ rồi lấy tiến độ mới nhất. Lỗi mạng thì thôi, lần sau gửi lại. */
export function syncGrammar(user: number | null): Promise<void> {
  if (user === null) return Promise.resolve();
  adopt(user);
  const next = chain.then(async () => {
    try {
      await flush(user);
      if (data.owner !== user || Date.now() - pulledAt < PULL_EVERY_MS) return;
      const r = await api<Progress & { signedIn: boolean }>("/grammar");
      if (!r.signedIn || data.owner !== user) return;
      pulledAt = Date.now();
      commit(fromServer(r, data.outbox));
    } catch {
      // Mất mạng → giữ nguyên hàng chờ
    }
  });
  chain = next;
  return next;
}

export function setGrammarDone(user: number | null, slug: string, done: boolean) {
  if (user === null) return commit(apply(data, { slug, done }));
  adopt(user);
  push({ slug, done });
  void syncGrammar(user);
}

/** guest = chỉ lưu trên máy · saved = đã vào tài khoản · queued = chờ có mạng */
export type GrammarSave = { state: "guest" | "queued" } | { state: "saved"; gain: number };

export async function submitGrammarQuiz(user: number | null, slug: string, answers: GrammarAnswer[], correct: number, passed: boolean): Promise<GrammarSave> {
  const item: QuizItem = { slug, answers, tz: new Date().getTimezoneOffset(), correct, passed };
  if (user === null) {
    commit(apply(data, item));
    return { state: "guest" };
  }
  adopt(user);
  push(item);
  await syncGrammar(user);
  if (data.outbox.includes(item)) return { state: "queued" };
  return { state: "saved", gain: gains.get(item) ?? 0 };
}

export const useGrammarData = () => useSyncExternalStore(subscribe, () => data);
