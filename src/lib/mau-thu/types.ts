import type { CamNangSource, CamNangVocabItem } from "@/lib/cam-nang-types";

export type MauThuCategoryId =
  | "viec-lam-hoc-nghe"
  | "co-quan-nha-nuoc"
  | "nha-o"
  | "hop-dong-tien"
  | "to-khai";

export type MauThuCategory = {
  id: MauThuCategoryId;
  order: number;
  title: string;
  germanTitle: string;
  description: string;
};

export const MAU_THU_CATEGORIES: readonly MauThuCategory[] = [
  {
    id: "viec-lam-hoc-nghe",
    order: 1,
    title: "Việc làm & học nghề",
    germanTitle: "Arbeit & Ausbildung",
    description:
      "Báo ốm, xin nghỉ phép, xin phép làm thêm, nghỉ việc, đòi bảng lương, chứng nhận làm việc và hồ sơ xin việc chuẩn Đức.",
  },
  {
    id: "co-quan-nha-nuoc",
    order: 2,
    title: "Cơ quan nhà nước",
    germanTitle: "Behörden & Ausländerbehörde",
    description:
      "Xin lịch hẹn gia hạn thẻ cư trú, xin lùi hạn nộp giấy tờ, nộp bổ sung hồ sơ, hỏi tiến độ xử lý và khiếu nại giữ hạn.",
  },
  {
    id: "nha-o",
    order: 3,
    title: "Nhà ở",
    germanTitle: "Wohnen & Mietrecht",
    description:
      "Chấm dứt hợp đồng thuê nhà, báo hỏng căn hộ, đòi tiền đặt cọc, xin giấy xác nhận chủ nhà, phí truyền hình và xem hoá đơn Nebenkosten.",
  },
  {
    id: "hop-dong-tien",
    order: 4,
    title: "Hợp đồng & tiền",
    germanTitle: "Verträge, Bank & Finanzen",
    description:
      "Huỷ hợp đồng dịch vụ, rút lại đơn hàng online trong 14 ngày, xin sao kê SCHUFA miễn phí, mở Basiskonto, trả góp và phản đối Inkasso.",
  },
  {
    id: "to-khai",
    order: 5,
    title: "Hướng dẫn tờ khai",
    germanTitle: "Ausfüllhilfen für Formulare",
    description:
      "Giải thích từng ô tiếng Đức trên các tờ khai phổ biến nhất: Anmeldung, gia hạn cư trú, Kindergeld, BAB, Rundfunkbeitrag và Krankenkasse.",
  },
] as const;

export type MauThuFormat = "din5008" | "email" | "bewerbung" | "form-guide";

export type PersistKey = "name" | "street" | "city" | "dob" | "email" | "phone";

export type TemplateField = {
  id: string;
  label: string;
  germanHint?: string;
  placeholder?: string;
  type: "text" | "textarea" | "date" | "select";
  options?: { value: string; label: string }[];
  section: "sender" | "recipient" | "details";
  required?: boolean;
  defaultValue?: string;
  persistKey?: PersistKey;
};

export type Din5008Document = {
  kind: "din5008";
  senderName: string;
  senderLines: string[];
  returnAddressLine: string;
  recipientLines: string[];
  metaLines: { label: string; value: string }[];
  cityDateLine: string;
  subject: string;
  salutation: string;
  bodyParagraphs: string[];
  closing: string;
  signatureName: string;
  attachments?: string[];
};

export type EmailDocument = {
  kind: "email";
  toEmail?: string;
  subject: string;
  salutation: string;
  bodyParagraphs: string[];
  closing: string;
  signatureLines: string[];
};

export type LebenslaufSection = {
  heading: string;
  rows: { label: string; value: string }[];
};

export type BewerbungDocument = {
  kind: "bewerbung";
  anschreiben: Din5008Document;
  lebenslauf: LebenslaufSection[];
};

export type RenderedDocument = Din5008Document | EmailDocument | BewerbungDocument;

export type FormGuideField = {
  germanTerm: string;
  viMeaning: string;
  instruction: string;
  sample?: string;
};

export type FormGuideSection = {
  title: string;
  fields: FormGuideField[];
};

export type FormGuideData = {
  authority: string;
  whenToSubmit: string;
  whoSubmits: string;
  requiredDocs: string[];
  sections: FormGuideSection[];
  commonMistakes: string[];
};

export type LetterTemplateMeta = {
  id: string;
  category: MauThuCategoryId;
  format: MauThuFormat;
  title: string;
  germanTitle: string;
  summary: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  laws: string[];
  sources: CamNangSource[];
  relatedGuides: string[];
  vocab: CamNangVocabItem[];
  sendingTips: string[];
  requiresWetSignature?: boolean;
  wetSignatureNote?: string;
  fields?: TemplateField[];
  formGuide?: FormGuideData;
};

export type LetterTemplateDefinition = LetterTemplateMeta & {
  render?: (values: Record<string, string>, todayDe: string) => RenderedDocument;
};

/** Chuyển YYYY-MM-DD (input[type="date"]) sang định dạng ngày chuẩn Đức DD.MM.YYYY */
export function formatDateDe(raw?: string, fallback = "[TT.MM.JJJJ]"): string {
  const s = (raw ?? "").trim();
  if (!s) return fallback;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  return s;
}

