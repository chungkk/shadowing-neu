import { A1_EXERCISES } from "@/content/grammar/exercises-a1";
import { GRAMMAR_MISTAKES } from "@/content/grammar/mistakes";
import type { GrammarExercise, GrammarMistake } from "@/content/grammar/types";
import { getGrammarLesson } from "./grammar";

/** Ghép nội dung bài tập + lỗi hay mắc cho từng bài. Chỉ gọi ở server (trang, API) rồi truyền xuống, để không tải cả kho bài tập về trình duyệt. */

/** Câu trắc nghiệm có sẵn trong bài + bài tập soạn thêm */
export function grammarExercises(slug: string): GrammarExercise[] {
  const lesson = getGrammarLesson(slug);
  if (!lesson) return [];
  return [...lesson.quiz.map((q) => ({ type: "choice" as const, ...q })), ...(A1_EXERCISES[slug] ?? [])];
}

export const grammarMistakes = (slug: string): GrammarMistake[] => GRAMMAR_MISTAKES[slug] ?? [];
