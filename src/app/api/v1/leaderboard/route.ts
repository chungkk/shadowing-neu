import { fail } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { getLeaderboard } from "@/lib/db";
import { allow, clientIp } from "@/lib/rate-limit";

/** GET → bảng xếp hạng điểm + hạng của người đang đăng nhập (khách vẫn xem được danh sách top) */
export async function GET() {
  const user = await getCurrentUser();
  if (!user && !allow(`lb:ip:${await clientIp()}`, 120, 60_000)) {
    return fail("Thử lại sau ít phút.", 429);
  }
  return Response.json(getLeaderboard(user?.id ?? 0));
}