/** Lấy giá trị đã điền hoặc trả về nhãn chỗ trống [Label] để người dùng dễ nhìn thấy trên bản xem trước */
export function valOrBlank(values: Record<string, string>, key: string, blankLabel: string): string {
  const v = (values[key] ?? "").trim();
  return v || `[${blankLabel}]`;
}

/** Tách thành phố từ chuỗi "PLZ Ort" (vd "10115 Berlin" → "Berlin") */
export function extractCity(plzOrt?: string, fallback = "[Ort]"): string {
  const s = (plzOrt ?? "").trim();
  if (!s) return fallback;
  const cleaned = s.replace(/^\d{4,5}\s+/, "").trim();
  return cleaned || s;
}

/** Tạo danh sách dòng địa chỉ người gửi chuẩn DIN 5008 */
export function buildSenderBlock(values: Record<string, string>): {
  senderName: string;
  senderLines: string[];
  returnAddressLine: string;
  city: string;
} {
  const senderName = valOrBlank(values, "senderName", "Vor- und Nachname");
  const street = valOrBlank(values, "senderStreet", "Straße und Hausnummer");
  const cityLine = valOrBlank(values, "senderCity", "PLZ Ort");
  const senderLines = [senderName, street, cityLine];
  const email = (values.senderEmail ?? "").trim();
  const phone = (values.senderPhone ?? "").trim();
  if (phone) senderLines.push(`Tel.: ${phone}`);
  if (email) senderLines.push(`E-Mail: ${email}`);
  const returnAddressLine = `${senderName} · ${street} · ${cityLine}`;
  const city = extractCity(values.senderCity, "[Ort]");
  return { senderName, senderLines, returnAddressLine, city };
}

/** Bộ trường thông tin người gửi chuẩn cho thư DIN 5008 */
export function standardSenderFields(opts?: { withDob?: boolean; withContact?: boolean }): TemplateField[] {
  const fields: TemplateField[] = [
    {
      id: "senderName",
      label: "Họ và tên của bạn",
      germanHint: "Vor- und Nachname",
      placeholder: "Nguyễn Văn An",
      type: "text",
      section: "sender",
      required: true,
      persistKey: "name",
    },
    {
      id: "senderStreet",
      label: "Tên đường và số nhà",
      germanHint: "Straße und Hausnummer",
      placeholder: "Musterstraße 12",
      type: "text",
      section: "sender",
      required: true,
      persistKey: "street",
    },
    {
      id: "senderCity",
      label: "Mã bưu chính và thành phố",
      germanHint: "PLZ und Ort",
      placeholder: "10115 Berlin",
      type: "text",
      section: "sender",
      required: true,
      persistKey: "city",
    },
  ];
  if (opts?.withDob) {
    fields.push({
      id: "senderDob",
      label: "Ngày sinh",
      germanHint: "Geburtsdatum",
      type: "date",
      section: "sender",
      persistKey: "dob",
    });
  }
  if (opts?.withContact !== false) {
    fields.push(
      {
        id: "senderEmail",
        label: "Email (tuỳ chọn)",
        germanHint: "E-Mail-Adresse",
        placeholder: "ten.cua.ban@example.de",
        type: "text",
        section: "sender",
        persistKey: "email",
      },
      {
        id: "senderPhone",
        label: "Số điện thoại (tuỳ chọn)",
        germanHint: "Telefonnummer",
        placeholder: "+49 170 1234567",
        type: "text",
        section: "sender",
        persistKey: "phone",
      },
    );
  }
  return fields;
}

/** Bộ trường thông tin người nhận chuẩn cho thư DIN 5008 */
export function standardRecipientFields(opts: {
  nameLabel: string;
  namePlaceholder: string;
  contactLabel?: string;
  contactPlaceholder?: string;
}): TemplateField[] {
  const fields: TemplateField[] = [
    {
      id: "recipientName",
      label: opts.nameLabel,
      germanHint: "Empfänger / Institution",
      placeholder: opts.namePlaceholder,
      type: "text",
      section: "recipient",
      required: true,
    },
  ];
  if (opts.contactLabel) {
    fields.push({
      id: "recipientContact",
      label: opts.contactLabel,
      germanHint: "z. Hd. / Ansprechperson (optional)",
      placeholder: opts.contactPlaceholder ?? "Frau / Herr …",
      type: "text",
      section: "recipient",
    });
  }
  fields.push(
    {
      id: "recipientStreet",
      label: "Địa chỉ người nhận: đường & số nhà",
      germanHint: "Straße und Hausnummer",
      placeholder: "Behördenstraße 1",
      type: "text",
      section: "recipient",
      required: true,
    },
    {
      id: "recipientCity",
      label: "Địa chỉ người nhận: mã bưu chính & thành phố",
      germanHint: "PLZ und Ort",
      placeholder: "10115 Berlin",
      type: "text",
      section: "recipient",
      required: true,
    },
  );
  return fields;
}

export function buildRecipientLines(values: Record<string, string>, nameFallback: string): string[] {
  const lines = [valOrBlank(values, "recipientName", nameFallback)];
  const contact = (values.recipientContact ?? "").trim();
  if (contact) lines.push(`z. Hd. ${contact}`);
  lines.push(valOrBlank(values, "recipientStreet", "Straße und Hausnummer"));
  lines.push(valOrBlank(values, "recipientCity", "PLZ Ort"));
  return lines;
}

export function linesFromTextarea(raw?: string): string[] {
  return (raw ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}
