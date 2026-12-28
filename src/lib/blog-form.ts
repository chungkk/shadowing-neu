import type { BlogKind, BlogPost } from "@/lib/blog-meta";
import { linksToText, mistakesToText, parseLinks, parseMistakes, parseQuiz, parseSections, quizToText, sectionsToText } from "@/lib/blog-format";

/** Form soạn bài ở /admin/blog: mọi ô là chữ. Trình duyệt dùng để xem trước, server dùng lại đúng hàm này lúc lưu */
export const BLOG_LEVELS: readonly BlogPost["level"][] = ["A1", "A2", "B1", "B2"];

export const FORM_KEYS = ["slug", "kind", "level", "author", "coverText", "coverEmoji", "title", "seoTitle", "description", "answer", "body", "mistakes", "quiz", "links", "queryText", "queryIntro"] as const;
export type BlogForm = Record<(typeof FORM_KEYS)[number], string>;

export const emptyBlogForm = (author: string): BlogForm => ({
  slug: "",
  kind: "cum-tu",
  level: "A2",
  author,
  coverText: "",
  coverEmoji: "",
  title: "",
  seoTitle: "",
  description: "",
  answer: "",
  body: "",
  mistakes: "",
  quiz: "",
  links: "",
  queryText: "",
  queryIntro: "",
});

export const toBlogForm = (p: BlogPost, author: string): BlogForm => ({
  slug: p.slug,
  kind: p.kind,
  level: p.level,
  author,
  coverText: p.cover?.text ?? "",
  coverEmoji: p.cover?.emoji ?? "",
  title: p.title,
  seoTitle: p.seoTitle,
  description: p.description,
  answer: p.answer,
  body: sectionsToText(p.sections),
  mistakes: mistakesToText(p.mistakes),
  quiz: quizToText(p.quiz),
  links: linksToText(p.links),
  queryText: p.realQuery.q,
  queryIntro: p.realQuery.intro,
});

export function parseBlogForm(form: BlogForm): { post: BlogPost; errors: string[] } {
  const v = (k: keyof BlogForm) => (typeof form?.[k] === "string" ? form[k].trim().slice(0, 100_000) : "");
  const body = parseSections(v("body"));
  const mistakes = parseMistakes(v("mistakes"));
  const quiz = parseQuiz(v("quiz"));
  const links = parseLinks(v("links"));
  const errors = [...body.errors, ...mistakes.errors, ...quiz.errors, ...links.errors];
  if (!v("title")) errors.unshift("Bài chưa có tiêu đề.");
  if (!v("description")) errors.push("Bài chưa có mô tả cho Google.");
  if (!v("answer")) errors.push("Bài chưa có câu trả lời ngắn ở đầu.");
  if (!body.sections.length) errors.push("Bài chưa có nội dung.");
  return {
    post: {
      slug: v("slug"),
      kind: v("kind") as BlogKind,
      level: v("level") as BlogPost["level"],
      author: v("author"),
      ...(v("coverText") || v("coverEmoji") ? { cover: { text: v("coverText"), emoji: v("coverEmoji") } } : {}),
      title: v("title"),
      seoTitle: v("seoTitle") || v("title"),
      description: v("description"),
      published: "",
      updated: "",
      answer: v("answer"),
      sections: body.sections,
      mistakes: mistakes.items,
      realQuery: { q: v("queryText"), intro: v("queryIntro") },
      quiz: quiz.items,
      links: links.items,
    },
    errors,
  };
}
