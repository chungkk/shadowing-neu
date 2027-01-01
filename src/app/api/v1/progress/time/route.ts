import type { NextRequest } from "next/server";
import { canStudySource } from "@/lib/access";
import { addStudyTime, getStudyTime } from "@/lib/db";
import { apiUser, body, fail, str } from "@/lib/api";

/** Thời gian học từng bài của người đang đăng nhập (cộng dồn, giữ nguyên khi "Học lại từ đầu"). */
const SOURCE_RE = /^\/lesson\/\d{1,12}$/;
const MAX_ADD = 600; // giây mỗi lần gửi — client gửi ~30 giây / lần

/** GET ?source=… → { seconds } */
export async function GET(req: NextRequest) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  return Response.json({ seconds: getStudyTime(user.id, req.nextUrl.searchParams.get("source") ?? "") });
}

/** POST { source, seconds } → cộng thêm → { seconds } (tổng mới) */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const b = await body<{ source: string; seconds: number }>(req);
  const source = str(b.source);
  if (!SOURCE_RE.test(source) || !canStudySource(user, source)) return fail("source không hợp lệ");
  if (!Number.isInteger(b.seconds) || b.seconds! < 1 || b.seconds! > MAX_ADD) return fail("Thời gian không hợp lệ");
  return Response.json({ seconds: addStudyTime(user.id, source, b.seconds!) });
}
