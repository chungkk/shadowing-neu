import type { GrammarExercise } from "@/content/grammar/types";

/** Chấm bài tập ngữ pháp — dùng chung cho trình duyệt (báo đúng/sai ngay) và server (tính điểm đạt + Exp). */

/** choice: chỉ số đáp án · fill: chữ đã gõ · order: các mảnh nối bằng dấu cách · null: bỏ qua */
export type GrammarAnswer = number | string | null;

export const GRAMMAR_PASS_PERCENT = 80;
export const GRAMMAR_EXP_PER_ANSWER = 2;

export const isGrammarPass = (correct: number, total: number) => total > 0 && correct * 100 >= total * GRAMMAR_PASS_PERCENT;

/** Không phân biệt hoa/thường, khoảng trắng thừa, dấu câu cuối; ä/ö/ü/ß = ae/oe/ue/ss (điện thoại không có bàn phím Đức) */
export const normalizeAnswer = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[.!?,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

export function gradeExercise(ex: GrammarExercise, answer: unknown): boolean {
  if (ex.type === "choice") return answer === ex.answer;
  if (typeof answer !== "string" || !answer.trim()) return false;
  if (ex.type === "fill") return ex.answers.some((a) => normalizeAnswer(a) === normalizeAnswer(answer));
  return [ex.words, ...ex.alts].some((w) => w.join(" ") === answer);
}

/** Đáp án đúng để hiện cho người học (điền từ: viết hoa nếu chỗ trống đứng đầu câu) */
export function rightAnswer(ex: GrammarExercise): string {
  if (ex.type === "choice") return ex.options[ex.answer];
  if (ex.type === "order") return ex.words.join(" ") + ex.end;
  const atStart = /(^|[.?!–„]\s*)$/.test(ex.question.slice(0, ex.question.indexOf("___")));
  const a = ex.answers[0];
  return atStart ? a[0].toUpperCase() + a.slice(1) : a;
}
