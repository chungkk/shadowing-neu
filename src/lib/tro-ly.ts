import "server-only";
import { articleContext, faqContext, searchCamNang, searchCuratedFaqs } from "./cam-nang-search";
import { getLetterTemplateMeta, listLetterTemplateMetas, maskPiiForAi, templatesForCamNangArticle } from "./mau-thu";
import { chatJson } from "./translate";

/**
 * Trợ lý giấy tờ HalloVN:
 * - letter:       giải thích thư cơ quan Đức (ảnh/PDF tối đa 4 trang hoặc dán chữ), trả kèm consequence & suggestedReply thủ tục
 * - ask:          trả lời câu hỏi thủ tục, chỉ dựa trên bài cẩm nang liên quan
 * - write:        soạn 3 phiên bản thư tiếng Đức (Trang trọng / Thân thiện / Ngắn gọn) từ mô tả tiếng Việt (đã che PII)
 * - to_de:        dịch nhanh đoạn lý do trong mẫu thư hoặc gạch đầu dòng kinh nghiệm CV sang tiếng Đức chuẩn
 * - cover_letter: soạn 3 phiên bản Anschreiben (Trang trọng / Nêu động lực / Ngắn gọn) từ CV + tin tuyển dụng
 */

export type SuggestedReply = {
  subject: string;
  german: string;
  vietnamese: string;
  deliveryTip: string;
};

export type LetterResult = {
  sender: string;
  docType: string;
  summary: string;
  deadline: string;
  /** Ngày hạn dạng YYYY-MM-DD nếu thư ghi rõ ngày, ngược lại "" */
  deadlineDate: string;
  urgency: "cao" | "trung bình" | "thấp";
  actions: string[];
  documents: string[];
  /** Hậu quả nếu chậm hạn hoặc bỏ qua thư ("" nếu không có) */
  consequence: string;
  terms: { de: string; vi: string }[];
  /** Thư trả lời thủ tục gợi ý (null nếu là Bescheid / Mahnbescheid cần khiếu nại pháp lý) */
  suggestedReply: SuggestedReply | null;
};

export type AskResult = { answer: string; points: string[]; unsure: boolean };

export type WriteVersion = {
  id: "sachlich" | "freundlich" | "kurz";
  label: string;
  subject: string;
  /** Phần thân thư từ lời chào (Sehr geehrte...) tới câu kết trước chữ ký — để trình duyệt ghép DIN 5008 cục bộ */
  germanBody: string;
  vietnamese: string;
};

export type WriteResult = {
  refused: boolean;
  reason: string;
  subject: string;
  german: string;
  vietnamese: string;
  notes: string[];
  versions: WriteVersion[];
};

export type ToDeResult = {
  german: string;
};

export type CoverLetterVersion = {
  focus: "sachlich" | "persoenlich" | "kurz";
  label: string;
  subject: string;
  salutation: string;
  bodyParagraphs: string[];
  vietnamese: string;
};

export type CoverLetterResult = {
  versions: CoverLetterVersion[];
};

export type TroLyOptions = {
  recipientType?: string;
  tone?: string;
  context?: "letter_field" | "cv_details";
  motivation?: string;
  cvSummary?: string;
};

const isStrArr = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === "string");
const strArr = (x: unknown, max = 8): string[] => (isStrArr(x) ? x.filter((s) => s.trim()).slice(0, max) : []);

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

const isWrite = (x: unknown): x is Partial<WriteResult> & { refused: boolean } => {
  const o = x as Partial<WriteResult> | null;
  if (!o || typeof o.refused !== "boolean") return false;
  if (o.refused) return typeof o.reason === "string";
  const hasVersions =
    Array.isArray(o.versions) &&
    o.versions.some((v) => v && typeof v.germanBody === "string" && v.germanBody.trim().length > 20);
  const hasSingle = typeof o.german === "string" && o.german.trim().length > 20;
  return hasVersions || hasSingle;
};

const isToDe = (x: unknown): x is ToDeResult => {
  const o = x as Partial<ToDeResult> | null;
  return !!o && typeof o.german === "string" && o.german.trim().length > 0;
};

