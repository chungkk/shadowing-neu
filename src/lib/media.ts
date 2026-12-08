/**
 * Nguồn phát của bài học: video YouTube hoặc tập podcast (audio).
 * Bài podcast lưu video_id = "pod:<12 ký tự hex>" (băm từ guid / link audio) để mọi chỗ đang khoá theo videoId
 * (cache phụ đề, chống tạo trùng bài, tiến độ khách…) dùng chung được. Dùng được cả ở client lẫn server.
 */

export const PODCAST_PREFIX = "pod:";

export const isPodcastId = (videoId: string | null | undefined): boolean => !!videoId && videoId.startsWith(PODCAST_PREFIX);

/** Ảnh mặc định của bài podcast chưa có ảnh bìa */
export const PODCAST_FALLBACK_THUMB = "/mascot.svg";

type ThumbSize = "mq" | "hq";

/** Ảnh đại diện bài học: ảnh bìa podcast → ảnh mặc định (podcast không có ảnh) → ảnh YouTube */
export function lessonThumb(l: { videoId: string; coverUrl?: string | null }, size: ThumbSize = "mq"): string {
  if (l.coverUrl) return l.coverUrl;
  if (isPodcastId(l.videoId)) return PODCAST_FALLBACK_THUMB;
  return `https://i.ytimg.com/vi/${l.videoId}/${size}default.jpg`;
}

/** Link mở nguồn gốc (trang tập podcast / file audio / video YouTube) */
export function lessonSourceHref(l: { videoId: string; sourceUrl?: string | null; audioUrl?: string | null }): string {
  if (isPodcastId(l.videoId)) return l.sourceUrl || l.audioUrl || "";
  return `https://www.youtube.com/watch?v=${l.videoId}`;
}

/** Tên nút mở trang kênh: kênh YouTube → "YouTube", kênh podcast (trang web từ RSS) → "Trang web" */
export const channelLinkLabel = (url: string | null | undefined) => (url && /(^|\.)(youtube\.com|youtu\.be)\//i.test(url.replace(/^https?:\/\//, "")) ? "YouTube" : "Trang web");
