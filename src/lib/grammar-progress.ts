"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { clientApi } from "./client-api";
import type { GrammarAnswer } from "./grammar-grade";
import { emitPoints } from "./points";

/**
 * Tiến độ ngữ pháp trên trình duyệt.
 * - Khách: danh sách bài đã xong nằm trong localStorage.
 * - Đã đăng nhập: server là nguồn chính (/api/v1/grammar). Bài từng học lúc chưa đăng nhập được gộp vào tài khoản 1 lần rồi xoá khỏi máy.
 */
const STORAGE_KEY = "hallovn_grammar_done";

type Best = Record<string, { correct: number; total: number }>;
/** signedIn: null = chưa biết (đang hỏi server, hoặc mất mạng) → tạm dùng danh sách trên máy */
type State = { signedIn: boolean | null; done: string[]; best: Best };
type Progress = { done: string[]; best: Best };

const SERVER_STATE: State = { signedIn: null, done: [], best: {} };
const listeners = new Set<() => void>();
let state: State | null = null;

function readLocal(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return []; // chế độ riêng tư / JSON hỏng
  }
}

function writeLocal(slugs: string[]) {
  try {
    if (slugs.length) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs));
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // localStorage bị chặn → chỉ giữ trong phiên này
  }
}

const getState = (): State => (state ??= { signedIn: null, done: readLocal(), best: {} });
const getServerState = () => SERVER_STATE;

function setState(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Khách mở 2 tab: tab kia vừa học xong bài
  const onStorage = (e: StorageEvent) => {
    if ((!e.key || e.key === STORAGE_KEY) && !getState().signedIn) setState({ ...getState(), done: readLocal() });
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

let loading: Promise<void> | null = null;

/** Hỏi server tiến độ mới nhất (gọi mỗi lần mở trang ngữ pháp → đăng nhập / đăng xuất / học trên máy khác đều cập nhật) */
function load(): Promise<void> {
  return (loading ??= (async () => {
    try {
      const r = await clientApi<{ signedIn: boolean } & Progress>("/grammar");
      if (!r.signedIn) return setState({ signedIn: false, done: readLocal(), best: {} });
      const local = readLocal();
      const merged = local.length ? await clientApi<Progress>("/grammar", { method: "POST", body: { merge: local } }) : r;
      if (local.length) writeLocal([]);
      setState({ signedIn: true, done: merged.done, best: merged.best });
    } catch {
      // Mất mạng: giữ danh sách đang có, lần mở sau hỏi lại
    } finally {
      loading = null;
    }
  })());
}

const withSlug = (list: string[], slug: string, done: boolean) => (done ? [...new Set([...list, slug])] : list.filter((s) => s !== slug));

async function setDone(slug: string, done: boolean) {
  const before = getState();
  const next = withSlug(before.done, slug, done);
  setState({ ...before, done: next });
  if (!before.signedIn) return writeLocal(next);
  try {
    const r = await clientApi<Progress>("/grammar", { method: "POST", body: { slug, done } });
    setState({ signedIn: true, done: r.done, best: r.best });
  } catch {
    setState({ ...getState(), done: withSlug(getState().done, slug, !done) }); // chưa lưu được → trả nút về như cũ
  }
}

/** saved: đã lưu vào tài khoản · gain: Exp vừa được cộng */
export type GrammarSubmitResult = { saved: boolean; gain: number };

/** Nộp bài tập đã làm xong. `passed` là kết quả chấm ngay trên máy (dùng cho khách). Ném lỗi khi chưa lưu được vào tài khoản. */
async function submitQuiz(slug: string, answers: GrammarAnswer[], passed: boolean): Promise<GrammarSubmitResult> {
  if (getState().signedIn === null) await load();
  const { signedIn } = getState();
  if (signedIn === null) throw new Error("Không kết nối được máy chủ");
  if (!signedIn) {
    if (passed) await setDone(slug, true);
    return { saved: false, gain: 0 };
  }
  const r = await clientApi<Progress & { gain: number; points: number; dayStreak: number; studiedToday: boolean }>("/grammar", {
    method: "POST",
    body: { slug, answers, tz: new Date().getTimezoneOffset() },
  });
  setState({ signedIn: true, done: r.done, best: r.best });
  if (r.gain) emitPoints({ delta: r.gain, earned: true });
  emitPoints({ total: r.points, dayStreak: r.dayStreak, studiedToday: r.studiedToday });
  return { saved: true, gain: r.gain };
}

export function useGrammarDone() {
  const { signedIn, done: doneSlugs, best } = useSyncExternalStore(subscribe, getState, getServerState);

  useEffect(() => {
    void load();
  }, []);

  const isDone = useCallback((slug: string) => doneSlugs.includes(slug), [doneSlugs]);
  const toggleDone = useCallback((slug: string) => void setDone(slug, !getState().done.includes(slug)), []);

  return { signedIn, doneSlugs, best, isDone, toggleDone, submitQuiz };
}
