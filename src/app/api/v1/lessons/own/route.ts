import { apiUser, body, fail, str } from "@/lib/api";
import { getPoints, listOwnLessons } from "@/lib/db";
import { addingIds } from "@/lib/lesson-adding";
import { ownLessonPrice, ownPending, requestOwnLesson, runOwnLessons } from "@/lib/own-lesson";

/** GET → { lessons (học được ngay), pending (đang làm / lỗi), price, points } bài học riêng của người đang đăng nhập */
export async function GET() {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const adding = addingIds();
  const pending = ownPending(user.id);
  if (pending.some((p) => p.state === "working")) void runOwnLessons().catch((e) => console.error("[own-lesson]", e));
  return Response.json({
    lessons: listOwnLessons(user.id).filter((l) => !adding.has(l.id)),
    pending,
    price: ownLessonPrice(user),
    points: getPoints(user.id).total,
  });
}

/**
 * POST { url, check? } → 202 { started } bài được làm ở nền, xong mới trừ Exp · 200 { slug, title, where: "own" | "site", access } video đã có bài
 * · check: true → chỉ kiểm tra, 200 { creatable } nếu tạo được
 * · 402 không đủ Exp · 4xx { error }
 */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const b = await body<{ url: unknown; check: unknown }>(req, 8 * 1024);
  const r = await requestOwnLesson(user, str(b.url).slice(0, 2000), b.check === true);
  if ("error" in r) return fail(r.error, r.status);
  return Response.json(r, { status: "started" in r ? 202 : 200 });
}
