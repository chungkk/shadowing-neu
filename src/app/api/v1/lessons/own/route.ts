import { apiUser } from "@/lib/api";
import { listOwnLessons } from "@/lib/db";

/** GET → { lessons } danh sách bài học riêng của người dùng đang đăng nhập */
export async function GET() {
  const user = await apiUser();
  if (user instanceof Response) return user;
  return Response.json({ lessons: listOwnLessons(user.id) });
}
