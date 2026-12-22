import { runAutoPost } from "@/lib/auto-post";
import { runCorpus } from "@/lib/corpus";
import { internalOrAdmin } from "@/lib/api";

/**
 * POST → kiểm tra các kênh bật "Tự động đăng" và tạo bài cho video mới (lib/auto-post.ts).
 * Bộ hẹn giờ trong instrumentation.ts gọi kèm header x-auto-post-token (mã ngẫu nhiên tạo lúc khởi động, chỉ tiến trình này biết);
 * admin đăng nhập cũng gọi được. Trả ngay 202, việc chạy nền. Xong thì gom kho câu (lib/corpus.ts) — chạy nối tiếp
 * để hai việc không cùng lúc gọi YouTube.
 */
export async function POST(req: Request) {
  const denied = await internalOrAdmin(req);
  if (denied) return denied;
  void runAutoPost()
    .catch((e) => console.error("[auto-post]", e))
    .then(() => runCorpus())
    .catch((e) => console.error("[corpus]", e));
  return Response.json({ started: true }, { status: 202 });
}
