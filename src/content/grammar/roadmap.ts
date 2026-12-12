import type { GrammarLevel } from "./types";

/** Lộ trình học: thứ tự nên học trong từng trình độ (khác thứ tự 9 chương). Chỉ gợi ý — không khoá bài nào. */
export const GRAMMAR_ROADMAP: { level: GrammarLevel; title: string; goal: string; slugs: string[] }[] = [
  {
    level: "A1",
    title: "Nền tảng câu tiếng Đức",
    goal: "Tự giới thiệu, hỏi đáp và kể chuyện hằng ngày bằng câu đơn đúng trật tự.",
    slugs: [
      "dong-tu-co-ban-sein-va-haben",
      "thi-hien-tai-praesens",
      "menh-de-chinh-vi-tri-1-va-chu-ngu",
      "dat-cau-hoi-trong-tieng-duc",
      "danh-tu-va-giong-der-die-das",
      "mao-tu-xac-dinh-va-khong-xac-dinh",
      "so-nhieu-danh-tu",
      "mao-tu-phu-dinh-kein-va-nullartikel",
      "bon-cach-trong-tieng-duc-va-nominativ",
      "cach-4-akkusativ",
      "dong-tu-manh-doi-nguyen-am",
      "dong-tu-khuyet-thieu-modalverben",
      "dong-tu-tach-va-khong-tach",
      "mao-tu-so-huu-possessivartikel",
      "cach-3-dativ",
      "dai-tu-nhan-xung-personalpronomen",
      "tong-quan-gioi-tu-va-gop-mao-tu",
      "thuc-menh-lenh-imperativ",
      "thi-qua-khu-perfekt",
      "trang-tu-va-phan-biet-voi-tinh-tu",
    ],
  },
  {
    level: "A2",
    title: "Nối câu và miêu tả",
    goal: "Kể chuyện đã qua, nêu lý do, so sánh và nói chính xác nơi chốn, thời gian.",
    slugs: [
      "khung-cau-satzklammern",
      "phu-dinh-va-vi-tri-cua-nicht",
      "phan-tu-1-va-phan-tu-2",
      "thi-qua-khu-praeteritum-va-so-sanh-perfekt",
      "gioi-tu-chi-noi-chon-lokal",
      "gioi-tu-chi-thoi-gian-temporal",
      "dai-tu-phan-than-reflexivpronomen",
      "dong-tu-phan-than-reflexive-verben",
      "menh-de-phu-nebensaetze-va-dass-ob",
      "menh-de-nguyen-nhan-nhuong-bo-dieu-kien",
      "danh-tu-ghep",
      "he-thong-bien-cach-mot-bang-duy-nhat",
      "tinh-tu-va-chia-duoi-adjektivdeklination",
      "bon-buoc-chia-duoi-tinh-tu",
      "so-sanh-tinh-tu-komparativ-superlativ",
      "dai-tu-so-huu-possessivpronomen",
      "dai-tu-chi-dinh-demonstrativpronomen",
      "trang-tu-chi-thoi-gian-temporal",
      "trang-tu-noi-chon-va-hin-her",
      "thi-tuong-lai-1-futur-1",
      "konjunktiv-2-gia-dinh-va-lich-su",
    ],
  },
  {
    level: "B1",
    title: "Câu phức và diễn đạt linh hoạt",
    goal: "Dùng mệnh đề quan hệ, mục đích, thời gian và thể bị động trong công việc, giấy tờ.",
    slugs: [
      "cach-2-genitiv",
      "bon-buoc-chon-cach-va-n-deklination",
      "dong-tu-voi-bo-ngu",
      "dai-tu-quan-he-relativpronomen",
      "menh-de-quan-he-lien-tu-va-infinitiv",
      "menh-de-muc-dich-ket-qua-phuong-thuc",
      "menh-de-thoi-gian-va-als-hay-wenn",
      "thi-qua-khu-tien-hoan-thanh-plusquamperfekt",
      "trang-tu-lien-ket-konjunktionaladverbien",
      "dong-tu-werden-va-lassen",
      "the-bi-dong-passiv",
      "dai-tu-bat-dinh-va-es",
      "phan-tu-lam-tinh-tu-va-danh-tu-hoa",
      "cau-tao-tinh-tu-adjektivbildung",
    ],
  },
  {
    level: "B2",
    title: "Sắc thái và văn phong",
    goal: "Đọc báo, tường thuật lại lời người khác và nói tự nhiên như người bản xứ.",
    slugs: ["tieu-tu-va-tieu-tu-tinh-thai-modalpartikel", "konjunktiv-1-cau-tuong-thuat", "thi-tuong-lai-2-futur-2"],
  },
];

/** Thứ tự học của cả lộ trình A1 → B2 */
export const ROADMAP_ORDER: string[] = GRAMMAR_ROADMAP.flatMap((s) => s.slugs);

/** Bài nên học tiếp: bài chưa xong đầu tiên sau `afterSlug`, hết thì quay lại từ đầu lộ trình. null = đã xong hết. */
export function nextInRoadmap(done: ReadonlySet<string>, afterSlug?: string): string | null {
  const from = afterSlug ? ROADMAP_ORDER.indexOf(afterSlug) + 1 : 0;
  const order = [...ROADMAP_ORDER.slice(from), ...ROADMAP_ORDER.slice(0, from)];
  return order.find((s) => s !== afterSlug && !done.has(s)) ?? null;
}
