import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { deleteLesson, getLesson, LEVELS, updateLesson, type Level } from "@/lib/db";
import { apiAdmin, body, fail, str } from "@/lib/api";
import { prewarmPhrases } from "@/lib/phrases";
import { canViewLesson } from "@/lib/access";
import { isPodcastId } from "@/lib/media";
import { mergeIntoSentences } from "@/lib/subtitles";

/**
 * GET → 1 bài kèm phụ đề đã gộp sẵn thành câu (`fixed` → app giữ nguyên, không tự gộp lại): app bản cũ có luật ngắt câu cũ
 * vẫn đánh số câu đúng như server.
 * Bài podcast → 404 nếu app không gửi ?podcast=1 (app bản cũ chỉ phát được YouTube).
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]">) {
  const user = await getCurrentUser();
  const lesson = getLesson(Number((await ctx.params).id));
  const withPodcast = req.nextUrl.searchParams.get("podcast") === "1";
  if (!lesson || !canViewLesson(user, lesson) || (!withPodcast && isPodcastId(lesson.videoId))) return fail("Không tìm thấy bài học", 404);
  prewarmPhrases(lesson.segments); // bài tạo trước khi có tính năng này: phân tích nốt (câu đã có trong kho thì bỏ qua)
  return Response.json({ lesson: { ...lesson, segments: mergeIntoSentences(lesson.segments).map((s) => ({ ...s, fixed: true })) } });
}

/** PATCH { title?, level?, description?, published?, dictation? } — admin sửa thông tin bài (phụ đề giữ nguyên) */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]">) {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  const lesson = getLesson(Number((await ctx.params).id));
  if (!lesson) return fail("Không tìm thấy bài học", 404);

  const b = await body<{ title: string; level: string; description: string; published: boolean; dictation: boolean }>(req);
  const title = b.title === undefined ? lesson.title : str(b.title).trim().slice(0, 200);
  const level = (b.level === undefined ? lesson.level : str(b.level)) as Level;
  if (!title) return fail("Nhập tiêu đề bài học");
  if (!LEVELS.includes(level)) return fail("Cấp độ không hợp lệ");
  updateLesson(lesson.id, {
    title,
    level,
    videoId: lesson.videoId,
    segments: lesson.segments,
    description: b.description === undefined ? lesson.description : str(b.description).trim().slice(0, 2000),
    published: typeof b.published === "boolean" ? b.published : lesson.published,
    dictation: typeof b.dictation === "boolean" ? b.dictation : lesson.dictation,
  });
  const { segments, ...summary } = getLesson(lesson.id)!;
  return Response.json({ lesson: { ...summary, segmentCount: segments.length } });
}

/** DELETE — admin xoá bài */
export async function DELETE(_req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]">) {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  const lesson = getLesson(Number((await ctx.params).id));
  if (!lesson) return fail("Không tìm thấy bài học", 404);
  deleteLesson(lesson.id);
  return Response.json({ ok: true });
}