const isCoverLetter = (x: unknown): x is CoverLetterResult => {
  const o = x as Partial<CoverLetterResult> | null;
  return (
    !!o &&
    Array.isArray(o.versions) &&
    o.versions.some(
      (v) =>
        v &&
        typeof v.subject === "string" &&
        Array.isArray(v.bodyParagraphs) &&
        v.bodyParagraphs.some((p) => typeof p === "string" && p.trim().length > 10),
    )
  );
};

const isOcr = (x: unknown): x is { text: string; readable: boolean } => {
  const o = x as { text?: unknown; readable?: unknown };
  return !!o && typeof o.text === "string" && typeof o.readable === "boolean";
};

const GUARD =
  "Chỉ dùng thông tin trong văn bản người dùng gửi và trong TÀI LIỆU HalloVN bên dưới; không bịa số tiền, thời hạn, điều luật. " +
  "Nếu tài liệu không đủ để chắc chắn, nói rõ và khuyên hỏi Ausländerbehörde/cơ quan gửi thư hoặc Migrationsberatung (MBE). " +
  "Đây là thông tin chung, không phải tư vấn pháp lý. Viết tiếng Việt dễ hiểu, câu ngắn, giữ nguyên thuật ngữ tiếng Đức quan trọng trong ngoặc.";

/** Danh sách mẫu thư để AI chọn gợi ý (id + tên) */
const TEMPLATE_CATALOG = () =>
  listLetterTemplateMetas()
    .map((t) => `${t.id}: ${t.title}`)
    .join("\n");

export type TroLyMode = "letter" | "ask" | "write" | "to_de" | "cover_letter";
export type TroLyLink = { id: string; title: string };
export type TroLyOutput =
  | { mode: "letter"; result: LetterResult; related: TroLyLink[]; templates: TroLyLink[]; transcript?: string }
  | { mode: "ask"; result: AskResult; related: TroLyLink[]; templates: TroLyLink[] }
  | { mode: "write"; result: WriteResult; related: TroLyLink[]; templates: TroLyLink[] }
  | { mode: "to_de"; result: ToDeResult; related: TroLyLink[]; templates: TroLyLink[] }
  | { mode: "cover_letter"; result: CoverLetterResult; related: TroLyLink[]; templates: TroLyLink[] };

/** Ghép mẫu thư AI chọn với mẫu gắn sẵn trong các bài liên quan (tối đa 3, chỉ id có thật) */
function pickTemplates(aiIds: unknown, articleIds: string[]): TroLyLink[] {
  const picked = strArr(aiIds, 3).filter((id) => getLetterTemplateMeta(id));
  const ids = picked.length ? picked : articleIds.flatMap((id) => templatesForCamNangArticle(id).map((t) => t.id));
  const out: TroLyLink[] = [];
  for (const id of ids) {
    const m = getLetterTemplateMeta(id);
    if (m && !out.some((o) => o.id === id)) out.push({ id, title: m.title });
    if (out.length >= 3) break;
  }
  return out;
}

const isoDate = (s: unknown) => (typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "");

function normalizeSuggestedReply(raw: unknown): SuggestedReply | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Partial<SuggestedReply>;
  const german = typeof o.german === "string" ? o.german.trim() : "";
  if (german.length < 25) return null;
  return {
    subject: typeof o.subject === "string" ? o.subject.trim() : "",
    german,
    vietnamese: typeof o.vietnamese === "string" ? o.vietnamese.trim() : "",
    deliveryTip: typeof o.deliveryTip === "string" ? o.deliveryTip.trim() : "",
  };
}

