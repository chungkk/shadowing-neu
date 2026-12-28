import type { GrammarLevel, GrammarMistake, GrammarQuizItem, GrammarSection } from "@/content/grammar/types";

/** Dạng bài của mục "Góc tiếng Đức" (/blog) */
export const BLOG_KINDS = [
  { id: "cum-tu", label: "Cụm từ & thành ngữ" },
  { id: "phan-biet", label: "Phân biệt từ" },
  { id: "tu-nho", label: "Từ nhỏ khó dịch" },
  { id: "tinh-huong", label: "Câu theo tình huống" },
  { id: "loi-hay-gap", label: "Lỗi hay gặp" },
] as const;
export type BlogKind = (typeof BLOG_KINDS)[number]["id"];

export type BlogPost = {
  /** Địa chỉ /blog/<slug> — đã đăng thì không đổi */
  slug: string;
  kind: BlogKind;
  level: GrammarLevel;
  /** Ảnh bìa: cụm tiếng Đức ngắn + hình có trong public/emoji. Bài phân biệt: hai vế "kennen | wissen", hai hình cách nhau dấu cách */
  cover?: { text: string; emoji: string };
  /** Tên người viết hiện trên bài; bỏ trống = BLOG_AUTHOR (lib/blog-meta.ts) */
  author?: string;
  /** Tiêu đề trên trang (h1), viết giống câu người ta gõ tìm */
  title: string;
  /** Tiêu đề trên Google, tối đa 58 ký tự (layout thêm "| HalloVN") */
  seoTitle: string;
  /** Mô tả trên Google và trên thẻ bài, 90–160 ký tự */
  description: string;
  /** YYYY-MM-DD, ngày tương lai = hẹn ngày đăng; bản nháp chưa đăng lần nào thì để "" */
  published: string;
  updated: string;
  /** Câu trả lời ngắn ngay đầu bài; hỗ trợ **đậm** và *nghiêng* */
  answer: string;
  /** Nội dung chính, cùng khối và cách đánh dấu với bài Ngữ pháp */
  sections: GrammarSection[];
  mistakes: GrammarMistake[];
  /** Từ khoá tìm câu thật trong kho Tra câu (kiểm tra ở /tra-cau trước: phải có vài nguồn trở lên). q rỗng = không có mục này */
  realQuery: { q: string; intro: string };
  quiz: GrammarQuizItem[];
  /** Đọc tiếp: trang liên quan trong web (link nội bộ) */
  links: { href: string; label: string }[];
};
