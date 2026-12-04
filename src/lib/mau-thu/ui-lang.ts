"use client";

import { useSyncExternalStore } from "react";

export type MauThuUiLang = "vi" | "en" | "de";

export const MAU_THU_LANG_KEY = "hallovn:mau-thu-lang";
const MAU_THU_LANG_EVENT = "hallovn:mau-thu-lang-change";

function subscribeLang(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(MAU_THU_LANG_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(MAU_THU_LANG_EVENT, cb);
  };
}

function readLangRaw(): MauThuUiLang {
  try {
    const v = localStorage.getItem(MAU_THU_LANG_KEY);
    if (v === "en" || v === "de" || v === "vi") return v;
  } catch {}
  return "vi";
}

export function setMauThuLang(lang: MauThuUiLang) {
  try {
    localStorage.setItem(MAU_THU_LANG_KEY, lang);
    window.dispatchEvent(new Event(MAU_THU_LANG_EVENT));
  } catch {}
}

export function useMauThuLang(): MauThuUiLang {
  return useSyncExternalStore(subscribeLang, readLangRaw, () => "vi");
}

export const MAU_THU_UI: Record<
  MauThuUiLang,
  {
    langLabel: string;
    searchPlaceholder: string;
    all: string;
    formatLabel: string;
    formatAll: string;
    formatDin: string;
    formatEmail: string;
    formatCv: string;
    formatForm: string;
    emptyTitle: string;
    emptyHint: string;
    resetFilters: string;
    openFormGuide: string;
    openTemplate: string;
    wetSigBadge: string;
    secSender: string;
    secRecipient: string;
    secDetails: string;
    rememberSender: string;
    previewLink: string;
    reset: string;
    copyLetter: string;
    copied: string;
    printPdf: string;
    copySubject: string;
    copiedSubject: string;
    openEmail: string;
    blankHint: string;
    privacyTitle: string;
    privacyBody: string;
    wetSigPrefix: string;
    translateBtn: string;
    translatingBtn: string;
    translatedBadge: string;
    useTranslation: string;
    translateTooLong: string;
    fgAuthority: string;
    fgWhen: string;
    fgWho: string;
    fgDocs: string;
    fgMistakes: string;
    fgExample: string;
    fgLastChecked: string;
    fgDisclaimer: string;
    tierLaw: string;
    tierOfficial: string;
    tierTrusted: string;
    quickScan: string;
    quickWrite: string;
    quickTemplates: string;
  }
