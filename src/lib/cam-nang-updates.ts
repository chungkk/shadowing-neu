/**
 * Mục "Cập nhật luật": các mốc thay đổi quy định đã được đối chiếu trong bài cẩm nang tương ứng.
 * Thêm mục mới: chỉ ghi mốc đã có trong bài (và nguồn của bài), mới nhất ở trên cùng.
 */
export type CamNangUpdate = {
  /** Ngày hiệu lực YYYY-MM-DD */
  effective: string;
  title: string;
  body: string;
  law?: string;
  /** id bài cẩm nang có giải thích chi tiết */
  articleId: string;
  /** Nguồn công bố chính thức (tùy chọn) */
  source?: {
    title: string;
    url: string;
  };
};

export const CAM_NANG_UPDATES: CamNangUpdate[] = [
  {
    effective: "2027-01-01",
    title: "Lương tối thiểu tăng lên 14,60 €/giờ",
    body: "Mức lương tối thiểu pháp định tăng từ 13,90 € lên 14,60 € brutto mỗi giờ. Hãy đối chiếu bảng lương tháng 1/2027 của bạn.",
    law: "§ 1 MiLoV5",
    articleId: "arbeitsrechte-grundlagen",
    source: {
      title: "Bundesregierung – Mindestlohn",
      url: "https://www.bundesregierung.de/",
    },
  },
  {
    effective: "2027-01-01",
    title: "Ngưỡng Minijob tăng lên 633 €/tháng (7.596 €/năm)",
    body: "Vì ngưỡng Minijob gắn trực tiếp với lương tối thiểu, từ 01/01/2027 mức thu nhập tối đa cho Minijob tăng từ 603 € lên 633 €/tháng.",
    law: "§ 8 Abs. 1a SGB IV",
    articleId: "arbeiten-studium-16b",
    source: {
      title: "Minijob-Zentrale",
      url: "https://www.minijob-zentrale.de/",
    },
  },
  {
    effective: "2027-01-01",
    title: "Lương học nghề tối thiểu năm 1 tăng lên 764 €/tháng",
    body: "Các hợp đồng học nghề (Ausbildung) bắt đầu trong năm 2027 áp dụng mức lương học nghề tối thiểu (Mindestausbildungsvergütung) năm 1 là 764 €/tháng (tăng từ 724 € của khoá 2026).",
    law: "§ 17 Abs. 2 BBiG",
    articleId: "bab-bafoeg",
    source: {
      title: "BIBB – Mindestausbildungsvergütung",
      url: "https://www.bibb.de/",
    },
  },
  {
    effective: "2026-10-30",
    title: "Thị trường Ausbildung 2025/26 chạm đáy kỷ lục (Báo cáo BA)",
    body: "Theo báo cáo ngày 30/10/2026 của Bundesagentur für Arbeit: số chỗ học nghề giảm 6,4% còn 453.000 chỗ; chỉ 179.000 ứng viên bắt đầu học (40% – thấp nhất từ năm 1990) và chưa tới 1/3 ứng viên nước ngoài trúng tuyển. Nên chuẩn bị hồ sơ và nộp sớm hơn thường lệ.",
    articleId: "pruefungen-ihk-hwk",
    source: {
      title: "Bundesagentur für Arbeit – Situation auf dem Ausbildungsmarkt (PDF)",
      url: "https://statistik.arbeitsagentur.de/DE/Statischer-Content/Statistiken/Fachstatistiken/Ausbildungsmarkt/Generische-Publikationen/AM-kompakt-Situation-Ausbildungsmarkt.pdf",
    },
  },
  {
    effective: "2026-07-01",
    title: "Hồ sơ visa đoàn tụ gia đình tại Việt Nam nộp hoàn toàn qua Auslandsportal",
    body: "Từ 01/07/2026, Đại sứ quán Đức tại Hà Nội và Tổng Lãnh sự quán Đức tại TP. Hồ Chí Minh chỉ tiếp nhận hồ sơ đoàn tụ gia đình trực tuyến qua cổng Auslandsportal (digital.diplo.de/visa). Giấy tờ Việt Nam vẫn cần hợp pháp hoá lãnh sự và dịch tiếng Đức.",
    articleId: "familiennachzug",
    source: {
      title: "Auslandsportal – Auswärtiges Amt",
      url: "https://digital.diplo.de/visa",
    },
  },
  {
    effective: "2026-03-17",
    title: "SCHUFA áp dụng thang điểm tín dụng mới 100–999",
    body: "Từ 17/03/2026, SCHUFA chuyển sang thang điểm mới 100–999 và hiển thị trực tiếp trong bản sao dữ liệu miễn phí (Datenkopie nach Art. 15 DSGVO).",
    law: "Art. 15 DSGVO",
    articleId: "schufa-auskunft",
    source: {
      title: "SCHUFA – Datenkopie nach Art. 15 DSGVO",
      url: "https://www.meineschufa.de/de/datenkopie",
    },
  },
  {
    effective: "2026-01-01",
    title: "Kindergeld tăng lên 259 €/tháng cho mỗi con",
    body: "Mức Kindergeld tăng thêm 4 €. Người đang nhận không cần nộp đơn lại, Familienkasse tự điều chỉnh.",
    law: "§ 66 Abs. 1 EStG",
    articleId: "kindergeld",
  },
  {
    effective: "2026-01-01",
    title: "Lương tối thiểu 13,90 €/giờ, Minijob tối đa 603 €/tháng",
    body: "Ngưỡng Minijob đi theo lương tối thiểu nên tăng lên 603 €/tháng (7.236 €/năm). Sinh viên làm thêm cần tính lại số giờ để không vượt ngưỡng.",
    law: "§ 8 Abs. 1a SGB IV",
    articleId: "arbeiten-studium-16b",
  },
  {
    effective: "2026-01-01",
    title: "Lương học nghề tối thiểu năm 1 đạt 724 €/tháng & Deutschlandticket 63 €/tháng",
    body: "Khoá Ausbildung bắt đầu trong năm 2026 có mức lương học nghề tối thiểu năm 1 là 724 €/tháng (BIBB). Cùng thời điểm, vé tàu xe toàn nước Đức Deutschlandticket có giá 63 €/tháng trong năm 2026 (cần huỷ chậm nhất ngày 10 nếu không dùng tháng sau).",
    law: "§ 17 Abs. 2 BBiG",
    articleId: "bab-bafoeg",
    source: {
      title: "BIBB – Mindestausbildungsvergütung",
      url: "https://www.bibb.de/",
    },
  },
  {
    effective: "2026-01-01",
    title: "Mức miễn thuế cơ bản 12.348 €/năm",
    body: "Thu nhập chịu thuế đến mức này không phải nộp thuế thu nhập. Người làm thêm bị khấu trừ trước có thể khai thuế để nhận lại.",
    law: "§ 32a Abs. 1 EStG",
    articleId: "steuererklaerung",
  },
  {
    effective: "2026-01-01",
    title: "Tư vấn lao động miễn phí Faire Integration thành luật",
    body: "Công dân nước thứ ba được tư vấn miễn phí toàn quốc về luật lao động và bảo hiểm xã hội; chủ lao động phải báo cho người mới bằng văn bản chậm nhất vào ngày làm việc đầu tiên.",
    law: "§ 45b, § 45c AufenthG",
    articleId: "arbeitsrechte-grundlagen",
  },
  {
    effective: "2026-01-01",
    title: "Sperrkonto cho du học sinh: 992 €/tháng",
    body: "Mức chứng minh tài chính theo BAföG tối đa là 992 €/tháng, tương đương 11.904 €/năm, chưa tính phí của nhà cung cấp.",
    law: "§ 2 Abs. 3 AufenthG",
    articleId: "basiskonto-sperrkonto",
  },
  {
    effective: "2025-05-01",
    title: "Thẻ cư trú eAT chỉ nhận ảnh sinh trắc kỹ thuật số",
    body: "Ảnh giấy không còn được chấp nhận. Bạn chụp tại máy tự phục vụ ở Ausländerbehörde hoặc ở hiệu ảnh được chứng nhận (ảnh gửi lên hệ thống bằng mã QR).",
    articleId: "verlaengerung",
  },
];

export function listCamNangUpdates(): CamNangUpdate[] {
  return [...CAM_NANG_UPDATES].sort((a, b) => b.effective.localeCompare(a.effective));
}
