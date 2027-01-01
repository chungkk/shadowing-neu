import { recordShadowSentence } from "@/lib/db";
import { canStudySource } from "@/lib/access";
import { apiUser, body, fail, str } from "@/lib/api";
import { SHADOW_MIN_DURATION_MS } from "@/lib/milestones";
import { allow } from "@/lib/rate-limit";

const SOURCE_RE = /^\/(lesson|watch)\/[\w-]{1,64}$/;
const tzOf = (v: unknown) => (Number.isFinite(Number(v)) && Math.abs(Number(v)) <= 840 ? Number(v) : 0);

/**
 * POST { source, idx, durationMs, tz? } → ghi nhận 1 câu đã nói theo Shadowing (≥ 1,5 giây).
 * Đủ ≥ 3 câu khác nhau trong cùng ngày địa phương → tính là ngày có học tiếng Đức, giữ chuỗi ngày.
 */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!allow(`shadow:u:${user.id}`, 600, 10 * 60 * 1000)) return fail("Quá nhiều lượt trong thời gian ngắn, thử lại sau ít phút.", 429);
  const b = await body<{ source?: string; idx?: number; durationMs?: number; tz?: number }>(req);
  const source = str(b.source);
  if (!SOURCE_RE.test(source) || (source.startsWith("/lesson/") && !canStudySource(user, source))) return fail("source không hợp lệ");
  if (typeof b.idx !== "number" || !Number.isInteger(b.idx) || b.idx < 0 || b.idx >= 10000) return fail("idx không hợp lệ");
  if (typeof b.durationMs !== "number" || !Number.isFinite(b.durationMs) || b.durationMs < SHADOW_MIN_DURATION_MS) {
    return fail("Bản ghi âm quá ngắn");
  }
  return Response.json(recordShadowSentence(user.id, source, b.idx, Math.round(b.durationMs), tzOf(b.tz)));
}
