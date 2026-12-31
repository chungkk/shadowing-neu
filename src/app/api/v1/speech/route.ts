import { apiUser, fail } from "@/lib/api";
import { allow } from "@/lib/rate-limit";
import { listenSpeech } from "@/lib/speech-listen";
import { tinyAsrEnabled, tinyTranscribe } from "@/lib/tinyasr";
import { transcribeAudio, whisperEnabled } from "@/lib/whisper";

// Bản ghi 1 câu Shadowing chỉ vài giây (m4a ~30–100 KB) — chặn file lớn bất thường
const MAX_BYTES = 3 * 1024 * 1024;
const MIN_BYTES = 1000;
// Whisper miễn phí có hạn mức theo giờ, TinyASR tốn CPU của server: 150 câu / 10 phút mỗi tài khoản là thừa cho người học thật
const WINDOW_MS = 10 * 60 * 1000;

const MAX_TARGET = 1000;

/**
 * POST multipart { file, target? } → { text }: nghe bản ghi câu Shadowing của người học (tiếng Đức, TinyASR + Whisper)
 * để app so với câu gốc — chấm % và tô từ nói sai / thiếu. `target` = câu gốc, để biết khi nào cần nghe lại bằng Whisper
 * (lib/speech-listen.ts). Không lưu bản ghi trên server.
 */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!whisperEnabled() && !tinyAsrEnabled()) return fail("Server chưa bật nhận dạng giọng nói.", 503);
  if (Number(req.headers.get("content-length") || 0) > MAX_BYTES) return fail("Bản ghi quá dài", 413);
  if (!allow(`speech:u:${user.id}`, 150, WINDOW_MS)) return fail("Bạn chấm quá nhiều câu, thử lại sau ít phút.", 429);

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof Blob)) return fail("Thiếu file ghi âm");
  if (file.size > MAX_BYTES) return fail("Bản ghi quá dài", 413);
  if (file.size < MIN_BYTES) return fail("Bản ghi quá ngắn");

  try {
    const name = file instanceof File && file.name ? file.name : "recording.m4a";
    const whisper = async () => {
      const { segments } = await transcribeAudio(file, name, 0, { words: false, quick: true });
      return segments.map((s) => s.text).join(" ").replace(/\s+/g, " ").trim();
    };
    const target = form?.get("target");
    const text = await listenSpeech(
      typeof target === "string" ? target.slice(0, MAX_TARGET).trim() : "",
      tinyAsrEnabled() ? () => tinyTranscribe(file) : null,
      whisperEnabled() ? whisper : null,
    );
    return Response.json({ text });
  } catch {
    return fail("Chưa chấm được lúc này, bạn thử lại sau ít phút nhé.", 502);
  }
}
