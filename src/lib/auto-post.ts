import "server-only";
import {
  autoPostVideos,
  getChannel,
  listAutoPostChannels,
  lessonsByVideoIds,
  saveChannel,
  setChannelAutoState,
  setVideoChannel,
  upsertAutoPost,
  type YtChannel,
} from "./db";
import { channelIdVideosUrl, clearChannelCache, ytdlpChannel } from "./ytdlp";
import { createLessonFromVideo } from "./lesson-from-video";
import { createLessonFromEpisode } from "./lesson-from-podcast";
import { fetchFeed, podcastVideoId } from "./podcast";

/**
 * Tự động đăng bài: kênh bật "Tự động đăng" trong trang admin kênh → video MỚI của kênh được tạo thành bài học
 * (giống bấm "Thêm bài") theo cấp độ / trạng thái đăng / Chính tả đã chọn cho kênh đó.
 *
 * - Lần kiểm tra đầu sau khi bật chỉ chốt mốc: video đang có trên kênh ghi là 'baseline', không đăng hàng loạt video cũ.
 * - Video mới chưa có phụ đề tiếng Đức (YouTube thường tạo phụ đề tự động sau vài giờ) → 'pending', thử lại các lần sau;
 *   quá GIVE_UP_MS vẫn không lấy được → 'failed'. Kênh bật Whisper thì tạo phụ đề bằng Whisper ngay.
 * - Video đã có bài (admin tự thêm trước) → ghi 'posted' kèm bài đó, không tạo trùng.
 * - Kênh podcast (RSS): như trên, mỗi tập mới = 1 bài; phụ đề lấy từ <podcast:transcript> tiếng Đức, chưa có → 'pending'
 *   (kênh bật Whisper thì tạo bằng Whisper ngay). Tập không ghi thời lượng trong RSS → không lọc theo độ dài.
 * - Chạy định kỳ từ instrumentation.ts (gọi route /api/v1/admin/auto-post) và khi admin bấm "Kiểm tra ngay".
 */

const LOOK_BACK = 15; // số video mới nhất xem mỗi lần
const MAX_NEW_PER_RUN = 4; // số bài tạo tối đa mỗi lần chạy (lấy phụ đề / LLM / Whisper tốn tài nguyên)
const GIVE_UP_MS = 72 * 3600_000;

const g = globalThis as unknown as { __autoPostRunning?: Promise<AutoPostSummary> };

export type AutoPostSummary = { channels: number; posted: number; errors: number };

/** Kênh podcast: đọc lại RSS, tập mới nhất trước */
async function checkPodcastChannel(ch: YtChannel, budget: { left: number }): Promise<{ posted: number; error: string }> {
  const feed = await fetchFeed(ch.feedUrl, { fresh: true });
  if (feed.title && (feed.title !== ch.title || feed.image !== ch.avatar)) {
    saveChannel({ channelId: ch.channelId, title: feed.title, handle: "", avatar: feed.image, kind: "podcast", feedUrl: ch.feedUrl, siteUrl: feed.link });
  }
  const now = Date.now();
  const episodes = [...feed.episodes].sort((a, b) => (b.pubDate ?? 0) - (a.pubDate ?? 0)).slice(0, LOOK_BACK);
  const ids = episodes.map((e) => podcastVideoId(e));

  if (ch.autoBaselineAt == null) {
    const known = autoPostVideos(ids);
    episodes.forEach((e, i) => {
      if (!known.has(ids[i])) upsertAutoPost({ videoId: ids[i], channelId: ch.id, title: e.title, status: "baseline", lessonId: null, reason: "", attempts: 0 });
    });
    setChannelAutoState(ch.id, { baselineAt: now, checkedAt: now, error: "" });
    return { posted: 0, error: "" };
  }

  const known = autoPostVideos(ids);
  const lessons = lessonsByVideoIds(ids);
  let posted = 0;
  let lastError = "";
  for (let i = episodes.length - 1; i >= 0; i--) {
    const ep = episodes[i];
    const id = ids[i];
    const prev = known.get(id);
    if (prev && prev.status !== "pending") continue;
    const base = { videoId: id, channelId: ch.id, title: ep.title, firstSeen: prev?.firstSeen ?? now };
    const existing = lessons.get(id);
    if (existing) {
      upsertAutoPost({ ...base, status: "posted", lessonId: existing.id, reason: "Đã có bài từ trước", attempts: prev?.attempts ?? 0 });
      continue;
    }
    const { minSec, maxSec } = ch.auto;
    if (ep.duration != null && ((minSec && ep.duration < minSec) || (maxSec && ep.duration > maxSec))) {
      upsertAutoPost({ ...base, status: "skipped", lessonId: null, reason: `Dài ${Math.round(ep.duration / 60)} phút — ngoài giới hạn độ dài đã đặt`, attempts: 0 });
      continue;
    }
    if (budget.left <= 0) break;
    budget.left--;
    const attempts = (prev?.attempts ?? 0) + 1;
    try {
      const lessonId = await createLessonFromEpisode({
        feed,
        episode: ep,
        level: ch.auto.level,
        published: ch.auto.published,
        dictation: ch.auto.dictation,
        whisper: ch.auto.whisper,
      });
      upsertAutoPost({ ...base, status: "posted", lessonId, reason: "", attempts });
      posted++;
    } catch (e) {
      let reason = (e as Error).message || "Lỗi không rõ";
      if (!ch.auto.whisper && /chưa có transcript/i.test(reason)) reason = "Chưa có transcript tiếng Đức — sẽ thử lại sau";
      const giveUp = now - base.firstSeen > GIVE_UP_MS;
      upsertAutoPost({ ...base, status: giveUp ? "failed" : "pending", lessonId: null, reason, attempts });
      if (giveUp) lastError = `${ep.title}: ${reason}`;
    }
  }
  setChannelAutoState(ch.id, { checkedAt: Date.now(), error: lastError });
  return { posted, error: lastError };
}

