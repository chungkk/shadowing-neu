"use server";

import { existsSync } from "node:fs";
import path from "node:path";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { BLOG_KINDS, BLOG_AUTHOR, blogDate, blogSlugTaken, coverEmojis, deleteStoredPost, emojiSrc, getStoredPost, listStoredPosts, saveStoredPost, type BlogPost, type BlogStatus } from "@/lib/blog";
import { deleteComment, setCommentStatus } from "@/lib/blog-comments";
import { BLOG_LEVELS, parseBlogForm, type BlogForm } from "@/lib/blog-form";
import { ALL_GRAMMAR_LESSONS } from "@/lib/grammar";
import { todayBerlin } from "@/lib/tz";

export type SaveResult = { errors?: string[]; ok?: string };

/** Trùng đường dẫn cố định dưới /admin/blog hoặc /blog */
const RESERVED = new Set(["moi", "binh-luan", "rss"]);

/** Link sang bài blog / ngữ pháp không có thật → báo ngay lúc lưu, tránh link gãy trên trang */
function deadLinks(post: BlogPost): string[] {
  const known = new Set([...listStoredPosts().map((p) => `/blog/${p.post.slug}`), ...ALL_GRAMMAR_LESSONS.map((l) => `/ngu-phap/${l.slug}`), `/blog/${post.slug}`]);
  const inBody = [...JSON.stringify([post.answer, post.sections, post.mistakes, post.quiz]).matchAll(/\]\((\/[^)\s]*)\)/g)].map((m) => m[1]);
  return [...new Set([...post.links.map((l) => l.href), ...inBody])].map((h) => h.split(/[?#]/)[0]).filter((h) => /^\/(blog|ngu-phap)\/./.test(h) && !known.has(h));
}

/** slug = null: bài mới. bump: ghi ngày sửa là hôm nay */
export async function savePost(slug: string | null, form: BlogForm, status: BlogStatus, bump: boolean): Promise<SaveResult> {
  await requireAdmin();
  const old = slug === null ? null : getStoredPost(slug);
  if (slug !== null && !old) return { errors: ["Bài này đã bị xoá."] };

  const { post: parsed, errors } = parseBlogForm(form);
  if (!BLOG_KINDS.some((k) => k.id === parsed.kind)) errors.push("Chọn dạng bài.");
  if (!BLOG_LEVELS.includes(parsed.level)) errors.push("Chọn trình độ.");
  if (old) parsed.slug = old.post.slug; // địa chỉ đã có thì không đổi
  else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(parsed.slug) || parsed.slug.length > 80) errors.push("Địa chỉ bài chỉ gồm chữ thường không dấu, số và dấu gạch ngang.");
  else if (RESERVED.has(parsed.slug) || blogSlugTaken(parsed.slug)) errors.push("Địa chỉ bài này đã được dùng, chọn địa chỉ khác.");
  for (const e of coverEmojis(parsed.cover?.emoji ?? ""))
    if (!existsSync(path.join(process.cwd(), "public", "emoji", path.basename(emojiSrc(e))))) errors.push(`Ảnh bìa: chưa có hình cho ${e}, chọn emoji khác.`);
  for (const h of deadLinks(parsed)) errors.push(`Link ${h} không có thật.`);
  if (errors.length) return { errors };

  const today = todayBerlin();
  const published = old?.post.published || (status === "published" ? today : "");
  // Ngày sửa chỉ tính từ lúc đăng; bài đăng lần đầu thì trùng ngày đăng
  const updated = !published ? "" : !old?.post.published || bump ? (published > today ? published : today) : old.post.updated;
  saveStoredPost({ ...parsed, author: parsed.author || BLOG_AUTHOR, published, updated }, status);
  if (!old) redirect(`/admin/blog/${parsed.slug}`);
  refresh();
  if (status === "published" && published > today) return { ok: `Đã lưu. Bài tự hiện trên web ngày ${blogDate(published)}.` };
  return { ok: status === "published" ? "Đã lưu và đang hiện trên web." : "Đã lưu bản nháp, chưa hiện trên web." };
}

export async function setPostStatus(slug: string, status: BlogStatus) {
  await requireAdmin();
  const stored = getStoredPost(slug);
  if (!stored || (status !== "published" && status !== "draft")) return;
  const post = stored.post.published || status === "draft" ? stored.post : { ...stored.post, published: todayBerlin(), updated: todayBerlin() };
  saveStoredPost(post, status);
  refresh();
}

/** Bài đang hẹn ngày → hiện luôn từ hôm nay */
export async function publishNow(slug: string) {
  await requireAdmin();
  const stored = getStoredPost(slug);
  if (!stored) return;
  saveStoredPost({ ...stored.post, published: todayBerlin(), updated: todayBerlin() }, "published");
  refresh();
}

export async function removePost(slug: string) {
  await requireAdmin();
  deleteStoredPost(slug);
  redirect("/admin/blog");
}

export async function moderateComment(id: number, status: "visible" | "hidden") {
  await requireAdmin();
  if (status !== "visible" && status !== "hidden") return;
  setCommentStatus(id, status);
  refresh();
}

export async function removeComment(id: number) {
  await requireAdmin();
  deleteComment(id);
  refresh();
}
