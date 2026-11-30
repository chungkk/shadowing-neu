import { getCurrentUser } from "@/lib/auth";
import { hasUncachedSentences, translateSentences, translationEnabled } from "@/lib/translate";
import { body, fail } from "@/lib/api";
import { allow, clientIp, guestAiAllowed } from "@/lib/rate-limit";

// Giới hạn số lần gọi: khách 30 lần / 10 phút, đã đăng nhập 120 lần / 10 phút (chỉ tính khi cần gọi AI)
const WINDOW_MS = 10 * 60 * 1000;

/** POST { sentences: string[] } (tối đa 40 câu) → { translations: string[] } tiếng Việt, cùng thứ tự */
export async function POST(req: Request) {
  const b = await body<{ sentences: unknown[] }>(req);
  const sentences = Array.isArray(b.sentences) ? b.sentences.filter((s): s is string => typeof s === "string") : [];
  if (!sentences.length) return fail("Thiếu câu cần dịch");
  if (sentences.length > 40 || sentences.some((s) => s.length > 500)) return fail("Quá nhiều câu hoặc câu quá dài");

  // Nếu mọi câu đã có sẵn bản dịch hợp lệ trong SQLite → trả ngay, không trừ hạn mức
  if (hasUncachedSentences(sentences)) {
    if (!translationEnabled()) return fail("Server chưa cấu hình AI để dịch.", 503);
    const user = await getCurrentUser();
    if (!allow(user ? `tr:u:${user.id}` : `tr:ip:${await clientIp()}`, user ? 120 : 30, WINDOW_MS) || (!user && !guestAiAllowed("translate"))) {
      return fail("Dịch quá nhiều trong thời gian ngắn, thử lại sau ít phút.", 429);
    }
  }

  try {
    return Response.json({ translations: await translateSentences(sentences) });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
}
