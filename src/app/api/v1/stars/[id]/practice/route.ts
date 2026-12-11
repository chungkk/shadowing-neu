import type { NextRequest } from "next/server";
import { countSentenceWritingsToday, getStarred, listSentenceWritings } from "@/lib/db";
import { apiUser, body, fail, str } from "@/lib/api";
import { AI_LIMIT_MSG, aiAllowed } from "@/lib/rate-limit";
import { gradeWriting, starPattern, WRITING_DAILY_LIMIT } from "@/lib/sentence-practice";
import { translationEnabled } from "@/lib/translate";

const NOT_FOUND = "Không tìm thấy câu";

/** GET → { pattern, writings } — mẫu câu cần luyện (AI tạo lần đầu) + các câu đã viết theo câu ⭐ này */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/v1/stars/[id]/practice">) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const id = Number((await ctx.params).id);
  const star = Number.isInteger(id) ? getStarred(user.id, id) : undefined;
  if (!star) return fail(NOT_FOUND, 404);
  const writings = listSentenceWritings(user.id, id);
  if (!star.pattern) {
    if (!aiAllowed(user)) return fail(AI_LIMIT_MSG, 429);
    if (!translationEnabled()) return fail("Server chưa cấu hình AI.", 503);
  }
  try {
    const pattern = await starPattern(user.id, id);
    if ("error" in pattern) return fail(pattern.error, 404);
    return Response.json({ pattern, writings });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
}

/** POST { text } → AI chấm câu người học tự đặt theo mẫu → { writing, result, left } */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/v1/stars/[id]/practice">) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id) || !getStarred(user.id, id)) return fail(NOT_FOUND, 404);
  const used = countSentenceWritingsToday(user.id);
  if (user.role !== "admin" && used >= WRITING_DAILY_LIMIT) {
    return fail(`Hôm nay bạn đã chấm ${WRITING_DAILY_LIMIT} câu, mai luyện tiếp nhé.`, 429);
  }
  if (!aiAllowed(user)) return fail(AI_LIMIT_MSG, 429);
  if (!translationEnabled()) return fail("Server chưa cấu hình AI.", 503);
  const b = await body<{ text: string }>(req);
  try {
    const res = await gradeWriting(user.id, id, str(b.text));
    if ("error" in res) return fail(res.error);
    return Response.json({ ...res, left: user.role === "admin" ? null : Math.max(0, WRITING_DAILY_LIMIT - used - 1) });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
}
