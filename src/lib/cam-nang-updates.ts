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
};

export const CAM_NANG_UPDATES: CamNangUpdate[] = [
  {
    effective: "2027-01-01",
    title: "Lương tối thiểu tăng lên 14,60 €/giờ",
    body: "Mức lương tối thiểu pháp định tăng từ 13,90 € lên 14,60 € brutto mỗi giờ. Hãy đối chiếu bảng lương tháng 1/2027 của bạn.",
    law: "§ 1 MiLoV5",
    articleId: "arbeitsrechte-grundlagen",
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