/** Chép lại chữ của thư từ ảnh/PDF (bước 1 khi người dùng tải ảnh lên) */
async function transcribe(files: string[]): Promise<string> {
  const r = await chatJson(
    "Bạn nhận ảnh chụp hoặc PDF của một lá thư (thường tiếng Đức), theo thứ tự trang. " +
      'Chép lại toàn bộ chữ đúng như trong thư, giữ xuống dòng, không dịch, không tóm tắt. Trả về JSON {"text": "...", "readable": true|false} ' +
      "(readable=false nếu ảnh quá mờ hoặc không phải một lá thư/văn bản).",
    { task: "Chép lại chữ của lá thư trong các tệp đính kèm" },
    isOcr,
    { prefer: "large", timeoutMs: 90_000, attachments: files },
  );
  if (r.text.trim().length < 40) {
    throw new Error("Không đọc được chữ trong ảnh. Hãy chụp thẳng, đủ sáng, rõ nét từng trang rồi thử lại.");
  }
  return r.text.trim();
}

const VERSION_LABELS: Record<WriteVersion["id"], string> = {
  sachlich: "Trang trọng",
  freundlich: "Thân thiện",
  kurz: "Ngắn gọn",
};

const COVER_LABELS: Record<CoverLetterVersion["focus"], string> = {
  sachlich: "Trang trọng",
  persoenlich: "Nêu động lực",
  kurz: "Ngắn gọn",
};

