import { apiUser, fail } from "@/lib/api";
import { allow } from "@/lib/rate-limit";
import { canCreateSpeech, germanSpeech, hasSpeech, TTS_MAX_CHARS, ttsEnabled } from "@/lib/tts";

// Tạo giọng mới tốn tiền API: 300 câu mới / 10 phút mỗi tài khoản (câu đã có file thì không tính)
const WINDOW_MS = 10 * 60 * 1000;
// Thêm trần mỗi ngày cho từng tài khoản và cho cả server, để một script chạy liên tục không đốt tiền. Hết trần → app đọc bằng giọng của máy
const DAY_MS = 24 * 60 * 60 * 1000;
const newSpeechAllowed = (userId: number) =>
  allow(`tts:u:${userId}`, 300, WINDOW_MS) && allow(`tts:day:u:${userId}`, 1000, DAY_MS) && allow("tts:day:all", 5000, DAY_MS);

/**
 * GET ?text=… → mp3 câu / từ tiếng Đức đọc bằng giọng neural tự nhiên.
 * Server chưa cấu hình (503) hoặc lỗi → app tự lùi về giọng có sẵn của máy.
 */
export async function GET(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!ttsEnabled()) return fail("Server chưa cấu hình giọng đọc.", 503);

  const text = (new URL(req.url).searchParams.get("text") ?? "").replace(/\s+/g, " ").trim();
  if (!text) return fail("Thiếu câu cần đọc");
  if (text.length > TTS_MAX_CHARS) return fail("Câu quá dài", 413);
  const saved = await hasSpeech(text);
  // Không dùng 401 / 503: app và web hiểu là tắt hẳn giọng neural
  if (!saved && !canCreateSpeech(text)) return fail("Từ ngắn: đọc bằng giọng của máy.", 404);
  if (!saved && !newSpeechAllowed(user.id)) return fail("Nghe quá nhiều câu mới, thử lại sau ít phút.", 429);

  try {
    return new Response(new Uint8Array(await germanSpeech(text)), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, max-age=31536000, immutable" },
    });
  } catch (e) {
    console.error("[tts]", (e as Error).message);
    return fail("Chưa tạo được giọng đọc lúc này.", 502);
  }
}
