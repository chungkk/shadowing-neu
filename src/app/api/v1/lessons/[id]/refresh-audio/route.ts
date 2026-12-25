import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getLesson, setLessonAudioUrl } from "@/lib/db";
import { accessOf, canViewLesson } from "@/lib/access";
import { fail } from "@/lib/api";
import { allow, clientIp } from "@/lib/rate-limit";
import { findEpisode } from "@/lib/podcast";

// Kết quả lấy lại gần nhất của từng bài: nhiều người cùng gặp link hỏng → chỉ tải RSS 1 lần / 10 phút
const RECHECK_MS = 10 * 60_000;
const g = globalThis as unknown as { __audioRefresh?: Map<number, { at: number; audioUrl: string | null }> };
const recent = (g.__audioRefresh ??= new Map());

/**
 * POST → { audioUrl }: link audio của bài podcast không phát được (máy chủ podcast đổi / hết hạn link)
 * → đọc lại RSS ĐÃ LƯU của bài (không nhận link từ người gọi), tìm đúng tập theo guid, lưu link mới.
 */
export async function POST(_req: NextRequest, ctx: RouteContext<"/api/v1/lessons/[id]/refresh-audio">) {
  const user = await getCurrentUser();
  const lesson = getLesson(Number((await ctx.params).id));
  if (!lesson || !canViewLesson(user, lesson) || accessOf(user)(lesson) === "locked" || !lesson.audioUrl) return fail("Không tìm thấy bài học", 404);
  if (!lesson.feedUrl || !lesson.episodeGuid) return fail("Bài này không có RSS để lấy lại link audio.", 409);

  const last = recent.get(lesson.id);
  if (last && Date.now() - last.at < RECHECK_MS) {
    return last.audioUrl ? Response.json({ audioUrl: last.audioUrl }) : fail("Không tìm thấy tập này trong RSS của podcast nữa.", 404);
  }
  if (!allow(`refresh-audio:${user ? `u${user.id}` : await clientIp()}`, 10, 10 * 60_000)) {
    return fail("Thử lại sau ít phút nhé.", 429);
  }

  let audioUrl: string | null = null;
  try {
    audioUrl = (await findEpisode(lesson.feedUrl, lesson.episodeGuid, { fresh: true }))?.audioUrl ?? null;
  } catch (e) {
    console.error("[refresh-audio]", lesson.id, (e as Error).message);
    return fail("Không đọc được RSS của podcast lúc này.", 502);
  }
  if (recent.size > 1000) recent.clear();
  recent.set(lesson.id, { at: Date.now(), audioUrl });
  if (!audioUrl) return fail("Không tìm thấy tập này trong RSS của podcast nữa.", 404);
  if (audioUrl !== lesson.audioUrl) setLessonAudioUrl(lesson.id, audioUrl);
  return Response.json({ audioUrl });
}
