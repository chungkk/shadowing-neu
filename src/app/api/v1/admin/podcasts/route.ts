import { apiAdmin } from "@/lib/api";
import { listChannels } from "@/lib/db";

/** GET → các kênh podcast đã lưu (admin) cho app: chọn kênh rồi đăng bài từ tập trong RSS */
export async function GET() {
  const admin = await apiAdmin();
  if (admin instanceof Response) return admin;
  const channels = listChannels()
    .filter((c) => c.kind === "podcast" && c.feedUrl)
    .map((c) => ({ id: c.id, title: c.title, avatar: c.avatar || null }));
  return Response.json({ channels });
}
