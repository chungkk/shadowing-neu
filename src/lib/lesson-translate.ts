import "server-only";
import { lessonBackgroundProviders } from "./ai-providers";
import { lessonsToTranslate } from "./db";
import { isAdding } from "./lesson-adding";
import { mergeIntoSentences, type Segment } from "./subtitles";
import { reviewLessonLines, translateLessonLines, translationState } from "./translate";

/**
 * Bài mới: dịch sẵn cả bài theo đúng thứ tự (đủ ngữ cảnh), rồi cho AI soát lại một lượt — người học mở ra là có bản đã soát.
 * Chạy nền 2 phút một lần; chỉ dùng Gemini để không tốn lượt Groq của tra từ. Phụ đề đổi sau khi canh giờ → chỉ làm phần câu mới.
 * Bài cũ: ai học thì cũng vào hàng chờ này (sau bài mới) — bản dịch tức thì lúc mở bài chỉ là bản nháp cho tới khi được soát.
 */
const DAYS = 2;
const STEP = 22; // + CONTEXT câu trước = 25 câu mỗi lần gọi
const CONTEXT = 3;
const PAUSE_MS = 5_000; // chừa lượt mỗi phút của Gemini cho người đang học
const MAX_TRIES = 3; // câu không dịch / soát nổi (tiếng nước khác, chữ hỏng) → nghỉ RETRY_MS rồi mới thử lại
const RETRY_MS = 6 * 60 * 60_000;

const g = globalThis as unknown as { __lessonTr?: Promise<void>; __lessonTrTries?: Map<string, { n: number; at: number }> };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** false = AI đang hết lượt / hỏng → dừng, lượt sau làm tiếp */
async function translateLesson(id: number, texts: string[], lesson: string): Promise<boolean> {
  const tries = (g.__lessonTrTries ??= new Map());
  const blocked = (key: string) => {
    const t = tries.get(key);
    if (t && Date.now() - t.at > RETRY_MS) tries.delete(key);
    return (tries.get(key)?.n ?? 0) >= MAX_TRIES;
  };
  const count = (key: string) => tries.set(key, { n: (tries.get(key)?.n ?? 0) + 1, at: Date.now() });
  for (const stage of ["missing", "draft"] as const) {
    for (let i = 0; i < texts.length; i += STEP) {
      const lines = texts.slice(Math.max(0, i - CONTEXT), i + STEP);
      const state = translationState(lines);
      // Khoá theo chữ của các câu còn lại, không theo vị trí: phụ đề đổi chỗ ngắt thì câu mới được thử từ đầu
      const key = `${stage}:${lines.filter((_, k) => state[k] === stage).join("\n")}`;
      if (!state.includes(stage) || blocked(key)) continue;
      if (!lessonBackgroundProviders().length) return false;
      try {
        await (stage === "missing" ? translateLessonLines(lines, lesson) : reviewLessonLines(lines, lesson));
        // Đã gọi được AI: chỉ đếm khi vẫn còn câu chưa xong
        if (translationState(lines).includes(stage)) count(key);
      } catch (e) {
        // Gemini hết lượt / quá tải (key nào cũng đang nghỉ) không phải lỗi của câu → không trừ lượt
        if (lessonBackgroundProviders().length) count(key);
        console.error(`[lesson-translate] bài ${id}:`, (e as Error).message.slice(0, 200));
        return false;
      }
      await sleep(PAUSE_MS);
    }
  }
  return true;
}

/** Dịch + soát các bài mới và bài cũ vừa có người học. Đang chạy → dùng chung lượt đó */
export function runLessonTranslate(): Promise<void> {
  return (g.__lessonTr ??= (async () => {
    for (const l of lessonsToTranslate(DAYS)) {
      if (isAdding(l.id)) continue; // phụ đề còn đang được sửa → dịch khi bài đã xong
      const texts = mergeIntoSentences(JSON.parse(l.segments) as Segment[]).map((s) => s.text.trim()).filter(Boolean);
      if (!(await translateLesson(l.id, texts, [l.title, l.channel].filter(Boolean).join(" · ")))) return;
    }
  })().finally(() => {
    g.__lessonTr = undefined;
  }));
}
