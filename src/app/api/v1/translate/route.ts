import { getCurrentUser } from "@/lib/auth";
import { hasUncachedSentences, savedTranslations, translateSentences, translationEnabled } from "@/lib/translate";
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
    // Không gọi AI được (chưa cấu hình / hết lượt) mà câu nào cũng còn bản cũ trong kho → dùng bản cũ
    const saved = savedTranslations(sentences);
    const useSaved = sentences.every((s, i) => saved[i] || !s.trim());
    if (!translationEnabled()) return useSaved ? Response.json({ translations: saved }) : fail("Server chưa cấu hình AI để dịch.", 503);
    const user = await getCurrentUser();
    if (!allow(user ? `tr:u:${user.id}` : `tr:ip:${await clientIp()}`, user ? 120 : 30, WINDOW_MS) || (!user && !guestAiAllowed("translate"))) {
      if (useSaved) return Response.json({ translations: saved });
      return fail("Dịch quá nhiều trong thời gian ngắn, thử lại sau ít phút.", 429);
    }
  }

  try {
    return Response.json({ translations: await translateSentences(sentences, true) });
  } catch (e) {
    return fail((e as Error).message, 502);
  }
}
