import { apiAdmin, fail } from "@/lib/api";
import { getChannel, lessonsByVideoIds } from "@/lib/db";
import { fetchFeed, podcastVideoId } from "@/lib/podcast";

const PAGE = 30;
const MAX = 300;

/**
 * GET ?n=30&fresh=1 → các tập mới nhất của kênh podcast đã lưu (admin) + tập nào đã có bài.
 * Đăng bài: POST /api/v1/lessons { channelId, guid, title, level } (giống nút "Thêm bài" ở trang kênh trên web).
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  const channel = getChannel(Number((await params).id));
  if (!channel || channel.kind !== "podcast" || !channel.feedUrl) return fail("Không tìm thấy kênh podcast", 404);
  const url = new URL(req.url);
  const n = Math.min(MAX, Math.max(1, Number(url.searchParams.get("n")) || PAGE));
  let feed;
  try {
    feed = await fetchFeed(channel.feedUrl, { fresh: url.searchParams.get("fresh") === "1" });
  } catch (e) {
    return fail(`Không đọc được RSS của podcast: ${(e as Error).message}`, 502);
  }
  const all = [...feed.episodes].sort((a, b) => (b.pubDate ?? 0) - (a.pubDate ?? 0));
  const shown = all.slice(0, n);
  const lessons = lessonsByVideoIds(shown.map((e) => podcastVideoId(e)));
  return Response.json({
    channel: { id: channel.id, title: feed.title || channel.title, avatar: feed.image || channel.avatar || null },
    total: all.length,
    episodes: shown.map((e) => ({
      guid: e.guid,
      title: e.title,
      image: e.image || feed.image || null,
      pubDate: e.pubDate ?? null,
      duration: e.duration ?? null,
      hasTranscript: e.transcripts.length > 0,
      lesson: lessons.get(podcastVideoId(e)) ?? null,
    })),
  });
}
