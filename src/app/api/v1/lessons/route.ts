import { getCurrentUser } from "@/lib/auth";
import { channelAvatarLookup, getChannel, LEVELS, listLessons, paidLessonIds, type Level } from "@/lib/db";
import { extractVideoId } from "@/lib/youtube";
import { apiAdmin, body, fail, str } from "@/lib/api";
import { createLessonFromVideo } from "@/lib/lesson-from-video";
import { accessOf, lessonsFor, lockInfo } from "@/lib/access";
import { duplicatesOwn } from "@/lib/lesson-items";
import { fillLessonChannels } from "@/lib/channels";
import { isPodcastId } from "@/lib/media";
import { clientIp, contentAllowed } from "@/lib/rate-limit";
import { fetchFeed, podcastVideoId } from "@/lib/podcast";
import { createLessonFromEpisode } from "@/lib/lesson-from-podcast";

/**
 * GET → danh sách bài đã đăng + bài ẩn người này đã trả để mở (admin thấy cả bản nháp), không kèm phụ đề.
 * Không phải admin → luôn published: true để app không gắn nhãn "Nháp" lên bài ẩn đã mua.
 * access: "open" | "unlocked" (đã trả Exp) | "locked" · lock: giá mở bài + Exp đang có (lib/lesson-lock.ts)
 * added / addedAt: đã thêm vào thư viện, lúc nào (admin và bài học thử thì access luôn là "open")
 * Bài cùng video với bài riêng của người này thì không gửi (admin vẫn thấy đủ để quản lý)
 * Bài podcast chỉ trả cho app có trình phát audio (gửi ?podcast=1) — app bản cũ chỉ phát được YouTube
 */
export async function GET(req: Request) {
  const withPodcast = new URL(req.url).searchParams.get("podcast") === "1";
  const user = await getCurrentUser();
  if (!contentAllowed("list", user, await clientIp())) return fail("Quá nhiều yêu cầu, thử lại sau ít phút.", 429);
  fillLessonChannels();
  const findAvatar = channelAvatarLookup();
  const access = accessOf(user);
  const duplicate = user && user.role !== "admin" ? duplicatesOwn(user) : () => false;
  const library = user ? paidLessonIds(user.id) : null;
  const lessons = user?.role === "admin" ? listLessons({ includeDrafts: true }) : lessonsFor(user?.id ?? null).map((l) => ({ ...l, published: true }));
  return Response.json({
    lessons: lessons.filter((l) => (withPodcast || !isPodcastId(l.videoId)) && !duplicate(l)).map((l) => {
      const state = access(l);
      // Bài khoá: không đưa link file audio, như GET /lessons/<id>
      return { ...l, audioUrl: state === "locked" ? null : l.audioUrl, channelAvatar: findAvatar(l), access: state, added: !!library?.has(l.id), addedAt: library?.get(l.id) };
    }),
    lock: lockInfo(user),
  });
}

/**
 * POST { videoId, title, level, description?, published? } — admin thêm bài từ app.
 * Phụ đề lấy ở server: bản đã lưu (app lưu khi mở video) → không có thì tự lấy / tạo bằng Whisper.
 * → 201 { id } · 409 { error, id } nếu video đã có bài.
 */
export async function POST(req: Request) {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;

  const b = await body<{
    videoId: string;
    channelId: number; // + guid: tập podcast của kênh podcast đã lưu (trang admin kênh)
    guid: string;
    title: string;
    level: string;
    description: string;
    published: boolean;
  }>(req);
  const title = str(b.title).trim().slice(0, 200);
  const level = str(b.level) as Level;
  if (!title) return fail("Nhập tiêu đề bài học");
  if (!LEVELS.includes(level)) return fail("Cấp độ không hợp lệ");
  const opts = {
    title,
    level,
    description: str(b.description).trim().slice(0, 2000),
    published: b.published !== false,
    whisper: true,
  };

  // Tập podcast: chỉ nhận kênh đã lưu (link RSS lấy từ DB, không nhận link từ người gọi)
  if (typeof b.channelId === "number") {
    const channel = getChannel(b.channelId);
    if (!channel || channel.kind !== "podcast" || !channel.feedUrl) return fail("Không tìm thấy kênh podcast", 404);
    const guid = str(b.guid);
    try {
      const feed = await fetchFeed(channel.feedUrl);
      const episode = feed.episodes.find((e) => e.guid === guid);
      if (!episode) return fail("Không tìm thấy tập này trong RSS", 404);
      const dup = listLessons({ includeDrafts: true }).find((l) => l.videoId === podcastVideoId(episode));
      if (dup) return Response.json({ error: `Tập này đã có bài “${dup.title}”`, id: dup.id }, { status: 409 });
      return Response.json({ id: await createLessonFromEpisode({ feed, episode, ...opts }) }, { status: 201 });
    } catch (e) {
      return fail((e as Error).message, 502);
    }
  }

  const videoId = extractVideoId(str(b.videoId));
  if (!videoId) return fail("Link YouTube không hợp lệ");

  const existing = listLessons({ includeDrafts: true }).find((l) => l.videoId === videoId);
  if (existing) return Response.json({ error: `Video này đã có bài “${existing.title}”`, id: existing.id }, { status: 409 });

  let id: number;
  try {
    id = await createLessonFromVideo({ videoId, ...opts });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
  return Response.json({ id }, { status: 201 });
}
