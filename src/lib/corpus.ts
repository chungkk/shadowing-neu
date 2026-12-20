import "server-only";
import { getChannel, lessonsByVideoIds, type YtChannel } from "./db";
import {
  corpusKnown,
  listCorpusChannels,
  saveCorpusItem,
  setChannelCorpusState,
  type CorpusItem,
  type CorpusSentence,
} from "./corpus-db";
import { channelIdVideosUrl, clearChannelCache, ytdlpChannel } from "./ytdlp";
import { getCorpusSubtitles } from "./youtube";
import { fetchFeed, getPodcastTranscript, pickTranscriptRef, podcastVideoId } from "./podcast";
import { mergeIntoSentences, type Segment } from "./subtitles";

/**
 * Gom kho câu cho trang /tra-cau: kênh bật "Gom vào kho câu" (trang admin kênh) → lần lượt lấy phụ đề các video / tập
 * (mới nhất trước, tới LIST_LIMIT), gộp thành câu, lưu vào corpus_items. Không tạo bài học, không hiện trong thư viện.
 *
 * - YouTube: phụ đề tiếng Đức do người làm. Kênh bật "Nhận cả phụ đề tự động" → video chỉ có phụ đề tự động thì LLM thêm
 *   dấu câu rồi dùng (Easy German, tagesschau… chỉ có loại này); không bật → 'skip'.
 * - Podcast: transcript tiếng Đức trong RSS (miễn phí); không có thì Whisper, mỗi lượt tối đa WHISPER_PER_RUN tập.
 * - Mỗi lượt tối đa PER_RUN lần lấy phụ đề, nghỉ PAUSE_MS giữa hai lần (không dồn YouTube qua đường WARP).
 *   YouTube chặn / quá tải → dừng cả lượt, lượt sau (30 phút) thử tiếp.
 * - Chạy sau bộ tự đăng bài (cùng bộ hẹn giờ, route /api/v1/admin/auto-post) và khi admin bấm "Gom ngay".
 */

const LIST_LIMIT = 300; // số video / tập mới nhất của mỗi kênh được gom
const PER_RUN = Math.max(1, Number(process.env.CORPUS_PER_RUN) || 15);
const WHISPER_PER_RUN = Math.max(0, Number(process.env.CORPUS_WHISPER_PER_RUN ?? 1) || 0);
const WHISPER_MAX_SEC = 45 * 60; // tập dài hơn không chạy Whisper (tốn hạn mức) — trừ khi RSS có sẵn transcript
const PAUSE_MS = 3000;
const MAX_ATTEMPTS = 3;
const RETRY_AFTER_MS = 6 * 3600_000;

/** Lý do bỏ qua khi video chỉ có phụ đề tự động — bật "Nhận cả phụ đề tự động" thì các video này được thử lại */
export const NO_MANUAL = "Không có phụ đề tiếng Đức do người làm";

const g = globalThis as unknown as { __corpusRunning?: Promise<CorpusSummary> };

export type CorpusSummary = { channels: number; added: number; skipped: number; errors: number };
type Budget = { left: number; whisper: number; stop: boolean };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Phụ đề → câu như màn học (bỏ câu không có chữ) */
export function toCorpusSentences(segments: Segment[]): CorpusSentence[] {
  return mergeIntoSentences(segments)
    .filter((s) => /\p{L}/u.test(s.text))
    .map((s) => [r2(s.start), r2(s.end), s.text.trim()]);
}

/** Chưa làm, hoặc lỗi lần trước đã đủ lâu để thử lại */
function due(prev: CorpusItem | undefined, now: number): boolean {
  if (!prev) return true;
  return prev.status === "failed" && prev.attempts < MAX_ATTEMPTS && now - prev.updatedAt > RETRY_AFTER_MS;
}

/** YouTube chặn IP / giới hạn → dừng lượt này, khỏi gọi tiếp */
const isBlocked = (msg: string) => /bot|429|too many|quá nhiều|bận|sign in|anmelden|403/i.test(msg);

async function collectYouTube(ch: YtChannel, budget: Budget): Promise<{ added: number; skipped: number; error: string }> {
  const url = channelIdVideosUrl(ch.channelId);
  clearChannelCache(url);
  const listing = await ytdlpChannel(url, LIST_LIMIT);
  const now = Date.now();
  const videos = listing.videos.filter((v) => v.duration != null && v.duration >= 60); // bỏ video sắp công chiếu / quá ngắn
  const known = corpusKnown(videos.map((v) => v.id));
  const lessons = lessonsByVideoIds(videos.map((v) => v.id));
  let added = 0;
  let skipped = 0;
  let error = "";
  for (const v of videos) {
    if (budget.left <= 0 || budget.stop) break;
    const prev = known.get(v.id);
    if (lessons.has(v.id) || !due(prev, now)) continue; // đã là bài học → tìm được qua bài học rồi
    budget.left--;
    const base = { sourceId: v.id, channelId: ch.id, title: v.title, attempts: (prev?.attempts ?? 0) + 1 };
    try {
      const subs = await getCorpusSubtitles(v.id, { auto: ch.corpusAuto });
      const sentences = subs ? toCorpusSentences(subs.segments) : [];
      if (sentences.length) {
        saveCorpusItem({ ...base, status: "ok", sentences });
        added++;
      } else {
        saveCorpusItem({ ...base, status: "skip", reason: subs ? "Phụ đề rỗng" : NO_MANUAL });
        skipped++;
      }
    } catch (e) {
      const msg = (e as Error).message || "Lỗi không rõ";
      saveCorpusItem({ ...base, status: base.attempts >= MAX_ATTEMPTS ? "skip" : "failed", reason: msg });
      error = `${v.title}: ${msg}`;
      if (isBlocked(msg)) budget.stop = true;
    }
    await sleep(PAUSE_MS);
  }
  return { added, skipped, error };
}

