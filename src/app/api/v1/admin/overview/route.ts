import { adminActivityDays, adminDashboardStats } from "@/lib/db";
import { apiAdmin } from "@/lib/api";

/** GET → số liệu Bảng điều khiển (admin) cho app: KPI + lượt học 14 ngày gần nhất (giống /admin trên web) */
export async function GET() {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  const now = Date.now();
  return Response.json({ stats: adminDashboardStats(now), days: adminActivityDays(14, now) });
}
