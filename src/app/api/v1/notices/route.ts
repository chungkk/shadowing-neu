import type { NextRequest } from "next/server";
import { apiUser, body } from "@/lib/api";
import { markNotices, getNoticeState } from "@/lib/notice-state";
import { noticesFor, sqliteTime } from "@/lib/notifications";

/**
 * Hộp thư thông báo của chuông — dùng chung web + app để số chưa đọc khớp nhau.
 * GET [?lang=de] → { notices, seen, read }
 * POST { seen?: string[], read?: string[] | "all" } → { seen, read } (chỉ thêm, không bỏ)
 */
export async function GET(req: NextRequest) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const lang = req.nextUrl.searchParams.get("lang") === "de" ? "de" : "vi";
  const notices = noticesFor({ name: user.name, createdAt: sqliteTime(user.createdAt) }, lang);
  return Response.json({ notices, ...getNoticeState(user.id) });
}

export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const b = await body<{ seen: unknown; read: unknown }>(req, 16 * 1024);
  const valid = new Set(noticesFor({ name: user.name, createdAt: sqliteTime(user.createdAt) }).map((n) => n.id));
  // + nhắc "Ôn N từ đến hạn" của chuông web: mỗi ngày 1 id (review:YYYY-MM-DD) → đọc rồi thì hết chấm đỏ tới hôm sau
  const ok = (x: unknown): x is string => typeof x === "string" && (valid.has(x) || /^review:\d{4}-\d{2}-\d{2}$/.test(x));
  const ids = (v: unknown) => (v === "all" ? [...valid] : Array.isArray(v) ? [...new Set(v.filter(ok))] : []);
  return Response.json(markNotices(user.id, ids(b.seen), ids(b.read)));
}
