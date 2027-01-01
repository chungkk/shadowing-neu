import { internalOrAdmin } from "@/lib/api";
import { retryAlignFailures } from "@/lib/db";
import { runLessonAlign } from "@/lib/lesson-align";
import { requestPolish } from "@/lib/lesson-polish";
import { runOwnLessons } from "@/lib/own-lesson";

/** POST[?retry=1|?polish=<id bài>] → canh chữ theo audio cho các bài đang chờ (lib/lesson-align.ts); retry: cả bài đã lỗi hết lượt; polish: nhiều máy nghe lại bài này rồi canh lại. Trả ngay 202, việc chạy nền */
export async function POST(req: Request) {
  const denied = await internalOrAdmin(req);
  if (denied) return denied;
  const params = new URL(req.url).searchParams;
  if (params.get("retry") === "1") retryAlignFailures();
  const polish = Number(params.get("polish"));
  if (Number.isInteger(polish) && polish > 0) requestPolish(polish);
  void runOwnLessons().catch((e) => console.error("[own-lesson]", e)); // bài riêng còn dở khi server khởi động lại
  void runLessonAlign().catch((e) => console.error("[align]", e));
  return Response.json({ started: true }, { status: 202 });
}
