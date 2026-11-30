import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { extractVideoId, getSavedTranscript, getYouTubeTranscript, MAX_VIDEO_SECONDS, saveUploadedTranscript } from "@/lib/youtube";
import { apiUser, body, fail } from "@/lib/api";
import { clientIp } from "@/lib/rate-limit";
import { lockedLessonOfVideo } from "@/lib/access";
import { ownLessonOfVideo } from "@/lib/db";
import type { User } from "@/lib/auth";

/** Video của bài đang khoá → 403 { error, locked: true, lessonId } (app chuyển sang màn mở khoá bài đó) */
function lockedVideo(user: User | null, videoId: string): Response | null {
  const lesson = lockedLessonOfVideo(user, videoId);
  return lesson && Response.json({ error: "Video này thuộc bài học chưa mở khoá", locked: true, lessonId: lesson.id }, { status: 403 });
}

/**
 * GET /api/v1/youtube/<videoId hoặc link đã encode>
 * → { videoId, title, track, tracks, segments }. Whisper (tốn tiền) chỉ cho người đã đăng nhập.
 * ?saved=1 → chỉ trả phụ đề đã lưu (không gọi YouTube); chưa có → 404 — app dùng để hỏi trước khi tự lấy.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/v1/youtube/[videoId]">) {
  const user = await getCurrentUser();
  const videoId = extractVideoId(decodeURIComponent((await ctx.params).videoId));
  if (!videoId) return fail("Link YouTube không hợp lệ");
  const locked = lockedVideo(user, videoId);
  if (locked) return locked;

  const own = user ? ownLessonOfVideo(user.id, videoId) : null;
  const ownFields = own ? { ownLessonId: own.id, ownLessonSlug: own.slug } : { ownLessonId: null, ownLessonSlug: null };

  if (req.nextUrl.searchParams.get("saved")) {
    const saved = await getSavedTranscript(videoId);
    return saved ? Response.json({ ...saved, ...ownFields }) : fail("Chưa có phụ đề lưu sẵn", 404);
  }

  try {
    const tr = await getYouTubeTranscript(videoId, undefined, {
      whisper: !!user,
      quotaKey: user ? `u:${user.id}` : `ip:${await clientIp()}`,
      maxSeconds: user?.role === "admin" ? undefined : MAX_VIDEO_SECONDS,
    });
    return Response.json({ ...tr, ...ownFields });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
}

/**
 * POST { title, track, tracks, segments } — app gửi phụ đề tiếng Đức lấy được trên điện thoại
 * để lưu cho mọi người dùng chung (web cũng dùng). Cần đăng nhập. → phụ đề đã lưu (có thể là bản cũ).
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/v1/youtube/[videoId]">) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const videoId = extractVideoId(decodeURIComponent((await ctx.params).videoId));
  if (!videoId) return fail("Link YouTube không hợp lệ");
  const locked = lockedVideo(user, videoId); // trả về phụ đề đã lưu → cũng phải chặn
  if (locked) return locked;
  const res = await saveUploadedTranscript(
    videoId,
    await body<{ title: unknown; track: unknown; tracks: unknown; segments: unknown }>(req, 5 * 1024 * 1024),
    user.id,
  );
  return typeof res === "string" ? fail(res) : Response.json(res, { status: 201 });
}
