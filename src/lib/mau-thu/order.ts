/**
 * Thứ tự khoa học cho 5 nhóm và 38 mẫu thư & tờ khai theo trình tự thực tế tại Đức.
 * Module thuần không phụ thuộc alias `@/` để `node --test` có thể import trực tiếp.
 */
export const MAU_THU_CATEGORY_ORDER: readonly string[] = [
  "co-quan-nha-nuoc",
  "viec-lam-hoc-nghe",
  "nha-o",
  "hop-dong-tien",
  "to-khai",
] as const;

export const MAU_THU_TEMPLATE_ORDER: readonly string[] = [
  // 1. Cơ quan nhà nước & Cư trú (5): Xin lịch hẹn → Nộp bổ sung → Xin gia hạn hạn chót → Hỏi tiến độ → Khiếu nại giữ hạn
  "xin-lich-gia-han-the",
  "nop-bo-sung-giay-to",
  "xin-gia-han-thoi-han",
  "hoi-tinh-trang-ho-so",
  "khieu-nai-quyet-dinh-widerspruch",
  // 2. Việc làm & Học nghề (13): Xin việc & nhận việc → Trong quá trình làm → Lương bổng → Nghỉ việc & Giấy chứng nhận
  "cv-thu-xin-viec",
  "nho-chu-dien-erklaerung",
  "bao-om-email",
  "xin-nghi-phep",
  "xin-nghi-di-hen-co-quan",
  "xin-phep-lam-them",
  "bao-nghi-cham-con-elternzeit",
  "yeu-cau-bang-luong",
  "doi-luong-cham-tra",
  "xin-nghi-viec",
  "xin-xac-nhan-ngay-phep",
  "xin-giay-chung-nhan-lam-viec",
  "xin-giay-chung-nhan-hoc-nghe",
  // 3. Nhà ở & Sinh hoạt (7): Dọn vào → Đang ở & Chi phí → Dọn ra & Hoàn cọc
  "xin-giay-xac-nhan-chu-nha",
  "huy-phi-truyen-hinh-rundfunkbeitrag",
  "bao-hu-hong-can-ho",
  "xin-xem-chung-tu-nebenkosten",
  "xin-phep-cho-thue-lai-phong",
  "cham-dut-hop-dong-thue-nha",
  "doi-tien-dat-coc-nha",
  // 4. Ngân hàng, Hợp đồng & Tín dụng (7): Mở tài khoản & Dữ liệu → Đổi địa chỉ & Huỷ hợp đồng → Trả góp & Phản đối đòi nợ
  "de-nghi-mo-tai-khoan-basiskonto",
  "yeu-cau-du-lieu-ca-nhan-dsgvo",
  "bao-doi-dia-chi-moi",
  "huy-hop-dong-dich-vu",
  "rut-lai-don-hang-online-widerruf",
  "xin-tra-gop-ratenzahlung",
  "phan-doi-thu-doi-no-inkasso",
  // 5. Hướng dẫn điền tờ khai (6): Mới sang Đức → Gia hạn & Trợ cấp
  "to-khai-anmeldung",
  "to-khai-krankenkasse",
  "to-khai-gia-han-cu-tru",
  "to-khai-rundfunkbeitrag",
  "to-khai-tro-cap-bab",
  "to-khai-kindergeld",
] as const;

const TEMPLATE_ORDER_MAP = new Map<string, number>(MAU_THU_TEMPLATE_ORDER.map((id, i) => [id, i]));

export function mauThuTemplateOrder(id: string): number {
  return TEMPLATE_ORDER_MAP.get(id) ?? 999;
}
