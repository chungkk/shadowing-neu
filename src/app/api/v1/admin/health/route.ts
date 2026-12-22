import { apiAdmin } from "@/lib/api";
import { lastHealthReport, runHealthCheck } from "@/lib/health";

/** GET → kết quả kiểm tra AI gần nhất (chưa kiểm tra lần nào: null) */
export async function GET() {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  return Response.json({ report: lastHealthReport() });
}

/** POST → gọi thử mọi key / dịch vụ AI, chờ xong rồi trả kết quả (thường dưới 20 giây) */
export async function POST() {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  return Response.json({ report: await runHealthCheck() });
}
