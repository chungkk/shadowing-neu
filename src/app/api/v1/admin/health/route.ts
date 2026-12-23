import { apiAdmin } from "@/lib/api";
import { alignFailures } from "@/lib/db";
import { lastHealthReport, runHealthCheck } from "@/lib/health";

/** alignFailed: bài canh chữ bị lỗi, luôn đọc mới từ DB. GET → kết quả kiểm tra AI gần nhất (chưa kiểm tra lần nào: null) */
export async function GET() {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  return Response.json({ report: lastHealthReport(), alignFailed: alignFailures() });
}

/** POST → gọi thử mọi key / dịch vụ AI, chờ xong rồi trả kết quả (thường dưới 20 giây) */
export async function POST() {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  return Response.json({ report: await runHealthCheck(), alignFailed: alignFailures() });
}
