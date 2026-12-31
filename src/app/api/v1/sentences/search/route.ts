import type { NextRequest } from "next/server";
import { fail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { clientIp } from "@/lib/crawl-guard";
import { searchSentences } from "@/lib/lesson-search";
import { contentAllowed } from "@/lib/rate-limit";

/**
 * GET /api/v1/sentences/search?q=auftauchen[&offset=20]
 * → { word, sources, sentences, items } — trang /tra-cau: câu có từ / cụm từ trong bài học lẫn kho câu (lib/lesson-search.ts).
 * items: { type: "lesson", lessonId, slug, title, level, idx, start, end, from, until, de, count, more: [{ idx, start, end, from, until, de }] }
 *      | { type: "youtube" | "podcast", sourceId, title, channel, audioUrl, start, end, from, until, de, count, more: [{ start, end, from, until, de }] }
 * from / until: đoạn cần phát để nghe riêng câu đó (đệm sẵn, không lẫn câu kế bên). Mỗi lần 20 nguồn; `de` bọc **…** quanh chỗ khớp. Không gọi AI, không cần đăng nhập.
 */
export async function GET(req: NextRequest) {
  if (!contentAllowed("search", await getCurrentUser(), clientIp(req))) return fail("Quá nhiều lượt tìm, thử lại sau ít phút.", 429);
  const p = req.nextUrl.searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return Response.json({ word: q, sources: 0, sentences: 0, items: [] });
  const offset = Math.max(0, Math.floor(Number(p.get("offset")) || 0));
  return Response.json(await searchSentences(q, { offset }), { headers: { "Cache-Control": "public, max-age=300" } });
}
