import { internalOrAdmin } from "@/lib/api";
import { retryAlignFailures } from "@/lib/db";
import { runLessonAlign } from "@/lib/lesson-align";

/** POST[?retry=1] → canh chữ theo audio cho các bài đang chờ (lib/lesson-align.ts); retry: cả bài đã lỗi hết lượt. Trả ngay 202, việc chạy nền */
export async function POST(req: Request) {
  const denied = await internalOrAdmin(req);
  if (denied) return denied;
  if (new URL(req.url).searchParams.get("retry") === "1") retryAlignFailures();
  void runLessonAlign().catch((e) => console.error("[align]", e));
  return Response.json({ started: true }, { status: 202 });
}
