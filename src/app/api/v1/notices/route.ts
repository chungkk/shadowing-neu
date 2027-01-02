import type { NextRequest } from "next/server";
import { apiUser, body } from "@/lib/api";
import { markNotices, getNoticeState } from "@/lib/notice-state";
import { readyOwnLessons } from "@/lib/lesson-adding";
import { noticesFor, ownLessonNotice, sqliteTime } from "@/lib/notifications";
import { lessonPath } from "@/lib/slug";

const OWN_DAYS = 14;
const ownNotices = (userId: number, lang: "vi" | "de" = "vi") =>
  readyOwnLessons(userId, Date.now() - OWN_DAYS * 86_400_000).map((l) => ownLessonNotice(l, lessonPath(l.slug), lang));

/**
 * Hộp thư thông báo của chuông — dùng chung web + app để số chưa đọc khớp nhau.
 * GET [?lang=de] → { notices, seen, read, deleted } (notices đã bỏ thư người học xoá, nên app bản cũ cũng không thấy)
 * POST { seen?: string[], read?: string[] | "all", deleted?: string[], restored?: string[] } → { seen, read, deleted }
 * seen / read chỉ thêm, không bỏ; restored: hoàn tác xoá
 */
export async function GET(req: NextRequest) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const lang = req.nextUrl.searchParams.get("lang") === "de" ? "de" : "vi";
  const state = getNoticeState(user.id);
  const gone = new Set(state.deleted);
  const notices = [...ownNotices(user.id, lang), ...noticesFor({ name: user.name, createdAt: sqliteTime(user.createdAt) }, lang)]
    .filter((n) => !gone.has(n.id))
    .sort((a, b) => b.at - a.at);
  return Response.json({ notices, ...state });
}

export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const b = await body<{ seen: unknown; read: unknown; deleted: unknown; restored: unknown }>(req, 16 * 1024);
  const valid = new Set([...ownNotices(user.id), ...noticesFor({ name: user.name, createdAt: sqliteTime(user.createdAt) })].map((n) => n.id));
  // + thư mỗi ngày 1 id do máy người học tự thêm: "Ôn N từ đến hạn" của web (review:YYYY-MM-DD), "Hôm nay bạn đã học" của app (today:…)
  // → đọc hay xoá rồi thì hôm sau mới hiện lại
  const ok = (x: unknown): x is string => typeof x === "string" && (valid.has(x) || /^(review|today):\d{4}-\d{2}-\d{2}$/.test(x));
  const list = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter(ok))] : []);
  const ids = (v: unknown) => (v === "all" ? [...valid] : list(v));
  return Response.json(markNotices(user.id, { seen: ids(b.seen), read: ids(b.read), deleted: list(b.deleted), restored: list(b.restored) }));
}
