import "server-only";
import { BLOG_AUTHOR } from "@/lib/blog-meta";
import { dbConn } from "@/lib/db";

/**
 * Bình luận dưới bài Góc tiếng Đức (bảng blog_comments). Một tầng trả lời: trả lời một câu trả lời thì vẫn nằm dưới bình luận gốc.
 * visible = đang hiện · pending = chờ duyệt (có link) · hidden = admin ẩn · removed = đã xoá nhưng còn câu trả lời (chỉ giữ chỗ, không còn chữ)
 */
export type CommentStatus = "visible" | "pending" | "hidden" | "removed";
export type BlogComment = {
  id: number;
  slug: string;
  parentId: number | null;
  userId: number | null;
  userName: string;
  isAdmin: boolean;
  body: string;
  status: CommentStatus;
  at: number;
};
export type CommentThread = BlogComment & { replies: BlogComment[] };

export const COMMENT_MAX = 2000;
/** Số bình luận gốc hiện dưới một bài (mới nhất) */
const MAX_THREADS = 200;

/** Có địa chỉ web → chờ admin duyệt (rác quảng cáo hầu như luôn kèm link): https…, www…, ten.com, bit.ly/abc */
const HAS_LINK = /https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|vn|de|eu|info|shop|xyz|top|online|site|club|io|me|ru|cn|co|app|pro|gg|ly|link)\b|\b[a-z0-9-]+\.[a-z]{2,}\/\S/i;
export const hasLink = (text: string) => HAS_LINK.test(text);

/** Người đọc đặt tên trùng tác giả / trang → ghi rõ là người đọc. Làm lúc hiện nên đổi tên sau khi bình luận cũng không lách được */
export function publicName(name: string, isAdmin: boolean): string {
  if (isAdmin) return name;
  const plain = name.normalize("NFKD").replace(/[^\p{L}]/gu, "").toLowerCase();
  return plain === BLOG_AUTHOR.toLowerCase() || /hallovn|admin|quantri/.test(plain) ? `${name} (người đọc)` : name;
}

type Row = { id: number; slug: string; parent_id: number | null; user_id: number | null; name: string | null; role: string | null; body: string; status: CommentStatus; at: number };
const SELECT = "SELECT c.id, c.slug, c.parent_id, c.user_id, c.body, c.status, c.at, u.name, u.role FROM blog_comments c LEFT JOIN users u ON u.id = c.user_id";
const toComment = (r: Row): BlogComment => ({
  id: r.id,
  slug: r.slug,
  parentId: r.parent_id,
  userId: r.user_id,
  userName: publicName(r.name ?? "", r.role === "admin"),
  isAdmin: r.role === "admin",
  body: r.body,
  status: r.status,
  at: r.at,
});

export function getComment(id: number): BlogComment | null {
  const r = dbConn().prepare(`${SELECT} WHERE c.id = ?`).get(id) as Row | undefined;
  return r ? toComment(r) : null;
}

/** Bình luận hiện dưới bài: cái đang hiện + cái chờ duyệt của chính người xem. Gốc mới nhất trước, trả lời cũ trước */
export function commentThreads(slug: string, viewerId: number | null): CommentThread[] {
  const rows = (
    dbConn()
      .prepare(`${SELECT} WHERE c.slug = ? AND (c.status IN ('visible', 'removed') OR (c.status = 'pending' AND c.user_id = ?))
         AND COALESCE(c.parent_id, c.id) IN (SELECT id FROM blog_comments WHERE slug = ? AND parent_id IS NULL ORDER BY id DESC LIMIT ${MAX_THREADS}) ORDER BY c.id`)
      .all(slug, viewerId ?? -1, slug) as Row[]
  ).map(toComment);
  const roots = rows.filter((c) => c.parentId === null).map((c) => ({ ...c, replies: rows.filter((r) => r.parentId === c.id) }));
  return roots.filter((c) => c.status !== "removed" || c.replies.length).reverse();
}

/** Trả về id, hoặc null khi vừa gửi y hệt (bấm hai lần) */
export function addComment(c: { slug: string; userId: number; parentId: number | null; body: string; status: "visible" | "pending" }): number | null {
  const db = dbConn();
  const now = Date.now();
  if (db.prepare("SELECT 1 FROM blog_comments WHERE user_id = ? AND slug = ? AND body = ? AND at > ?").get(c.userId, c.slug, c.body, now - 10 * 60_000)) return null;
  return Number(
    db.prepare("INSERT INTO blog_comments (slug, parent_id, user_id, body, status, at) VALUES (?, ?, ?, ?, ?, ?)").run(c.slug, c.parentId, c.userId, c.body, c.status, now).lastInsertRowid,
  );
}

/** Đổi trạng thái; bình luận đã xoá thì không khôi phục được */
export function setCommentStatus(id: number, status: "visible" | "hidden") {
  dbConn().prepare("UPDATE blog_comments SET status = ? WHERE id = ? AND status != 'removed'").run(status, id);
}

/** Xoá hẳn; còn câu trả lời của người khác thì giữ chỗ trống để cuộc nói chuyện không đứt */
export function deleteComment(id: number) {
  const db = dbConn();
  const c = getComment(id);
  if (!c) return;
  if (db.prepare("SELECT 1 FROM blog_comments WHERE parent_id = ? LIMIT 1").get(id)) {
    db.prepare("UPDATE blog_comments SET user_id = NULL, body = '', status = 'removed' WHERE id = ?").run(id);
    return;
  }
  db.prepare("DELETE FROM blog_comments WHERE id = ?").run(id);
  // Câu trả lời cuối cùng của một chỗ trống vừa bị xoá → dọn luôn chỗ trống
  if (c.parentId !== null)
    db.prepare("DELETE FROM blog_comments WHERE id = ? AND status = 'removed' AND NOT EXISTS (SELECT 1 FROM blog_comments r WHERE r.parent_id = ?)").run(c.parentId, c.parentId);
}

export type CommentFilter = "pending" | "visible" | "hidden" | "all";

export function listComments(filter: CommentFilter, limit = 200): BlogComment[] {
  const rows = dbConn()
    .prepare(`${SELECT} WHERE c.status != 'removed' AND (? = 'all' OR c.status = ?) ORDER BY c.id DESC LIMIT ?`)
    .all(filter, filter, limit) as Row[];
  return rows.map(toComment);
}

export function commentCounts(): Record<"pending" | "visible" | "hidden", number> {
  const counts = { pending: 0, visible: 0, hidden: 0 };
  for (const r of dbConn().prepare("SELECT status, COUNT(*) AS n FROM blog_comments WHERE status != 'removed' GROUP BY status").all() as { status: keyof typeof counts; n: number }[])
    counts[r.status] = r.n;
  return counts;
}

/** Số bình luận đang hiện của từng bài */
export function commentCountBySlug(): Map<string, number> {
  const rows = dbConn().prepare("SELECT slug, COUNT(*) AS n FROM blog_comments WHERE status = 'visible' GROUP BY slug").all() as { slug: string; n: number }[];
  return new Map(rows.map((r) => [r.slug, r.n]));
}
