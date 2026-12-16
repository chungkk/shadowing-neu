import { listFeedback } from "@/lib/db";
import { apiAdmin } from "@/lib/api";

/** GET → 300 góp ý / báo lỗi mới nhất (admin), app tự lọc theo trạng thái / loại như /admin/feedback */
export async function GET() {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  return Response.json({ feedback: listFeedback(300) });
}
