import type { CamNangSource, CamNangVocabItem } from "@/lib/cam-nang-types";
import {
  buildSalutation,
  extractCity,
  formatDateDe,
  formatMonthYearDe,
  isBeforeThirdBirthday,
  linesFromTextarea,
  maskPiiForAi,
  valOrBlank,
} from "./helpers";

export {
  buildSalutation,
  extractCity,
  formatDateDe,
  formatMonthYearDe,
  isBeforeThirdBirthday,
  linesFromTextarea,
  maskPiiForAi,
  valOrBlank,
};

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
  englishTitle: string;
  germanTitle: string;
  description: string;
};

export const MAU_THU_CATEGORIES: readonly MauThuCategory[] = [
  {
    id: "co-quan-nha-nuoc",
    order: 1,
    title: "Cơ quan nhà nước & Cư trú",
    englishTitle: "Authorities & residence",
    germanTitle: "Behörden & Ausländerbehörde",
    description:
      "Xin lịch hẹn gia hạn thẻ cư trú, nộp bổ sung hồ sơ, xin lùi hạn nộp giấy tờ, hỏi tiến độ xử lý và khiếu nại giữ hạn.",
  },
  {
    id: "viec-lam-hoc-nghe",
    order: 2,
    title: "Việc làm & Học nghề",
    englishTitle: "Work & training",
    germanTitle: "Arbeit & Ausbildung",
    description:
      "Hồ sơ xin việc chuẩn Đức, báo ốm, xin nghỉ phép, làm thêm, nghỉ chăm con, đòi bảng lương, nghỉ việc và xin chứng nhận làm việc.",
  },
  {
    id: "nha-o",
    order: 3,
    title: "Nhà ở & Sinh hoạt",
    englishTitle: "Housing & utilities",
    germanTitle: "Wohnen & Mietrecht",
    description:
      "Xin giấy xác nhận chủ nhà khi dọn vào, phí truyền hình, báo hỏng căn hộ, xem chứng từ Nebenkosten, chấm dứt hợp đồng thuê và đòi tiền cọc.",
  },
  {
    id: "hop-dong-tien",
    order: 4,
    title: "Ngân hàng, Hợp đồng & Tín dụng",
    englishTitle: "Banking, contracts & credit",
    germanTitle: "Bank, Verträge & Finanzen",
    description:
      "Mở tài khoản Basiskonto, sao kê SCHUFA miễn phí, báo đổi địa chỉ, huỷ hợp đồng dịch vụ, rút đơn online 14 ngày, trả góp và phản đối Inkasso.",
  },
  {
    id: "to-khai",
    order: 5,
    title: "Hướng dẫn điền tờ khai",
    englishTitle: "Official form guides",
    germanTitle: "Ausfüllhilfen für Formulare",
    description:
      "Giải thích từng ô tiếng Đức trên các tờ khai phổ biến nhất: Anmeldung, Krankenkasse, gia hạn cư trú, Rundfunkbeitrag, BAB và Kindergeld.",
  },
] as const;

export type MauThuFormat = "din5008" | "email" | "bewerbung" | "form-guide";

export type PersistKey = "name" | "street" | "city" | "dob" | "email" | "phone";

export type TemplateField = {
  id: string;
  label: string;
  labelEn?: string;
  labelDe?: string;
  germanHint?: string;
  placeholder?: string;
  type: "text" | "textarea" | "date" | "select";
  options?: { value: string; label: string }[];
  section: "sender" | "recipient" | "details";
  required?: boolean;
  defaultValue?: string;
  persistKey?: PersistKey;
  /** Cho phép người dùng viết tiếng Việt rồi bấm nút AI dịch sang tiếng Đức ngay trong ô nhập */
  translateToGerman?: boolean;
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
  officialLink?: {
    label: string;
    labelEn?: string;
    labelDe?: string;
    url: string;
  };
  lastChecked?: string;
};

export type LetterTemplateMeta = {
  id: string;
  category: MauThuCategoryId;
  format: MauThuFormat;
  title: string;
  englishTitle?: string;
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
      labelEn: "Your full name",
      labelDe: "Vor- und Nachname",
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
      labelEn: "Street and house number",
      labelDe: "Straße und Hausnummer",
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
      labelEn: "Postcode and city",
      labelDe: "PLZ und Ort",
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
      labelEn: "Date of birth",
      labelDe: "Geburtsdatum",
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
        labelEn: "Email (optional)",
        labelDe: "E-Mail-Adresse (optional)",
        germanHint: "E-Mail-Adresse",
        placeholder: "ten.cua.ban@example.de",
        type: "text",
        section: "sender",
        persistKey: "email",
      },
      {
        id: "senderPhone",
        label: "Số điện thoại (tuỳ chọn)",
        labelEn: "Phone number (optional)",
        labelDe: "Telefonnummer (optional)",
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
  nameLabelEn?: string;
  nameLabelDe?: string;
  namePlaceholder: string;
  contactLabel?: string;
  contactPlaceholder?: string;
  withContact?: boolean;
}): TemplateField[] {
  const fields: TemplateField[] = [
    {
      id: "recipientName",
      label: opts.nameLabel,
      labelEn: opts.nameLabelEn ?? "Recipient / organisation",
      labelDe: opts.nameLabelDe ?? "Empfänger / Institution",
      germanHint: "Empfänger / Institution",
      placeholder: opts.namePlaceholder,
      type: "text",
      section: "recipient",
      required: true,
    },
  ];
  if (opts.withContact !== false) {
    fields.push({
      id: "recipientContact",
      label: opts.contactLabel ?? "Người nhận / Cán bộ phụ trách (vd. Frau Weber, Herr Becker), nếu biết",
      labelEn: "Contact person / case officer (e.g. Frau Weber, Herr Becker), if known",
      labelDe: "Ansprechperson / Sachbearbeiter/in (z. B. Frau Weber, Herr Becker), falls bekannt",
      germanHint: "z. Hd. / Ansprechperson (optional)",
      placeholder: opts.contactPlaceholder ?? "Frau Weber / Herr Becker",
      type: "text",
      section: "recipient",
    });
  }
  fields.push(
    {
      id: "recipientStreet",
      label: "Địa chỉ người nhận: đường & số nhà",
      labelEn: "Recipient: street and house number",
      labelDe: "Empfänger: Straße und Hausnummer",
      germanHint: "Straße und Hausnummer",
      placeholder: "Behördenstraße 1",
      type: "text",
      section: "recipient",
      required: true,
    },
    {
      id: "recipientCity",
      label: "Địa chỉ người nhận: mã bưu chính & thành phố",
      labelEn: "Recipient: postcode and city",
      labelDe: "Empfänger: PLZ und Ort",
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
