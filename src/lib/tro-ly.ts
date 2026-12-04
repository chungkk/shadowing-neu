import "server-only";
import { articleContext, searchCamNang } from "./cam-nang-search";
import { chatJson } from "./translate";

/** Trợ lý giấy tờ: giải thích thư cơ quan Đức hoặc trả lời câu hỏi thủ tục, chỉ dựa trên bài cẩm nang liên quan */

export type LetterResult = {
  sender: string;
  docType: string;
  summary: string;
  deadline: string;
  urgency: "cao" | "trung bình" | "thấp";
  actions: string[];
  terms: { de: string; vi: string }[];
};
export type AskResult = { answer: string; points: string[]; unsure: boolean };

const isStrArr = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === "string");

const isLetter = (x: unknown): x is LetterResult => {
  const o = x as Partial<LetterResult>;
  return (
    !!o &&
    typeof o.summary === "string" &&
    o.summary.trim().length > 0 &&
    typeof o.sender === "string" &&
    typeof o.docType === "string" &&
    typeof o.deadline === "string" &&
    isStrArr(o.actions) &&
    Array.isArray(o.terms)
  );
};
const isAsk = (x: unknown): x is AskResult => {
  const o = x as Partial<AskResult>;
  return !!o && typeof o.answer === "string" && o.answer.trim().length > 0 && isStrArr(o.points);
};

const GUARD =
  "Chỉ dùng thông tin trong văn bản người dùng gửi và trong TÀI LIỆU HalloVN bên dưới; không bịa số tiền, thời hạn, điều luật. " +
  "Nếu tài liệu không đủ để chắc chắn, nói rõ và khuyên hỏi Ausländerbehörde/cơ quan gửi thư hoặc Migrationsberatung (MBE). " +
  "Đây là thông tin chung, không phải tư vấn pháp lý. Viết tiếng Việt dễ hiểu, câu ngắn, giữ nguyên thuật ngữ tiếng Đức quan trọng trong ngoặc.";

export type TroLyMode = "letter" | "ask";
export type TroLyRelated = { id: string; title: string };
export type TroLyOutput =
  | { mode: "letter"; result: LetterResult; related: TroLyRelated[] }
  | { mode: "ask"; result: AskResult; related: TroLyRelated[] };

/** Ném lỗi khi mọi nhà cung cấp AI đều thất bại */
export async function runTroLy(mode: TroLyMode, text: string): Promise<TroLyOutput> {
  const related = searchCamNang(text, 3);
  const docs = related.length ? related.map((a) => articleContext(a)).join("\n\n---\n\n") : "(Không tìm thấy bài liên quan.)";
  const relatedOut = related.map((a) => ({ id: a.id, title: a.title }));

  if (mode === "letter") {
    const r = await chatJson<LetterResult>(
      "Bạn là trợ lý giấy tờ của HalloVN, giúp người Việt ở Đức hiểu thư của cơ quan, công ty, chủ nhà. " +
        GUARD +
        ' Trả về JSON: {"sender": "ai gửi (tên cơ quan/công ty, hoặc \\"Không rõ\\")", "docType": "loại thư, vd Bescheid, Mahnung, Anhörung, Einladung", ' +
        '"summary": "3–5 câu: thư nói gì, yêu cầu gì", "deadline": "hạn trả lời/nộp/đóng tiền ghi trong thư, hoặc \\"Không ghi hạn\\"", ' +
        '"urgency": "cao|trung bình|thấp", "actions": ["việc cần làm theo thứ tự"], "terms": [{"de": "thuật ngữ Đức trong thư", "vi": "nghĩa"}] (tối đa 8)}.' +
        "\n\nTÀI LIỆU HalloVN:\n" +
        docs,
      { letter: text },
      isLetter,
      { prefer: "large", timeoutMs: 60_000 },
    );
    const urgency = (["cao", "trung bình", "thấp"] as const).includes(r.urgency) ? r.urgency : "trung bình";
    return {
      mode,
      result: {
        sender: r.sender,
        docType: r.docType,
        summary: r.summary,
        deadline: r.deadline,
        urgency,
        actions: r.actions.slice(0, 8),
        terms: r.terms
          .filter((t): t is { de: string; vi: string } => typeof t?.de === "string" && typeof t?.vi === "string")
          .slice(0, 8),
      },
      related: relatedOut,
    };
  }

  const r = await chatJson<AskResult>(
    "Bạn là trợ lý thủ tục của HalloVN cho người Việt ở Đức. " +
      GUARD +
      ' Trả về JSON: {"answer": "trả lời trực tiếp 2–5 câu", "points": ["các ý/bước chính, mỗi ý kèm điều luật nếu tài liệu có"], "unsure": true|false (true nếu tài liệu không đủ)}.' +
      "\n\nTÀI LIỆU HalloVN:\n" +
      docs,
    { question: text },
    isAsk,
    { prefer: "large", timeoutMs: 60_000 },
  );
  return {
    mode,
    result: { answer: r.answer, points: r.points.slice(0, 8), unsure: r.unsure === true || related.length === 0 },
    related: relatedOut,
  };
}
