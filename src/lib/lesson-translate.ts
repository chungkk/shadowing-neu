import "server-only";
import { lessonBackgroundProviders } from "./ai-providers";
import { recentLessonSegments } from "./db";
import { mergeIntoSentences, type Segment } from "./subtitles";
import { reviewLessonLines, translateLessonLines, translationState } from "./translate";

/**
 * Bài mới: dịch sẵn cả bài theo đúng thứ tự (đủ ngữ cảnh), rồi cho AI soát lại một lượt — người học mở ra là có bản đã soát.
 * Chạy nền 2 phút một lần; chỉ dùng Gemini để không tốn lượt Groq của tra từ. Phụ đề đổi sau khi canh giờ → chỉ làm phần câu mới.
 * Bài cũ vẫn dịch khi có người mở (cả kho ~46.000 câu, hạn mức miễn phí không đủ).
 */
const DAYS = 2;
const STEP = 22; // + CONTEXT câu trước = 25 câu mỗi lần gọi
const CONTEXT = 3;
const PAUSE_MS = 5_000; // chừa lượt mỗi phút của Gemini cho người đang học
const MAX_TRIES = 3; // câu không dịch / soát nổi (tiếng nước khác, chữ hỏng) → thôi, đừng thử mãi

const g = globalThis as unknown as { __lessonTr?: Promise<void>; __lessonTrTries?: Map<string, number> };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** false = AI đang hết lượt / hỏng → dừng, lượt sau làm tiếp */
async function translateLesson(id: number, texts: string[]): Promise<boolean> {
  const tries = (g.__lessonTrTries ??= new Map());
  for (const stage of ["missing", "draft"] as const) {
    for (let i = 0; i < texts.length; i += STEP) {
      const lines = texts.slice(Math.max(0, i - CONTEXT), i + STEP);
      const state = translationState(lines);
      const key = `${stage}:${id}:${i}`;
      if (!state.includes(stage) || (tries.get(key) ?? 0) >= MAX_TRIES) continue;
      if (!lessonBackgroundProviders().length) return false;
      try {
        await (stage === "missing" ? translateLessonLines(lines) : reviewLessonLines(lines));
        // Đã gọi được AI: chỉ đếm khi vẫn còn câu chưa xong
        if (translationState(lines).includes(stage)) tries.set(key, (tries.get(key) ?? 0) + 1);
      } catch (e) {
        tries.set(key, (tries.get(key) ?? 0) + 1);
        console.error(`[lesson-translate] bài ${id}:`, (e as Error).message.slice(0, 200));
        return false;
      }
      await sleep(PAUSE_MS);
    }
  }
  return true;
}

/** Dịch + soát các bài mới. Đang chạy → dùng chung lượt đó */
export function runLessonTranslate(): Promise<void> {
  return (g.__lessonTr ??= (async () => {
    for (const l of recentLessonSegments(DAYS)) {
      const texts = mergeIntoSentences(JSON.parse(l.segments) as Segment[]).map((s) => s.text.trim()).filter(Boolean);
      if (!(await translateLesson(l.id, texts))) return;
    }
  })().finally(() => {
    g.__lessonTr = undefined;
  }));
}
