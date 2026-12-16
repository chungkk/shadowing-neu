import type { NextRequest } from "next/server";
import { deleteFeedback, setFeedbackStatus } from "@/lib/db";
import { apiAdmin, body, fail } from "@/lib/api";

const feedbackId = async (ctx: RouteContext<"/api/v1/admin/feedback/[id]">) => {
  const id = Number((await ctx.params).id);
  return Number.isInteger(id) && id > 0 ? id : null;
};

/** PATCH { status: "open" | "resolved" } → đánh dấu đã xử lý / mở lại */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/v1/admin/feedback/[id]">) {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  const id = await feedbackId(ctx);
  if (!id) return fail("Không tìm thấy góp ý", 404);
  const { status } = await body<{ status: string }>(req);
  if (status !== "open" && status !== "resolved") return fail("Trạng thái không hợp lệ");
  setFeedbackStatus(id, status);
  return Response.json({ ok: true });
}

/** DELETE → xoá góp ý */
export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/v1/admin/feedback/[id]">) {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  const id = await feedbackId(ctx);
  if (!id) return fail("Không tìm thấy góp ý", 404);
  deleteFeedback(id);
  return Response.json({ ok: true });
}
