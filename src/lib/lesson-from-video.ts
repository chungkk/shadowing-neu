import "server-only";
import { createLesson, type Level } from "./db";
import { getSavedTranscript, getYouTubeTranscript } from "./youtube";
import { prewarmPhrases } from "./phrases";
import { fillChannelNow } from "./channels";

/**
 * Tạo bài học từ 1 video YouTube — dùng chung cho nút "Thêm bài" (POST /api/v1/lessons) và bộ tự động đăng bài (lib/auto-post.ts).
 * Phụ đề: bản đã lưu → không có thì lấy phụ đề YouTube tiếng Đức, `whisper` = cho phép tạo bằng Whisper khi video không có.
 * Lỗi lấy phụ đề → ném Error (thông điệp tiếng Việt). Người gọi tự kiểm tra video đã có bài chưa.
 */
export async function createLessonFromVideo(v: {
  videoId: string;
  title: string;
  level: Level;
  description?: string;
  published: boolean;
  dictation: boolean;
  whisper: boolean;
  background?: boolean; // gọi ngoài request (bộ tự đăng chạy nền)
}): Promise<number> {
  const background = !!v.background;
  let segments = (await getSavedTranscript(v.videoId, { background }))?.segments;
  if (!segments?.length) segments = (await getYouTubeTranscript(v.videoId, undefined, { whisper: v.whisper, background })).segments;
  if (!segments.length) throw new Error("Video không có phụ đề");

  const id = createLesson({
    title: v.title,
    videoId: v.videoId,
    description: v.description ?? "",
    level: v.level,
    published: v.published,
    dictation: v.dictation,
    segments,
  });
  prewarmPhrases(segments); // phân tích sẵn cụm từ → mở bài là có tô sáng ngay
  await fillChannelNow(v.videoId); // có kênh ngay → thư viện xếp đúng nhóm kênh, không rơi vào "Kênh khác"
  return id;
}
