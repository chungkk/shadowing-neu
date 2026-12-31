import { BUILD } from "@/lib/nav-signal";

/** GET → mã bản đang chạy. KeepWarm gọi khi người dùng quay lại sau lúc để không: vừa mở lại kết nối, vừa biết có bản mới chưa. */
export function GET() {
  return Response.json({ build: BUILD }, { headers: { "Cache-Control": "no-store" } });
}
