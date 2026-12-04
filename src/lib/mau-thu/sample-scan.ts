import { formatDateDe } from "./helpers";

export type SampleScanPayload = {
  sampleLetterDe: string;
  result: {
    sender: string;
    docType: string;
    summary: string;
    deadline: string;
    deadlineDate: string;
    urgency: "cao" | "trung bình" | "thấp";
    actions: string[];
    documents: string[];
    consequence: string;
    terms: { de: string; vi: string }[];
    suggestedReply: {
      subject: string;
      german: string;
      vietnamese: string;
      deliveryTip: string;
    };
  };
  related: { id: string; title: string }[];
  templates: { id: string; title: string }[];
};

/** Dựng bộ thư mẫu hư cấu (Ausländerbehörde đòi bổ sung giấy tờ § 82 AufenthG) để người dùng thử ngay không cần đăng nhập */
export function buildSampleScanData(baseDate = new Date()): SampleScanPayload {
  const deadlineObj = new Date(baseDate.getTime() + 21 * 24 * 60 * 60 * 1000);
  const yyyy = deadlineObj.getFullYear();
  const mm = String(deadlineObj.getMonth() + 1).padStart(2, "0");
  const dd = String(deadlineObj.getDate()).padStart(2, "0");
  const deadlineIso = `${yyyy}-${mm}-${dd}`;
  const deadlineDe = formatDateDe(deadlineIso);

  const sampleLetterDe = `Stadt Musterstadt – Ausländerbehörde
Amtshausplatz 1, 10115 Musterstadt

Frau Lan Nguyen
Musterstraße 12
10115 Musterstadt

Unser Zeichen: AB-32.1/2026-04711

Betreff: Ihr Antrag auf Verlängerung der Aufenthaltserlaubnis nach § 16a AufenthG
Aufforderung zur Mitwirkung (§ 82 AufenthG)

Sehr geehrte Frau Nguyen,

für die weitere Bearbeitung Ihres Antrags auf Verlängerung Ihrer Aufenthaltserlaubnis benötigen wir noch folgende Unterlagen (in Kopie) fristgerecht bis zum ${deadlineDe}:

1. Aktuelle Bescheinigung des Ausbildungsbetriebs (nicht älter als 4 Wochen)
2. Lohnabrechnungen der letzten drei Monate
3. Aktuelle Mitgliedsbescheinigung Ihrer Krankenversicherung
4. Wohnungsgeberbestätigung oder Kopie des aktuellen Mietvertrags

Bitte geben Sie bei Ihrer Antwort unbedingt unser Aktenzeichen an. Sollten die Unterlagen nicht rechtzeitig eingehen, können wir nach Aktenlage entscheiden.

Mit freundlichen Grüßen
Im Auftrag (i. A.)
Herr Becker`;

  return {
    sampleLetterDe,
    result: {
      sender: "Ausländerbehörde Stadt Musterstadt (Sở Ngoại kiều)",
      docType: "Aufforderung zur Mitwirkung (§ 82 AufenthG) — Thư yêu cầu bổ sung hồ sơ, chưa phải quyết định",
      summary:
        "Sở Ngoại kiều đã nhận đơn gia hạn thẻ cư trú học nghề (§ 16a AufenthG) của bạn và cần bổ sung thêm 4 loại giấy tờ (bản photo) trước hạn chót để xử lý tiếp.",
      deadline: `Trước ngày ${deadlineDe} (bis zum ${deadlineDe})`,
      deadlineDate: deadlineIso,
      urgency: "cao",
      actions: [
        `Chuẩn bị đủ 4 giấy tờ (bản photo / PDF rõ nét) và gửi trước ngày ${deadlineDe}.`,
        "Luôn ghi mã hồ sơ „AB-32.1/2026-04711“ vào tiêu đề thư / email và góc trên từng trang đính kèm.",
        "Lưu lại bằng chứng đã gửi (email xác nhận, ảnh chụp màn hình cổng online hoặc biên lai Einwurf-Einschreiben).",
      ],
      documents: [
        "Giấy xác nhận của cơ sở học nghề Ausbildungsbetrieb (cấp không quá 4 tuần)",
        "Bảng lương (Lohnabrechnungen) 3 tháng gần nhất",
        "Giấy xác nhận bảo hiểm y tế (Mitgliedsbescheinigung của Krankenkasse)",
        "Wohnungsgeberbestätigung hoặc bản photo hợp đồng thuê nhà hiện tại",
      ],
      consequence:
        "Nếu nộp trễ hạn, Sở có thể quyết định „nach Aktenlage“ — chỉ xét dựa trên hồ sơ đang có và có nguy cơ từ chối gia hạn thẻ cư trú.",
      terms: [
        { de: "Aufforderung zur Mitwirkung", vi: "yêu cầu phối hợp bổ sung giấy tờ (§ 82 AufenthG)" },
        { de: "fristgerecht", vi: "đúng thời hạn quy định" },
        { de: "nach Aktenlage entscheiden", vi: "ra quyết định chỉ dựa trên hồ sơ hiện có (thiếu giấy có thể bị từ chối)" },
        { de: "Bescheinigung des Ausbildungsbetriebs", vi: "giấy xác nhận của doanh nghiệp đào tạo nghề" },
        { de: "Im Auftrag (i. A.)", vi: "thừa lệnh / thay mặt cơ quan ký" },
      ],
      suggestedReply: {
        subject: "Nachreichung von Unterlagen – Az. AB-32.1/2026-04711",
        german: `Sehr geehrter Herr Becker,

bezugnehmend auf Ihr Schreiben (Unser Zeichen: AB-32.1/2026-04711) reiche ich hiermit die angeforderten Unterlagen zu meinem Antrag auf Verlängerung meiner Aufenthaltserlaubnis nach § 16a AufenthG in Kopie nach:

- Aktuelle Bescheinigung des Ausbildungsbetriebs
- Lohnabrechnungen der letzten drei Monate
- Mitgliedsbescheinigung der Krankenversicherung
- Kopie des Mietvertrags / Wohnungsgeberbestätigung

Ich bitte um Zuordnung zu meiner Akte und eine kurze Eingangsbestätigung.

Mit freundlichen Grüßen
[Ihr Vor- und Nachname]`,
        vietnamese:
          "Kính gửi ông Becker, căn cứ công văn mã hồ sơ AB-32.1/2026-04711, tôi xin nộp bổ sung bản sao 4 giấy tờ được yêu cầu cho đơn gia hạn thẻ cư trú § 16a và kính đề nghị xác nhận đã tiếp nhận.",
        deliveryTip:
          "Gửi qua cổng online / email của Ausländerbehörde kèm 1 file PDF gộp đủ 4 giấy tờ, hoặc gửi bưu điện Einwurf-Einschreiben và giữ biên lai.",
      },
    },
    related: [{ id: "verlaengerung", title: "Gia hạn thẻ cư trú tại Đức" }],
    templates: [
      { id: "nop-bo-sung-giay-to", title: "Nộp bổ sung giấy tờ cho cơ quan nhà nước" },
      { id: "xin-gia-han-thoi-han", title: "Xin gia hạn thời hạn nộp giấy tờ với cơ quan nhà nước" },
    ],
  };
}