async function checkChannel(ch: YtChannel, budget: { left: number }): Promise<{ posted: number; error: string }> {
  if (ch.kind === "podcast") return checkPodcastChannel(ch, budget);
  const url = channelIdVideosUrl(ch.channelId);
  clearChannelCache(url); // luôn lấy danh sách mới nhất
  const listing = await ytdlpChannel(url, LOOK_BACK);
  if (listing.title !== ch.title || listing.avatar !== ch.avatar || listing.handle !== ch.handle) saveChannel(listing);
  const now = Date.now();

  // Lần đầu sau khi bật: chốt các video đang có, không đăng
  if (ch.autoBaselineAt == null) {
    const known = autoPostVideos(listing.videos.map((v) => v.id));
    for (const v of listing.videos) {
      if (!known.has(v.id)) upsertAutoPost({ videoId: v.id, channelId: ch.id, title: v.title, status: "baseline", lessonId: null, reason: "", attempts: 0 });
    }
    setChannelAutoState(ch.id, { baselineAt: now, checkedAt: now, error: "" });
    return { posted: 0, error: "" };
  }

  const ids = listing.videos.map((v) => v.id);
  const known = autoPostVideos(ids);
  const lessons = lessonsByVideoIds(ids);
  const channelUrl = listing.handle ? `https://www.youtube.com/${listing.handle}` : `https://www.youtube.com/channel/${listing.channelId}`;
  let posted = 0;
  let lastError = "";

  // Cũ trước → bài mới nhất được tạo sau cùng (đứng đầu thư viện)
  for (const v of [...listing.videos].reverse()) {
    const prev = known.get(v.id);
    if (prev && prev.status !== "pending") continue;
    const base = { videoId: v.id, channelId: ch.id, title: v.title, firstSeen: prev?.firstSeen ?? now };

    const existing = lessons.get(v.id);
    if (existing) {
      upsertAutoPost({ ...base, status: "posted", lessonId: existing.id, reason: "Đã có bài từ trước", attempts: prev?.attempts ?? 0 });
      continue;
    }
    if (v.duration == null) continue; // sắp công chiếu / đang phát trực tiếp → đợi lần sau
    const { minSec, maxSec } = ch.auto;
    if ((minSec && v.duration < minSec) || (maxSec && v.duration > maxSec)) {
      const m = Math.round(v.duration / 60);
      upsertAutoPost({ ...base, status: "skipped", lessonId: null, reason: `Dài ${m} phút — ngoài giới hạn độ dài đã đặt`, attempts: 0 });
      continue;
    }
    if (budget.left <= 0) break;
    budget.left--;

    const attempts = (prev?.attempts ?? 0) + 1;
    try {
      const lessonId = await createLessonFromVideo({
        videoId: v.id,
        title: v.title.trim().slice(0, 200) || v.id,
        level: ch.auto.level,
        published: ch.auto.published,
        dictation: ch.auto.dictation,
        whisper: ch.auto.whisper,
        background: true,
      });
      setVideoChannel(v.id, listing.title.slice(0, 120), channelUrl);
      upsertAutoPost({ ...base, status: "posted", lessonId, reason: "", attempts });
      posted++;
    } catch (e) {
      let reason = (e as Error).message || "Lỗi không rõ";
      if (!ch.auto.whisper && /không có phụ đề tiếng Đức/i.test(reason)) reason = "Chưa có phụ đề tiếng Đức — sẽ thử lại sau";
      const giveUp = now - base.firstSeen > GIVE_UP_MS;
      upsertAutoPost({ ...base, status: giveUp ? "failed" : "pending", lessonId: null, reason, attempts });
      if (giveUp) lastError = `${v.title}: ${reason}`;
    }
  }
  setChannelAutoState(ch.id, { checkedAt: Date.now(), error: lastError });
  return { posted, error: lastError };
}

async function run(channelIds?: number[]): Promise<AutoPostSummary> {
  const channels = channelIds
    ? channelIds.map((id) => getChannel(id)).filter((c): c is YtChannel => !!c?.auto.enabled)
    : listAutoPostChannels();
  const budget = { left: MAX_NEW_PER_RUN };
  const sum: AutoPostSummary = { channels: channels.length, posted: 0, errors: 0 };
  for (const ch of channels) {
    try {
      const r = await checkChannel(ch, budget);
      sum.posted += r.posted;
      if (r.error) sum.errors++;
    } catch (e) {
      sum.errors++;
      const what = ch.kind === "podcast" ? "RSS của podcast" : "danh sách video";
      setChannelAutoState(ch.id, { checkedAt: Date.now(), error: `Không lấy được ${what}: ${(e as Error).message}` });
    }
  }
  if (sum.channels) console.log(`[auto-post] ${sum.channels} kênh · ${sum.posted} bài mới · ${sum.errors} lỗi`);
  return sum;
}

/** Kiểm tra các kênh bật tự đăng (hoặc chỉ các kênh được chỉ định). Đang chạy thì chờ chung lượt đó, không chạy chồng */
export function runAutoPost(channelIds?: number[]): Promise<AutoPostSummary> {
  if (g.__autoPostRunning) return g.__autoPostRunning;
  const p = run(channelIds).finally(() => {
    g.__autoPostRunning = undefined;
  });
  g.__autoPostRunning = p;
  return p;
}
