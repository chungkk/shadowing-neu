import type { NextRequest } from "next/server";
import { unlockLesson } from "@/lib/access";
import { apiUser, fail } from "@/lib/api";

/**
 * POST → thêm bài vào thư viện: { kind: "pick" (lượt miễn phí) | "buy" (trả Exp) | "free" (bài học thử, admin) | null (đã có sẵn), lock } · 402 không đủ Exp
 */
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]/unlock">) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const r = unlockLesson(user, Number((await ctx.params).id));
  if ("error" in r) return fail(r.error, r.status);
  return Response.json({ kind: r.kind, lock: r.info });
}
