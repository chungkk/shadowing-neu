import { apiUser, body, fail, str } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getGrammarProgress, getPoints, recordGrammarQuiz, setGrammarDone, streakInfo } from "@/lib/db";
import { getGrammarLesson } from "@/lib/grammar";
import { grammarExercises } from "@/lib/grammar-exercises";
import { gradeExercise, isGrammarPass } from "@/lib/grammar-grade";
import { allow } from "@/lib/rate-limit";

/** Tiến độ ngữ pháp tiếng Đức theo tài khoản. */

/** GET → { signedIn, done: [slug], best: { slug: { correct, total } } } · khách: signedIn = false (tiến độ nằm trong trình duyệt) */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ signedIn: false, done: [], best: {} });
  return Response.json({ signedIn: true, ...getGrammarProgress(user.id) });
}

/**
 * POST { slug, answers, tz? } → nộp bài tập, server tự chấm: { correct, total, passed, gain, done, best, points, dayStreak, studiedToday }
 * POST { slug, done }         → tự đánh dấu / bỏ đánh dấu đã học
 * POST { merge: [slug] }      → đưa các bài khách đã học trên máy này vào tài khoản (không cộng Exp)
 */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!allow(`grammar:u:${user.id}`, 200, 10 * 60_000)) return fail("Quá nhiều lượt trong thời gian ngắn, thử lại sau ít phút.", 429);
  const b = await body<{ slug: string; answers: unknown[]; done: boolean; merge: unknown[]; tz: number }>(req, 64 * 1024);

  if (Array.isArray(b.merge)) {
    const slugs = [...new Set(b.merge.map(str))].filter((s) => getGrammarLesson(s));
    setGrammarDone(user.id, slugs, true);
    return Response.json(getGrammarProgress(user.id));
  }

  const slug = str(b.slug);
  if (!getGrammarLesson(slug)) return fail("Không tìm thấy bài ngữ pháp", 404);

  if (typeof b.done === "boolean") {
    setGrammarDone(user.id, [slug], b.done);
    return Response.json(getGrammarProgress(user.id));
  }

  const exercises = grammarExercises(slug);
  if (!Array.isArray(b.answers) || !exercises.length || b.answers.length !== exercises.length) {
    return fail("Bài tập vừa được cập nhật — tải lại trang rồi làm lại nhé", 409);
  }
  const answers = b.answers;
  const correct = exercises.filter((ex, i) => gradeExercise(ex, answers[i])).length;
  const gain = recordGrammarQuiz(user.id, slug, correct, exercises.length);
  const tz = Number.isFinite(Number(b.tz)) && Math.abs(Number(b.tz)) <= 840 ? Number(b.tz) : 0;
  const s = streakInfo(user.id, tz);
  return Response.json({
    correct,
    total: exercises.length,
    passed: isGrammarPass(correct, exercises.length),
    gain,
    ...getGrammarProgress(user.id),
    points: getPoints(user.id, tz).total,
    dayStreak: s.streak,
    studiedToday: s.studiedToday,
  });
}
