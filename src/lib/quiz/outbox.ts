"use client";

import { clientApi } from "../client-api";

/**
 * Hàng đợi gửi lại tiến độ trả lời của web (Leben in Deutschland): gửi lỗi mạng / lỗi máy chủ → lưu trong localStorage,
 * gửi lại khi có mạng, khi mở màn học lần sau hoặc ngay sau lần gửi thành công kế tiếp. Lỗi 4xx (dữ liệu sai) thì bỏ.
 * Mỗi tài khoản một hàng đợi riêng ("quiz-outbox:u<id>"): chỉ gửi khi đúng người đó đang đăng nhập,
 * không để câu trả lời của người trước bị ghi vào tài khoản người sau trên cùng trình duyệt.
 * App di động có hàng đợi riêng (mobile/src/lib/quiz/store.ts).
 */

type Answer = { qid: string; picked: string[] };
type Store = { answers: Record<string, Answer[]> };
const LEGACY_KEY = "quiz-outbox"; // bản cũ không ghi chủ → không biết của ai, bỏ
const MAX = 500;
const keyOf = (userId: number) => `quiz-outbox:u${userId}`;

function read(userId: number): Store {
  try {
    localStorage.removeItem(LEGACY_KEY);
    const s = JSON.parse(localStorage.getItem(keyOf(userId)) ?? "null") as Store | null;
    if (s && typeof s === "object" && s.answers) return s;
  } catch {}
  return { answers: {} };
}
function write(userId: number, s: Store) {
  try {
    if (Object.values(s.answers).some((a) => a.length)) localStorage.setItem(keyOf(userId), JSON.stringify(s));
    else localStorage.removeItem(keyOf(userId));
  } catch {}
}

/** Lỗi tạm thời (mất mạng / 5xx) → nên giữ lại để gửi sau */
const retryable = (e: Error) => /kết nối|máy chủ \(5\d\d\)/i.test(e.message);

const nextBatch = (userId: number, module: string) => (read(userId).answers[module] ?? []).slice(0, 100);

/** Bỏ các câu đã gửi khỏi hàng đợi — đọc lại hàng đợi: trong lúc gửi có thể đã có câu mới xếp thêm, không được ghi đè mất */
function dropAnswers(userId: number, module: string, sent: Answer[]) {
  const s = read(userId);
  const list = s.answers[module] ?? [];
  for (const a of sent) {
    const i = list.findIndex((x) => JSON.stringify(x) === JSON.stringify(a));
    if (i >= 0) list.splice(i, 1);
  }
  s.answers[module] = list;
  write(userId, s);
}

let flushing: Promise<void> | null = null;

/** Gửi các câu trả lời đang chờ của 1 tài khoản (mỗi lần tối đa 100 câu / module) */
export function flushOutbox(userId: number): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    for (const mod of Object.keys(read(userId).answers)) {
      for (let batch = nextBatch(userId, mod); batch.length; batch = nextBatch(userId, mod)) {
        try {
          await clientApi("/quiz", { method: "POST", body: { module: mod, answers: batch } });
        } catch (e) {
          if (retryable(e as Error)) return; // vẫn còn nguyên trong hàng đợi
        }
        dropAnswers(userId, mod, batch);
      }
    }
  })().finally(() => (flushing = null));
  return flushing;
}

/** Ghi 1 câu trả lời: gửi ngay, lỗi tạm thời thì xếp hàng gửi lại */
export function sendAnswer(userId: number, module: string, a: Answer) {
  clientApi("/quiz", { method: "POST", body: { module, answers: [a] }, keepalive: true })
    .then(() => {
      if (read(userId).answers[module]?.length) void flushOutbox(userId);
    })
    .catch((e: Error) => {
      if (!retryable(e)) return;
      const s = read(userId);
      s.answers[module] = [...(s.answers[module] ?? []), a].slice(-MAX);
      write(userId, s);
    });
}

// ---- Bài thi (lái xe, LiD): nộp lúc rớt mạng → giữ cả bài, gửi lại sau. Gửi trùng không sao: server nhận ra bài y hệt và trả id cũ ----

type ExamBody = { answers: unknown[] } & Record<string, unknown>;
const examKey = (userId: number) => `quiz-exam-outbox:u${userId}`;
const MAX_EXAMS = 10;

function readExams(userId: number): ExamBody[] {
  try {
    const l = JSON.parse(localStorage.getItem(examKey(userId)) ?? "[]");
    return Array.isArray(l) ? l : [];
  } catch {
    return [];
  }
}
function writeExams(userId: number, list: ExamBody[]) {
  try {
    if (list.length) localStorage.setItem(examKey(userId), JSON.stringify(list.slice(-MAX_EXAMS)));
    else localStorage.removeItem(examKey(userId));
  } catch {}
}
const same = (a: ExamBody, b: ExamBody) => JSON.stringify(a) === JSON.stringify(b);
const dropExam = (userId: number, b: ExamBody) => writeExams(userId, readExams(userId).filter((x) => !same(x, b)));

/** Lưu 1 bài thi. Lỗi tạm thời → xếp hàng gửi lại; vẫn ném lỗi (queued = true) để màn kết quả báo cho người học */
export async function sendExam<T extends { id: number } = { id: number }>(userId: number, b: ExamBody): Promise<T> {
  try {
    const r = await clientApi<T>("/quiz/exams", { method: "POST", body: b, keepalive: true });
    dropExam(userId, b);
    return r;
  } catch (e) {
    const queued = retryable(e as Error);
    if (queued) {
      const list = readExams(userId);
      if (!list.some((x) => same(x, b))) writeExams(userId, [...list, b]);
    } else dropExam(userId, b);
    throw Object.assign(e as Error, { queued });
  }
}

async function flushExams(userId: number) {
  for (const b of readExams(userId)) {
    try {
      await sendExam(userId, b);
    } catch (e) {
      if ((e as { queued?: boolean }).queued) return;
    }
  }
}

/** Gọi 1 lần khi mở màn học: gửi phần còn chờ + gửi lại khi có mạng */
export function watchOutbox(userId: number): () => void {
  const on = () => {
    void flushOutbox(userId);
    void flushExams(userId);
  };
  on();
  window.addEventListener("online", on);
  return () => window.removeEventListener("online", on);
}
