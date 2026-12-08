import "server-only";
import { createLesson, type Level } from "./db";
import { getPodcastTranscript, type PodcastEpisode, type PodcastFeed } from "./podcast";
import { prewarmPhrases } from "./phrases";

/**
 * Tạo bài học từ 1 tập podcast — dùng chung cho nút "Thêm bài" ở trang kênh podcast (POST /api/v1/lessons)
 * và bộ tự động đăng bài (lib/auto-post.ts). Giống createLessonFromVideo: lỗi phụ đề → ném Error (tiếng Việt),
 * người gọi tự kiểm tra tập đã có bài chưa.
 */
export async function createLessonFromEpisode(v: {
  feed: PodcastFeed;
  episode: PodcastEpisode;
  title?: string;
  level: Level;
  description?: string;
  published: boolean;
  dictation: boolean;
  whisper: boolean;
}): Promise<number> {
  const { feed, episode: ep } = v;
  const t = await getPodcastTranscript(ep, { feedLanguage: feed.language, whisper: v.whisper });
  if (!t.segments.length) throw new Error("Tập này không có phụ đề");
  const id = createLesson({
    title: (v.title ?? ep.title).trim().slice(0, 200) || ep.title,
    videoId: t.videoId,
    description: v.description ?? "",
    level: v.level,
    published: v.published,
    dictation: v.dictation,
    segments: t.segments,
    podcast: {
      audioUrl: ep.audioUrl,
      coverUrl: ep.image || feed.image || null,
      sourceUrl: ep.link || feed.link || null,
      feedUrl: feed.feedUrl,
      episodeGuid: ep.guid,
      channel: feed.title.slice(0, 120) || null,
      channelUrl: feed.link || null,
    },
  });
  prewarmPhrases(t.segments);
  return id;
}
