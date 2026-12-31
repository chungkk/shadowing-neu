import type { NextRequest } from "next/server";
import { fail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { clientIp } from "@/lib/crawl-guard";
import { searchLessons } from "@/lib/lesson-search";
import { contentAllowed } from "@/lib/rate-limit";

/**
 * GET /api/v1/lessons/search?q=auftauchen[&lemma=…][&not=<id bài đang mở>][&offset=20]
 * → { word, lessons, sentences, items: [{ lessonId, slug, title, level, idx, de, count, more: [{ idx, de }] }] }
 * Mỗi lần 20 bài (lessons = tổng số bài); more = các câu khác trong cùng bài.
 * Các bài công khai có từ này trong lời thoại, tính cả dạng chia và dạng tách ("tauchen … auf"). Không gọi AI, không cần đăng nhập.
 * lemma = dạng từ điển đã biết (bảng tra từ); không có thì tự đoán từ q.
 */
export async function GET(req: NextRequest) {
  if (!contentAllowed("search", await getCurrentUser(), clientIp(req))) return fail("Quá nhiều lượt tìm, thử lại sau ít phút.", 429);
  const p = req.nextUrl.searchParams;
  const q = (p.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return Response.json({ word: q, lessons: 0, sentences: 0, items: [] });
  const lemma = (p.get("lemma") ?? "").trim().slice(0, 80);
  return Response.json(await searchLessons(q, { lemma, not: Number(p.get("not")) || 0, offset: Math.max(0, Math.floor(Number(p.get("offset")) || 0)) }), { headers: { "Cache-Control": "public, max-age=300" } });
}
