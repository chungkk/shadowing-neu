import "server-only";
import { BLOG_POSTS } from "@/content/blog";
import { dbConn } from "@/lib/db";
import { todayBerlin } from "@/lib/tz";
import { blogAuthor, blogReadMinutes, type BlogPost, type BlogStatus, type BlogSummary } from "@/lib/blog-meta";

/**
 * Bài của Góc tiếng Đức — chỉ dùng ở server, đọc DB nên trang gọi phải `await connection()` trước (lúc build chưa có DB thật).
 * Component "use client" thì import từ lib/blog-meta.
 *
 * Nguồn: bài trong mã nguồn (content/blog) + bảng blog_posts. Dòng trong bảng thay bài cùng địa chỉ; status 'deleted' = đã xoá
 * (giữ dòng để bài trong mã nguồn không hiện lại).
 */
export * from "@/lib/blog-meta";

export type StoredPost = { post: BlogPost; status: BlogStatus };

function allPosts(): StoredPost[] {
  const rows = dbConn().prepare("SELECT slug, status, data FROM blog_posts ORDER BY created_at DESC").all() as { slug: string; status: string; data: string }[];
  const stored = new Set(rows.map((r) => r.slug));
  const list: StoredPost[] = [
    ...rows.filter((r) => r.status !== "deleted").map((r) => {
      const post = JSON.parse(r.data) as BlogPost;
      // Bài lưu trước khi có ảnh bìa: lấy bìa của bài cùng địa chỉ trong mã nguồn
      const cover = post.cover ?? BLOG_POSTS.find((p) => p.slug === r.slug)?.cover;
      return { post: cover ? { ...post, cover } : post, status: r.status as BlogStatus };
    }),
    ...BLOG_POSTS.filter((p) => !stored.has(p.slug)).map((post) => ({ post, status: "published" as const })),
  ];
  // Mới nhất trước; cùng ngày thì bài viết trên web trước, rồi theo thứ tự trong content/blog/index.ts
  return list.sort((a, b) => b.post.published.localeCompare(a.post.published));
}

/** Đã bật đăng nhưng chưa tới ngày hẹn */
export const isScheduled = ({ post, status }: StoredPost, today = todayBerlin()) => status === "published" && post.published > today;

function livePosts(): BlogPost[] {
  const today = todayBerlin();
  return allPosts().filter((p) => p.status === "published" && !isScheduled(p, today)).map((p) => p.post);
}
const summary = (p: BlogPost): BlogSummary => {
  const { slug, kind, level, title, description, published, updated, cover } = p;
  return { slug, kind, level, title, description, published, updated, cover, author: blogAuthor(p), minutes: blogReadMinutes(p) };
};

export const listBlogPosts = livePosts;
export const listBlogSummaries = (): BlogSummary[] => livePosts().map(summary);
export const getBlogPost = (slug: string): BlogPost | null => livePosts().find((p) => p.slug === slug) ?? null;
/** Ngày sửa gần nhất của cả mục, cho sitemap */
export const blogUpdated = () => livePosts().reduce((max, p) => (p.updated > max ? p.updated : max), "") || undefined;

/** Bài nên đọc tiếp: cùng dạng trước, rồi cùng trình độ, rồi mới nhất; bỏ bài đã có trong mục "Đọc tiếp" */
export function relatedPosts(post: BlogPost, max = 3): BlogSummary[] {
  const linked = new Set(post.links.map((l) => l.href));
  const score = (p: BlogPost) => (p.kind === post.kind ? 2 : 0) + (p.level === post.level ? 1 : 0);
  return livePosts()
    .filter((p) => p.slug !== post.slug && !linked.has(`/blog/${p.slug}`))
    .sort((a, b) => score(b) - score(a))
    .slice(0, max)
    .map(summary);
}

/** Bài blog có link tới trang này (vd "/ngu-phap/cach-3-dativ") → trang đó link ngược lại */
export function postsLinkingTo(path: string): BlogSummary[] {
  return livePosts()
    .filter((p) => p.links.some((l) => l.href === path) || JSON.stringify([p.answer, p.sections, p.mistakes]).includes(`](${path})`))
    .map(summary);
}

// ---- Quản trị ----

export const listStoredPosts = allPosts;
export const getStoredPost = (slug: string): StoredPost | null => allPosts().find((p) => p.post.slug === slug) ?? null;

/** Địa chỉ đã dùng, kể cả bài đã xoá (link cũ có thể còn trên Google → không cho bài khác lấy lại) */
export const blogSlugTaken = (slug: string) =>
  BLOG_POSTS.some((p) => p.slug === slug) || !!dbConn().prepare("SELECT 1 FROM blog_posts WHERE slug = ?").get(slug);

export function saveStoredPost(post: BlogPost, status: BlogStatus) {
  dbConn()
    .prepare(
      `INSERT INTO blog_posts (slug, status, data, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (slug) DO UPDATE SET status = excluded.status, data = excluded.data, updated_at = excluded.updated_at`,
    )
    .run(post.slug, status, JSON.stringify(post), Date.now(), Date.now());
}

/** Xoá bài cùng mọi bình luận và lượt chấm sao của bài */
export function deleteStoredPost(slug: string) {
  const stored = getStoredPost(slug);
  if (!stored) return;
  const db = dbConn();
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("DELETE FROM blog_comments WHERE slug = ?").run(slug);
    db.prepare("DELETE FROM blog_ratings WHERE slug = ?").run(slug);
    db.prepare(
      `INSERT INTO blog_posts (slug, status, data, created_at, updated_at) VALUES (?, 'deleted', '{}', ?, ?)
       ON CONFLICT (slug) DO UPDATE SET status = 'deleted', data = '{}', updated_at = excluded.updated_at`,
    ).run(slug, Date.now(), Date.now());
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
