import { apiUser, body, fail, str } from "@/lib/api";
import { AI_LIMIT_MSG, aiAllowed } from "@/lib/rate-limit";
import { translationEnabled } from "@/lib/translate";
import { runTroLy } from "@/lib/tro-ly";

/**
 * Trợ lý giấy tờ (cần đăng nhập, tính vào hạn mức AI chung):
 * POST { mode: "letter", text } → giải thích thư của cơ quan Đức bằng tiếng Việt
 * POST { mode: "ask", text }    → trả lời câu hỏi thủ tục, chỉ dựa trên bài cẩm nang liên quan
 * Trả kèm `related`: các bài cẩm nang dùng làm căn cứ.
 */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!aiAllowed(user)) return fail(AI_LIMIT_MSG, 429);
  if (!translationEnabled()) return fail("Server chưa cấu hình AI.", 503);

  const b = await body<{ mode: string; text: string }>(req, 64 * 1024);
  const mode = str(b.mode) === "letter" ? "letter" : "ask";
  const text = str(b.text).trim();
  if (text.length < (mode === "letter" ? 40 : 8)) {
    return fail(mode === "letter" ? "Dán nội dung thư dài hơn một chút để AI hiểu được." : "Câu hỏi quá ngắn.");
  }
  if (text.length > 12_000) return fail("Nội dung tối đa 12.000 ký tự.");

  try {
    return Response.json(await runTroLy(mode, text));
  } catch (e) {
    return fail((e as Error).message || "AI đang bận, thử lại sau.", 502);
  }
}
