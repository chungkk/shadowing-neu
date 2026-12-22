import { internalOrAdmin } from "@/lib/api";
import { runLessonAlign } from "@/lib/lesson-align";

/** POST → canh chữ theo audio cho các bài đang chờ (lib/lesson-align.ts). Trả ngay 202, việc chạy nền */
export async function POST(req: Request) {
  const denied = await internalOrAdmin(req);
  if (denied) return denied;
  void runLessonAlign().catch((e) => console.error("[align]", e));
  return Response.json({ started: true }, { status: 202 });
}
