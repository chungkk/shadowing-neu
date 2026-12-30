import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { bulkPatchLessons, deleteLesson, getLesson, LEVELS, updateLesson, type Level } from "@/lib/db";
import { apiAdmin, body, fail, str } from "@/lib/api";
import { prewarmPhrases } from "@/lib/phrases";
import { accessOf, canViewLesson, lockInfo } from "@/lib/access";
import { LESSON_PRICE } from "@/lib/lesson-lock";
import { isPodcastId } from "@/lib/media";
import { clientIp, contentAllowed } from "@/lib/rate-limit";
import { mergeIntoSentences } from "@/lib/subtitles";

/**
 * GET → 1 bài kèm phụ đề đã gộp sẵn thành câu (`fixed` → app giữ nguyên, không tự gộp lại): app bản cũ có luật ngắt câu cũ
 * vẫn đánh số câu đúng như server.
 * Bài đang khoá → 403 { error, locked: true, lesson (không có phụ đề, audio), lock } — mở bằng POST /lessons/<id>/unlock.
 * Bài podcast → 404 nếu app không gửi ?podcast=1 (app bản cũ chỉ phát được YouTube).
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]">) {
  const user = await getCurrentUser();
  if (!contentAllowed("lesson", user, await clientIp())) return fail("Bạn mở quá nhiều bài trong thời gian ngắn, thử lại sau nhé.", 429);
  const lesson = getLesson(Number((await ctx.params).id));
  const withPodcast = req.nextUrl.searchParams.get("podcast") === "1";
  if (!lesson || !canViewLesson(user, lesson) || (!withPodcast && isPodcastId(lesson.videoId))) return fail("Không tìm thấy bài học", 404);
  if (accessOf(user)(lesson) === "locked") {
    const { segments, ...summary } = lesson;
    // `error` chỉ hiện ở app bản chưa có màn mở khoá
    const error = user ? `Bài này đang khoá. Cập nhật app hoặc vào hallovn.de để mở bằng ${LESSON_PRICE} Exp.` : `Bài này đang khoá. Đăng nhập để mở bằng ${LESSON_PRICE} Exp.`;
    return Response.json({ error, locked: true, lesson: { ...summary, audioUrl: null, segmentCount: segments.length }, lock: lockInfo(user) }, { status: 403 });
  }
  prewarmPhrases(lesson.segments); // bài tạo trước khi có tính năng này: phân tích nốt (câu đã có trong kho thì bỏ qua)
  return Response.json({ lesson: { ...lesson, segments: mergeIntoSentences(lesson.segments).map((s) => ({ ...s, fixed: true })) } });
}

/** PATCH { title?, level?, description?, published?, open? } — admin sửa thông tin bài (phụ đề giữ nguyên) */
export async function PATCH(req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]">) {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  const lesson = getLesson(Number((await ctx.params).id));
  if (!lesson) return fail("Không tìm thấy bài học", 404);

  const b = await body<{ title: string; level: string; description: string; published: boolean; open: boolean }>(req);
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
  });
  if (typeof b.open === "boolean") bulkPatchLessons([lesson.id], { open: b.open });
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
