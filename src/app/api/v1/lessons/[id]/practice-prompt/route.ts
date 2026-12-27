import type { NextRequest } from "next/server";
import { accessOf, canViewLesson } from "@/lib/access";
import { apiUser, fail } from "@/lib/api";
import { getLesson, listStarred, listVocab } from "@/lib/db";
import { buildGeminiPrompt, sentencesOfLesson, wordsOfLesson } from "@/lib/gemini-prompt";
import { isSentence } from "@/lib/review";
import { mergeIntoSentences } from "@/lib/subtitles";

/**
 * GET → { prompt, words, sentences }: câu lệnh luyện nói với AI cho bài này, kèm từ / câu ⭐ người học đã lưu trong bài (words, sentences = số mục).
 * Ghép ở server để sửa lib/gemini-prompt.ts là web và app đều nhận ngay, không phải ra bản app mới → đừng đổi tên các trường trả về.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]/practice-prompt">) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const lesson = getLesson(Number((await ctx.params).id));
  if (!lesson || !canViewLesson(user, lesson)) return fail("Không tìm thấy bài học", 404);
  if (accessOf(user)(lesson) === "locked") return fail("Bài này đang khoá", 403);

  const texts = mergeIntoSentences(lesson.segments).map((s) => s.text);
  const words = wordsOfLesson(listVocab(user.id).filter((v) => !isSentence(v)), `/lesson/${lesson.id}`);
  const sentences = sentencesOfLesson(listStarred(user.id), texts);
  // Bài riêng: người học không chọn trình độ → để AI hỏi
  const prompt = buildGeminiPrompt({ title: lesson.title, level: lesson.ownerId ? undefined : lesson.level, texts, words, sentences });
  return Response.json({ prompt, words: words.length, sentences: sentences.length });
}
