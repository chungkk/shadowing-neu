import { internalOrAdmin } from "@/lib/api";
import { runLessonTranslate } from "@/lib/lesson-translate";

/** POST → dịch sẵn + soát bản dịch các bài mới (lib/lesson-translate.ts). Trả ngay 202, việc chạy nền */
export async function POST(req: Request) {
  const denied = await internalOrAdmin(req);
  if (denied) return denied;
  void runLessonTranslate().catch((e) => console.error("[lesson-translate]", e));
  return Response.json({ started: true }, { status: 202 });
}
