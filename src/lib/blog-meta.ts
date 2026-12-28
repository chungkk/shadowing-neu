import { BLOG_KINDS, type BlogKind, type BlogPost } from "@/content/blog/types";
import { stripGrammarMarkup } from "@/lib/grammar-markup";

/** Phần nhẹ của Góc tiếng Đức: KHÔNG import nội dung bài, để component phía trình duyệt dùng được mà không kéo theo mọi bài */
export type { BlogKind, BlogPost };
export { BLOG_KINDS };

export const BLOG_NAME = "Góc tiếng Đức";
/** Người viết mặc định của mục này */
export const BLOG_AUTHOR = "Lisa";
export const blogAuthor = (post: Pick<BlogPost, "author">) => post.author || BLOG_AUTHOR;

export type BlogStatus = "published" | "draft";

export type BlogSummary = Pick<BlogPost, "slug" | "kind" | "level" | "title" | "description" | "published" | "updated" | "cover"> & { author: string; minutes: number };

export const blogPath = (slug: string) => `/blog/${slug}`;
export const blogKindLabel = (kind: BlogKind) => BLOG_KINDS.find((k) => k.id === kind)!.label;
/** "👋" → /emoji/1f44b.webp (Fluent Emoji 3D trong public/) */
export const emojiSrc = (emoji: string) => `/emoji/${[...emoji].map((c) => c.codePointAt(0)!.toString(16).padStart(4, "0")).join("-")}.webp`;
export const coverEmojis = (emoji: string) => emoji.trim().split(/\s+/).filter(Boolean).slice(0, 2);

/** Ảnh chia sẻ; ?v= đổi khi sửa bài để mạng xã hội và CDN lấy ảnh mới */
export const blogOgImage = (post: Pick<BlogPost, "slug" | "updated">) => `/og/blog/${post.slug}?v=${post.updated}`;
/** Số đi liền chữ sau nó: không ngắt dòng "6 / cách dùng" */
export const blogTitleText = (title: string) => title.replace(/(\d) /g, "$1\u00a0");
/** 2026-12-27 → 27.12.2026 */
export const blogDate = (iso: string) => iso.split("-").reverse().join(".");

/** Mọi chữ trong bài (đã bỏ dấu định dạng), để đếm từ */
export function blogPlainText(post: BlogPost): string {
  const out: string[] = [post.answer];
  const walk = (v: unknown, key = "") => {
    if (typeof v === "string") {
      if (key !== "type" && key !== "variant" && key !== "id") out.push(v);
    } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  walk(post.sections);
  walk(post.mistakes);
  walk(post.quiz);
  return stripGrammarMarkup(out.join("\n"));
}

export const blogWordCount = (post: BlogPost) => blogPlainText(post).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
/** Phút đọc: 200 chữ / phút */
export const blogReadMinutes = (post: BlogPost) => Math.max(1, Math.round(blogWordCount(post) / 200));

/** 4.75 → "4,8" · 5 → "5" */
export const formatStars = (avg: number) => avg.toLocaleString("vi-VN", { maximumFractionDigits: 1 });

/** Mục lục: các phần có trên trang, đúng thứ tự BlogPostView hiện */
export const blogToc = (post: BlogPost) => [
  ...post.sections.map((s) => ({ id: s.id, label: stripGrammarMarkup(s.heading) })),
  ...(post.mistakes.length ? [{ id: "loi-hay-mac", label: "Lỗi người Việt hay mắc" }] : []),
  ...(post.quiz.length ? [{ id: "tu-kiem-tra", label: "Tự kiểm tra" }] : []),
];
