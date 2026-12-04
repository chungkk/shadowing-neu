import { apiUser, body, fail, str } from "@/lib/api";
import { AI_LIMIT_MSG, aiAllowed } from "@/lib/rate-limit";
import { translationEnabled } from "@/lib/translate";
import { runTroLy, type TroLyMode } from "@/lib/tro-ly";

/** Ảnh đã nén ở trình duyệt (JPEG/PNG/WebP) hoặc PDF; proxy của Next cắt body quá 10 MB nên giữ tổng dưới 9 MB */
const FILE_RE = /^data:(image\/(jpeg|png|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/;
const MAX_FILES = 4;
const MAX_TOTAL = 9 * 1024 * 1024;
const VALID_MODES = new Set<TroLyMode>(["letter", "ask", "write", "to_de", "cover_letter"]);

/**
 * Trợ lý giấy tờ (cần đăng nhập, tính vào hạn mức AI chung):
 * POST { mode: "letter", text?, files? }                                   → giải thích thư + gợi ý thư trả lời thủ tục
 * POST { mode: "ask", text }                                               → trả lời câu hỏi thủ tục theo cẩm nang
 * POST { mode: "write", text, recipientType?, tone? }                      → soạn 3 bản thư tiếng Đức (Trang trọng / Thân thiện / Ngắn gọn)
 * POST { mode: "to_de", text, context?: "letter_field" | "cv_details" }    → dịch đoạn lý do mẫu thư / mục CV sang tiếng Đức
 * POST { mode: "cover_letter", text, motivation?, cvSummary? }             → soạn 3 bản Anschreiben từ CV & tin tuyển dụng
 */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!aiAllowed(user)) return fail(AI_LIMIT_MSG, 429);
  if (!translationEnabled()) return fail("Server chưa cấu hình AI.", 503);

  const b = await body<{
    mode: string;
    text: string;
    files: unknown;
    recipientType?: string;
    tone?: string;
    context?: string;
    motivation?: string;
    cvSummary?: string;
  }>(req, MAX_TOTAL + 64 * 1024);

  const rawMode = str(b.mode) as TroLyMode;
  const mode: TroLyMode = VALID_MODES.has(rawMode) ? rawMode : "ask";
  const text = str(b.text).trim();

  const files = mode === "letter" && Array.isArray(b.files) ? b.files.filter((f): f is string => typeof f === "string") : [];
  if (files.length > MAX_FILES) return fail(`Tối đa ${MAX_FILES} trang mỗi lần.`);
  if (files.some((f) => !FILE_RE.test(f))) return fail("Chỉ nhận ảnh JPG, PNG, WebP hoặc tệp PDF.");
  if (files.reduce((n, f) => n + f.length, 0) > MAX_TOTAL) return fail("Tệp quá lớn, hãy chụp ít trang hơn hoặc dùng PDF nhỏ hơn.");

  if (!files.length) {
    const min =
      mode === "letter" ? 40 : mode === "cover_letter" ? 20 : mode === "write" ? 10 : mode === "to_de" ? 3 : 8;
    if (text.length < min) {
      return fail(
        mode === "letter"
          ? "Dán nội dung thư dài hơn một chút, hoặc tải ảnh/PDF của thư lên."
          : mode === "cover_letter"
            ? "Hãy dán tin tuyển dụng hoặc mô tả vị trí dài hơn (ít nhất 20 ký tự)."
            : mode === "write"
              ? "Hãy mô tả rõ hơn bạn muốn viết gì (ít nhất 10 ký tự)."
              : mode === "to_de"
                ? "Nội dung cần dịch quá ngắn."
                : "Câu hỏi quá ngắn.",
      );
    }
  }

  const maxLen = mode === "to_de" ? 800 : mode === "write" ? 1500 : mode === "cover_letter" ? 8000 : 12_000;
  if (text.length > maxLen) return fail(`Nội dung tối đa ${maxLen.toLocaleString("vi-VN")} ký tự.`);

  const context = b.context === "cv_details" ? "cv_details" : "letter_field";
  const recipientType = str(b.recipientType).trim().slice(0, 80);
  const tone = str(b.tone).trim().slice(0, 40);
  const motivation = str(b.motivation).trim().slice(0, 3000);
  const cvSummary = str(b.cvSummary).trim().slice(0, 3000);

  try {
    return Response.json(
      await runTroLy(mode, text, files, { recipientType, tone, context, motivation, cvSummary }),
    );
  } catch (e) {
    return fail((e as Error).message || "AI đang bận, thử lại sau.", 502);
  }
}
