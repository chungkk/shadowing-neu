import type { NextRequest } from "next/server";
import { unlockLesson } from "@/lib/access";
import { apiUser, body, fail } from "@/lib/api";

/**
 * POST → { kind: null, lock } (mọi bài đã mở sẵn). Chỉ còn để app mobile bản cũ không lỗi khi gọi.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]/unlock">) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const r = unlockLesson(user, Number((await ctx.params).id), (await body<{ expected: string }>(req)).expected);
  if ("error" in r) return fail(r.error, r.status);
  return Response.json({ kind: r.kind, lock: r.info });
}