async function collectPodcast(ch: YtChannel, budget: Budget): Promise<{ added: number; skipped: number; error: string }> {
  const feed = await fetchFeed(ch.feedUrl, { fresh: true });
  const now = Date.now();
  const episodes = [...feed.episodes].sort((a, b) => (b.pubDate ?? 0) - (a.pubDate ?? 0)).slice(0, LIST_LIMIT);
  const ids = episodes.map((e) => podcastVideoId(e));
  const known = corpusKnown(ids);
  const lessons = lessonsByVideoIds(ids);
  let added = 0;
  let skipped = 0;
  let error = "";
  for (const [i, ep] of episodes.entries()) {
    if (budget.left <= 0 || budget.stop) break;
    const id = ids[i];
    const prev = known.get(id);
    if (lessons.has(id) || !due(prev, now)) continue;
    const hasRss = !!pickTranscriptRef(ep.transcripts, feed.language);
    if (!hasRss) {
      if (ep.duration != null && ep.duration > WHISPER_MAX_SEC) {
        saveCorpusItem({ sourceId: id, channelId: ch.id, title: ep.title, audioUrl: ep.audioUrl, status: "skip", reason: "Không có transcript, tập quá dài để chạy Whisper", attempts: 0 });
        skipped++;
        continue;
      }
      if (budget.whisper <= 0) continue; // để lượt sau
      budget.whisper--;
    }
    budget.left--;
    const base = { sourceId: id, channelId: ch.id, title: ep.title, audioUrl: ep.audioUrl, attempts: (prev?.attempts ?? 0) + 1 };
    try {
      const t = await getPodcastTranscript(ep, { feedLanguage: feed.language, whisper: !hasRss });
      const sentences = toCorpusSentences(t.segments);
      if (sentences.length) {
        saveCorpusItem({ ...base, status: "ok", sentences });
        added++;
      } else {
        saveCorpusItem({ ...base, status: "skip", reason: "Transcript rỗng" });
        skipped++;
      }
    } catch (e) {
      const msg = (e as Error).message || "Lỗi không rõ";
      saveCorpusItem({ ...base, status: base.attempts >= MAX_ATTEMPTS ? "skip" : "failed", reason: msg });
      error = `${ep.title}: ${msg}`;
    }
  }
  return { added, skipped, error };
}

async function run(channelIds?: number[]): Promise<CorpusSummary> {
  const channels = channelIds ? channelIds.map((id) => getChannel(id)).filter((c): c is YtChannel => !!c?.corpus) : listCorpusChannels();
  const budget: Budget = { left: PER_RUN, whisper: WHISPER_PER_RUN, stop: false };
  const sum: CorpusSummary = { channels: channels.length, added: 0, skipped: 0, errors: 0 };
  for (const ch of channels) {
    if (budget.left <= 0 || budget.stop) break;
    try {
      const r = ch.kind === "podcast" ? await collectPodcast(ch, budget) : await collectYouTube(ch, budget);
      sum.added += r.added;
      sum.skipped += r.skipped;
      if (r.error) sum.errors++;
      setChannelCorpusState(ch.id, { checkedAt: Date.now(), error: r.error });
    } catch (e) {
      sum.errors++;
      const what = ch.kind === "podcast" ? "RSS của podcast" : "danh sách video";
      setChannelCorpusState(ch.id, { checkedAt: Date.now(), error: `Không lấy được ${what}: ${(e as Error).message}` });
    }
  }
  if (sum.channels) console.log(`[corpus] ${sum.channels} kênh · +${sum.added} video/tập · ${sum.skipped} bỏ qua · ${sum.errors} lỗi`);
  return sum;
}

/** Gom kho câu cho các kênh bật kho câu (hoặc chỉ các kênh chỉ định). Đang chạy thì chờ chung lượt đó */
export function runCorpus(channelIds?: number[]): Promise<CorpusSummary> {
  if (g.__corpusRunning) return g.__corpusRunning;
  const p = run(channelIds).finally(() => {
    g.__corpusRunning = undefined;
  });
  g.__corpusRunning = p;
  return p;
}