> = {
  vi: {
    langLabel: "Ngôn ngữ giao diện",
    searchPlaceholder: "Tìm mẫu thư hoặc tờ khai (vd: báo ốm, Kündigung, gia hạn thẻ, thuê nhà, SCHUFA, Anmeldung…)",
    all: "Tất cả",
    formatLabel: "Định dạng:",
    formatAll: "Tất cả",
    formatDin: "Thư DIN 5008",
    formatEmail: "Email",
    formatCv: "CV & Thư xin việc",
    formatForm: "Hướng dẫn tờ khai",
    emptyTitle: "Không tìm thấy mẫu thư hoặc tờ khai phù hợp.",
    emptyHint: "Thử từ khoá ngắn hơn như “Kündigung”, “ốm”, “thuê nhà”, “Anmeldung” hoặc xoá bộ lọc.",
    resetFilters: "Xem tất cả mẫu",
    openFormGuide: "Xem cách điền",
    openTemplate: "Điền & tải PDF",
    wetSigBadge: "Ký tay gốc",
    secSender: "1. Thông tin người gửi",
    secRecipient: "2. Thông tin người nhận",
    secDetails: "3. Nội dung chi tiết của thư",
    rememberSender: "Nhớ thông tin người gửi trên máy này",
    previewLink: "Xem trước",
    reset: "Đặt lại",
    copyLetter: "Sao chép thư",
    copied: "Đã sao chép",
    printPdf: "In / Lưu PDF (DIN 5008)",
    copySubject: "Chép tiêu đề",
    copiedSubject: "Đã chép tiêu đề",
    openEmail: "Mở Email",
    blankHint: "Ô màu vàng là chỗ cần điền",
    privacyTitle: "Bảo mật tuyệt đối:",
    privacyBody:
      "Mọi thông tin bạn nhập (họ tên, địa chỉ, ngày sinh, IBAN, mã hồ sơ…) chỉ được ghép thư trực tiếp ngay trên trình duyệt của bạn — không gửi lên máy chủ và không lưu vào cơ sở dữ liệu HalloVN.",
    wetSigPrefix: "Bắt buộc bản giấy & chữ ký tay:",
    translateBtn: "Dịch sang tiếng Đức (AI)",
    translatingBtn: "Đang dịch…",
    translatedBadge: "AI dịch sang tiếng Đức · Đọc lại trước khi gửi",
    useTranslation: "Dùng bản dịch này",
    translateTooLong: "Tối đa 600 ký tự để dịch tự động.",
    fgAuthority: "Nộp ở đâu",
    fgWhen: "Khi nào & chi phí",
    fgWho: "Ai nộp / ai được nhận",
    fgDocs: "Giấy tờ cần chuẩn bị kèm theo",
    fgMistakes: "Lỗi thường gặp cần tránh khi điền tờ khai",
    fgExample: "Ví dụ điền:",
    fgLastChecked: "Kiểm tra lần cuối",
    fgDisclaimer:
      "Hướng dẫn chung, không phải tư vấn pháp lý cho trường hợp riêng. Mẫu đơn có thể khác nhau giữa các thành phố và thay đổi theo thời gian: luôn đối chiếu với tờ khai thật từ trang của cơ quan.",
    tierLaw: "LUẬT",
    tierOfficial: "CHÍNH THỨC",
    tierTrusted: "UY TÍN",
    quickScan: "Quét thư AI",
    quickWrite: "Viết với AI",
    quickTemplates: "Mẫu thư & tờ khai",
  },
  en: {
    langLabel: "Interface language",
    searchPlaceholder: "Search letters or forms (e.g. sick leave, Kündigung, permit, rent, SCHUFA, Anmeldung…)",
    all: "All",
    formatLabel: "Format:",
    formatAll: "All",
    formatDin: "DIN 5008 Letter",
    formatEmail: "Email",
    formatCv: "CV & Cover Letter",
    formatForm: "Official Form Guide",
    emptyTitle: "No matching letter template or form guide found.",
    emptyHint: "Try a shorter keyword such as “Kündigung”, “sick”, “rent”, “Anmeldung”, or clear filters.",
    resetFilters: "Show all templates",
    openFormGuide: "View field guide",
    openTemplate: "Fill & download PDF",
    wetSigBadge: "Wet signature",
    secSender: "1. Sender details",
    secRecipient: "2. Recipient details",
    secDetails: "3. Letter details",
    rememberSender: "Remember my sender details on this device",
    previewLink: "Preview",
    reset: "Reset",
    copyLetter: "Copy letter",
    copied: "Copied",
    printPdf: "Print / Save PDF (DIN 5008)",
    copySubject: "Copy subject",
    copiedSubject: "Subject copied",
    openEmail: "Open Email",
    blankHint: "Yellow boxes mark fields to fill in",
    privacyTitle: "Local-only privacy:",
    privacyBody:
      "All personal details you type (name, address, date of birth, IBAN, file number…) stay in your browser — never sent to or stored on HalloVN servers.",
    wetSigPrefix: "Paper & handwritten signature required:",
    translateBtn: "Translate into German (AI)",
    translatingBtn: "Translating…",
    translatedBadge: "AI German translation · Review before sending",
    useTranslation: "Use this translation",
    translateTooLong: "Maximum 600 characters for AI translation.",
    fgAuthority: "Where to submit",
    fgWhen: "When & fees",
    fgWho: "Who applies / eligible",
    fgDocs: "Required supporting documents",
    fgMistakes: "Common mistakes to avoid",
    fgExample: "Example:",
    fgLastChecked: "Last checked",
    fgDisclaimer:
      "General guide, not individual legal advice. Official forms vary by municipality and change over time: always check against the real form from your authority.",
    tierLaw: "LAW",
    tierOfficial: "OFFICIAL",
    tierTrusted: "TRUSTED",
    quickScan: "Scan letter (AI)",
    quickWrite: "Write with AI",
    quickTemplates: "Templates & forms",
  },
  de: {
    langLabel: "Oberflächensprache",
    searchPlaceholder: "Vorlagen oder Formulare suchen (z. B. Krankmeldung, Kündigung, Miete, SCHUFA, Anmeldung…)",
    all: "Alle",
    formatLabel: "Format:",
    formatAll: "Alle",
    formatDin: "Brief DIN 5008",
    formatEmail: "E-Mail",
    formatCv: "Lebenslauf & Anschreiben",
    formatForm: "Formularhilfe",
    emptyTitle: "Keine passende Vorlage oder Formularhilfe gefunden.",
    emptyHint: "Versuchen Sie ein kürzeres Stichwort wie „Kündigung“, „Miete“, „Anmeldung“ oder setzen Sie die Filter zurück.",
    resetFilters: "Alle Vorlagen anzeigen",
    openFormGuide: "Ausfüllhilfe ansehen",
    openTemplate: "Ausfüllen & PDF",
    wetSigBadge: "Unterschrift nötig",
    secSender: "1. Absender",
    secRecipient: "2. Empfänger",
    secDetails: "3. Angaben zum Schreiben",
    rememberSender: "Absenderdaten auf diesem Gerät merken",
    previewLink: "Vorschau",
    reset: "Zurücksetzen",
    copyLetter: "Text kopieren",
    copied: "Kopiert",
    printPdf: "Drucken / PDF (DIN 5008)",
    copySubject: "Betreff kopieren",
    copiedSubject: "Betreff kopiert",
    openEmail: "E-Mail öffnen",
    blankHint: "Gelbe Felder sind noch auszufüllen",
    privacyTitle: "Datenschutz lokal:",
    privacyBody:
      "Alle persönlichen Angaben (Name, Anschrift, Geburtsdatum, IBAN, Aktenzeichen…) werden ausschließlich lokal im Browser zusammengesetzt und nicht auf dem Server gespeichert.",
    wetSigPrefix: "Schriftform mit eigenhändiger Unterschrift nötig:",
    translateBtn: "Ins Deutsche übersetzen (KI)",
    translatingBtn: "Wird übersetzt…",
    translatedBadge: "KI-Übersetzung · Vor dem Absenden prüfen",
    useTranslation: "Übersetzung übernehmen",
    translateTooLong: "Maximal 600 Zeichen für die Übersetzung.",
    fgAuthority: "Zuständige Stelle",
    fgWhen: "Frist & Kosten",
    fgWho: "Wer beantragt / Anspruch",
    fgDocs: "Benötigte Unterlagen",
    fgMistakes: "Häufige Fehler",
    fgExample: "Beispiel:",
    fgLastChecked: "Zuletzt geprüft",
    fgDisclaimer:
      "Allgemeine Ausfüllhilfe, keine Rechtsberatung im Einzelfall. Formulare können je nach Gemeinde abweichen: Immer mit dem Originalformular der Behörde abgleichen.",
    tierLaw: "GESETZ",
    tierOfficial: "OFFIZIELL",
    tierTrusted: "SERIÖS",
    quickScan: "Brief scannen (KI)",
    quickWrite: "Mit KI schreiben",
    quickTemplates: "Vorlagen & Formulare",
  },
};