/** Ném lỗi khi mọi nhà cung cấp AI đều thất bại */
export async function runTroLy(
  mode: TroLyMode,
  input: string,
  files: string[] = [],
  opts: TroLyOptions = {},
): Promise<TroLyOutput> {
  if (mode === "to_de") {
    const safeInput = maskPiiForAi(input);
    const isCv = opts.context === "cv_details";
    const r = await chatJson<ToDeResult>(
      isCv
        ? "Bạn là chuyên gia viết CV chuẩn Đức (tabellarischer Lebenslauf). " +
            "Chuyển nội dung mô tả công việc/học tập của người dùng (tiếng Việt hoặc tiếng Đức chưa trôi chảy) sang các gạch đầu dòng tiếng Đức súc tích, chuyên nghiệp (mỗi dòng 1 ý, dùng cụm danh từ chuẩn CV Đức, không thêm thông tin bịa đặt). " +
            'Trả về đúng JSON {"german": "..."}.'
        : "Bạn là chuyên gia hành chính tiếng Đức. " +
            "Dịch và trau chuốt đoạn lý do/mô tả của người dùng sang 1–3 câu tiếng Đức lịch sự, rõ ràng, khách quan (Sie), sẵn sàng chèn thẳng vào thân một lá thư hành chính DIN 5008 (KHÔNG thêm Betreff, KHÔNG thêm Sehr geehrte..., KHÔNG thêm Mit freundlichen Grüßen, không bịa số liệu). " +
            'Trả về đúng JSON {"german": "..."}.',
      { text: safeInput },
      isToDe,
      { prefer: "groq-gemini", timeoutMs: 35_000 },
    );
    return { mode: "to_de", result: { german: r.german.trim() }, related: [], templates: [] };
  }

  if (mode === "cover_letter") {
    const safeJob = maskPiiForAi(input);
    const safeMotivation = maskPiiForAi((opts.motivation ?? "").trim());
    const safeCv = maskPiiForAi((opts.cvSummary ?? "").trim());
    const r = await chatJson<CoverLetterResult>(
      "Bạn là chuyên gia tư vấn hồ sơ xin việc / Ausbildung tại Đức. " +
        "Dựa trên tóm tắt CV (không chứa thông tin cá nhân nhạy cảm), tin tuyển dụng và lý do ứng tuyển của người dùng, hãy soạn 3 phiên bản phần thân thư xin việc (Anschreiben) bằng tiếng Đức chuẩn mực, tự nhiên, KHÔNG bịa bằng cấp hay kinh nghiệm không có trong CV:\n" +
        "1. focus='sachlich' (Trang trọng): chuẩn mực, tập trung vào kỹ năng và kinh nghiệm.\n" +
        "2. focus='persoenlich' (Nêu động lực): nhấn mạnh sự nhiệt huyết, lý do chọn ngành/công ty.\n" +
        "3. focus='kurz' (Ngắn gọn): súc tích trong 3 đoạn ngắn, đi thẳng vào trọng tâm.\n" +
        "KHÔNG viết địa chỉ người gửi/người nhận hay lời chào kết thúc (Mit freundlichen Grüßen) vào bodyParagraphs — trình duyệt sẽ tự ghép khung DIN 5008.\n" +
        'Trả về đúng JSON: {"versions": [{"focus": "sachlich|persoenlich|kurz", "subject": "Bewerbung als ...", "salutation": "Sehr geehrte Damen und Herren,", "bodyParagraphs": ["đoạn 1", "đoạn 2", "đoạn 3"], "vietnamese": "tóm tắt nội dung bản thư này bằng tiếng Việt 2-3 câu"}]}.',
      { jobAd: safeJob, motivation: safeMotivation || "(Chưa nhập thêm)", cvSummary: safeCv || "(Chưa nhập thêm)" },
      isCoverLetter,
      { prefer: "large", timeoutMs: 65_000 },
    );
    const validFocuses: CoverLetterVersion["focus"][] = ["sachlich", "persoenlich", "kurz"];
    const versions: CoverLetterVersion[] = r.versions
      .filter((v) => v && Array.isArray(v.bodyParagraphs) && v.bodyParagraphs.some((p) => typeof p === "string" && p.trim()))
      .slice(0, 3)
      .map((v, idx) => {
        const focus: CoverLetterVersion["focus"] = validFocuses.includes(v.focus) ? v.focus : validFocuses[idx] ?? "sachlich";
        return {
          focus,
          label: COVER_LABELS[focus],
          subject: String(v.subject ?? "Bewerbung").trim(),
          salutation: String(v.salutation ?? "Sehr geehrte Damen und Herren,").trim(),
          bodyParagraphs: v.bodyParagraphs.map((p) => String(p).trim()).filter(Boolean),
          vietnamese: String(v.vietnamese ?? "").trim(),
        };
      });
    return { mode: "cover_letter", result: { versions }, related: [], templates: [] };
  }

  const transcript = mode === "letter" && files.length ? await transcribe(files) : undefined;
  const text = transcript ? `${transcript}\n\n${input}`.trim() : input;

  const relatedArticles = mode === "write" ? [] : searchCamNang(text, 3);
  const relatedFaqs = mode === "write" ? [] : searchCuratedFaqs(text, 3);
  const docParts = [
    ...relatedArticles.map((a) => articleContext(a)),
    ...relatedFaqs.map((f) => faqContext(f)),
  ];
  const docs = docParts.length ? docParts.join("\n\n---\n\n") : "(Không tìm thấy bài liên quan.)";
  const related = relatedArticles.map((a) => ({ id: a.id, title: a.title }));
  const articleIds = [...relatedArticles.map((a) => a.id), ...relatedFaqs.map((f) => f.articleId)];
  const catalog =
    `\n\nMẪU THƯ CÓ SẴN (id: tên) — chỉ đưa id vào templateIds, KHÔNG nhắc id trong các trường chữ khác:\n${TEMPLATE_CATALOG()}`;

  if (mode === "letter") {
    const r = await chatJson<LetterResult & { templateIds?: string[] }>(
      "Bạn là trợ lý giấy tờ của HalloVN, giúp người Việt ở Đức hiểu thư của cơ quan, công ty, chủ nhà. " +
        GUARD +
        ' Trả về JSON: {"sender": "ai gửi (tên cơ quan/công ty, hoặc \\"Không rõ\\")", "docType": "loại thư, vd Aufforderung zur Mitwirkung, Anhörung, Bescheid (chỉ khi là quyết định), Mahnung, Rechnung, Einladung", ' +
        '"summary": "3–5 câu: thư nói gì, họ muốn gì", "deadline": "hạn trả lời/nộp/đóng tiền ghi trong thư, hoặc \\"Không ghi hạn\\"", ' +
        '"deadlineDate": "YYYY-MM-DD nếu thư ghi rõ một ngày hạn, ngược lại \\"\\"", ' +
        '"urgency": "cao|trung bình|thấp", "actions": ["việc cần làm theo thứ tự"], "documents": ["giấy tờ thư yêu cầu chuẩn bị/nộp, nếu có"], ' +
        '"consequence": "1–2 câu ngắn: điều gì xảy ra nếu nộp trễ hoặc bỏ qua thư này (vd quyết định nach Aktenlage, phạt trễ hạn…), không có thì \\"\\"", ' +
        '"terms": [{"de": "thuật ngữ Đức trong thư", "vi": "nghĩa"}] (tối đa 8), ' +
        '"suggestedReply": {"subject": "Betreff tiếng Đức", "german": "đoạn thư trả lời thủ tục tiếng Đức ngắn gọn có chỗ trống […]", "vietnamese": "tóm tắt tiếng Việt 1–2 câu", "deliveryTip": "cách gửi nên dùng (email / cổng online / Einwurf-Einschreiben)"} HOẶC null (BẮT BUỘC đặt null nếu đây là quyết định hành chính Bescheid, thư phạt Bußgeldbescheid, trát tòa Mahnbescheid/Vollstreckungsbescheid cần Widerspruch/Einspruch!), ' +
        '"templateIds": ["tối đa 2 id mẫu thư giúp TRẢ LỜI chính thư này, chỉ lấy từ danh sách MẪU THƯ, không có thì []"]}.' +
        catalog +
        "\n\nTÀI LIỆU HalloVN:\n" +
        docs,
      { letter: text },
      isLetter,
      { prefer: "large", timeoutMs: 65_000 },
    );
    const urgency = (["cao", "trung bình", "thấp"] as const).includes(r.urgency) ? r.urgency : "trung bình";
    return {
      mode,
      result: {
        sender: r.sender,
        docType: r.docType,
        summary: r.summary,
        deadline: r.deadline,
        deadlineDate: isoDate(r.deadlineDate),
        urgency,
        actions: strArr(r.actions),
        documents: strArr(r.documents, 12),
        consequence: typeof r.consequence === "string" ? r.consequence.trim() : "",
        terms: r.terms
          .filter((t): t is { de: string; vi: string } => typeof t?.de === "string" && typeof t?.vi === "string")
          .slice(0, 8),
        suggestedReply: normalizeSuggestedReply(r.suggestedReply),
      },
      related,
      templates: pickTemplates(r.templateIds, articleIds),
      transcript,
    };
  }

  if (mode === "write") {
    const safeRequest = maskPiiForAi(text);
    const recipientType = (opts.recipientType ?? "Cơ quan (Behörde)").trim();
    const preferredTone = (opts.tone ?? "sachlich").trim();
    const r = await chatJson<Partial<WriteResult> & { refused: boolean; templateIds?: string[] }>(
      "Bạn giúp người Việt ở Đức viết thư/email tiếng Đức NGẮN cho việc hằng ngày (hỏi lịch hẹn, gửi giấy tờ, báo đổi địa chỉ, hỏi chủ nhà, chỗ làm, trường/Kita, Krankenkasse, công ty…). " +
        "Người dùng mô tả điều họ muốn nói (thông tin nhạy cảm đã được che). " +
        "Chỗ thiếu thông tin thì để trong ngoặc vuông, vd [Datum], [Aktenzeichen], [Betrag] — tuyệt đối không bịa họ tên, địa chỉ, số hồ sơ, ngày tháng, số tiền. " +
        "TỪ CHỐI (refused=true) nếu yêu cầu là phản đối/khiếu nại quyết định hành chính hay thư phạt/tranh chấp pháp lý (Widerspruch, Einspruch, Klage, phản đối Bescheid/Bußgeld/Mahnbescheid): khi đó reason giải thích ngắn bằng tiếng Việt và khuyên dùng mẫu có sẵn / hỏi nơi tư vấn. " +
        "Nếu hợp lệ (refused=false), soạn 3 phiên bản trong mảng `versions`: " +
        "1) id='sachlich' (Trang trọng, chuẩn hành chính), " +
        "2) id='freundlich' (Thân thiện, mềm mại nhưng vẫn dùng Sie), " +
        "3) id='kurz' (Ngắn gọn, súc tích). " +
        "Trong `germanBody` CHỈ viết các đoạn thân thư (KHÔNG viết địa chỉ đầu thư, KHÔNG viết Betreff, KHÔNG viết lời chào Sehr geehrte..., KHÔNG viết Mit freundlichen Grüßen — trình duyệt sẽ tự ghép khung DIN 5008 + lời chào + chữ ký cục bộ). " +
        'Trả về JSON: {"refused": false, "reason": "", "notes": ["lưu ý ngắn bằng tiếng Việt: kiểm tra chỗ […], cách gửi…"], ' +
        '"versions": [{"id": "sachlich|freundlich|kurz", "subject": "tiêu đề Betreff tiếng Đức", "germanBody": "các đoạn thân thư ngăn cách bằng \\n\\n", "vietnamese": "bản dịch tiếng Việt sát nghĩa"}], ' +
        '"templateIds": ["tối đa 2 id mẫu thư có sẵn cùng việc này, chỉ lấy từ danh sách MẪU THƯ, không có thì []"]}.' +
        catalog,
      { recipientType, preferredTone, request: safeRequest },
      isWrite,
      { prefer: "large", timeoutMs: 65_000 },
    );
    if (r.refused) {
      return {
        mode,
        result: {
          refused: true,
          reason: String(r.reason ?? "Yêu cầu này cần tư vấn pháp lý hoặc mẫu khiếu nại chuẩn."),
          subject: "",
          german: "",
          vietnamese: "",
          notes: [],
          versions: [],
        },
        related,
        templates: pickTemplates(["khieu-nai-quyet-dinh-widerspruch", ...strArr(r.templateIds)], []),
      };
    }

    const validIds: WriteVersion["id"][] = ["sachlich", "freundlich", "kurz"];
    let versions: WriteVersion[] = [];
    if (Array.isArray(r.versions) && r.versions.length > 0) {
      versions = r.versions
        .filter((v) => v && typeof v.germanBody === "string" && v.germanBody.trim().length > 15)
        .slice(0, 3)
        .map((v, idx) => {
          const id: WriteVersion["id"] = validIds.includes(v.id) ? v.id : validIds[idx] ?? "sachlich";
          return {
            id,
            label: VERSION_LABELS[id],
            subject: String(v.subject ?? r.subject ?? "").trim(),
            germanBody: v.germanBody.trim(),
            vietnamese: String(v.vietnamese ?? r.vietnamese ?? "").trim(),
          };
        });
    }
    if (!versions.length && typeof r.german === "string" && r.german.trim()) {
      versions = [
        {
          id: "sachlich",
          label: VERSION_LABELS.sachlich,
          subject: String(r.subject ?? "").trim(),
          germanBody: r.german.trim(),
          vietnamese: String(r.vietnamese ?? "").trim(),
        },
      ];
    }
    const primary = versions[0];
    return {
      mode,
      result: {
        refused: false,
        reason: "",
        subject: primary?.subject ?? "",
        german: primary?.germanBody ?? "",
        vietnamese: primary?.vietnamese ?? "",
        notes: strArr(r.notes, 6),
        versions,
      },
      related,
      templates: pickTemplates(r.templateIds, []),
    };
  }

  const r = await chatJson<AskResult & { templateIds?: string[] }>(
    "Bạn là trợ lý thủ tục của HalloVN cho người Việt ở Đức. " +
      GUARD +
      ' Trả về JSON: {"answer": "trả lời trực tiếp 2–5 câu", "points": ["các ý/bước chính, mỗi ý kèm điều luật nếu tài liệu có"], "unsure": true|false (true nếu tài liệu không đủ), ' +
      '"templateIds": ["tối đa 2 id mẫu thư hữu ích cho việc này, chỉ lấy từ danh sách MẪU THƯ, không có thì []"]}.' +
      catalog +
      "\n\nTÀI LIỆU HalloVN:\n" +
      docs,
    { question: text },
    isAsk,
    { prefer: "large", timeoutMs: 60_000 },
  );
  return {
    mode: "ask",
    result: { answer: r.answer, points: strArr(r.points), unsure: r.unsure === true || relatedArticles.length === 0 },
    related,
    templates: pickTemplates(r.templateIds, []),
  };
}
