import "server-only";
import { dbConn } from "@/lib/db";

/**
 * Chấm sao bài Góc tiếng Đức (bảng blog_ratings). Mỗi người một lượt cho mỗi bài, chấm lại thì thay lượt cũ.
 * voter: "u:<id tài khoản>" hoặc "g:<mã ngẫu nhiên trong cookie blog_reader>" với khách.
 * Không khai aggregateRating trong JSON-LD: Google không hiện sao cho bài viết (BlogPosting) và báo lỗi loại dữ liệu trong Search Console.
 */
export type Rating = { avg: number; count: number };

/** Cookie của khách: chỉ đặt khi khách bấm chấm sao */
export const READER_COOKIE = "blog_reader";
export const guestVoter = (cookie: string | undefined) => (cookie && /^[0-9a-f-]{36}$/.test(cookie) ? `g:${cookie}` : null);

const NONE: Rating = { avg: 0, count: 0 };

/** Điểm trung bình của từng bài */
export function ratingBySlug(): Map<string, Rating> {
  const rows = dbConn().prepare("SELECT slug, AVG(stars) AS avg, COUNT(*) AS count FROM blog_ratings GROUP BY slug").all() as (Rating & { slug: string })[];
  return new Map(rows.map((r) => [r.slug, { avg: r.avg, count: r.count }]));
}

export function ratingOf(slug: string): Rating {
  const r = dbConn().prepare("SELECT AVG(stars) AS avg, COUNT(*) AS count FROM blog_ratings WHERE slug = ?").get(slug) as { avg: number | null; count: number };
  return r.count ? { avg: r.avg!, count: r.count } : NONE;
}

export function starsBy(slug: string, voter: string | null): number | null {
  if (!voter) return null;
  return (dbConn().prepare("SELECT stars FROM blog_ratings WHERE slug = ? AND voter = ?").get(slug, voter) as { stars: number } | undefined)?.stars ?? null;
}

/** Đã đăng nhập thì bỏ lượt chấm lúc còn là khách trên cùng trình duyệt, để một người không thành hai */
export function saveRating(r: { slug: string; userId: number | null; guest: string | null; stars: number }) {
  const db = dbConn();
  const voter = r.userId !== null ? `u:${r.userId}` : r.guest;
  if (!voter) return;
  if (r.userId !== null && r.guest) db.prepare("DELETE FROM blog_ratings WHERE slug = ? AND voter = ?").run(r.slug, r.guest);
  db.prepare("INSERT INTO blog_ratings (slug, voter, user_id, stars, at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (slug, voter) DO UPDATE SET stars = excluded.stars, at = excluded.at").run(
    r.slug,
    voter,
    r.userId,
    r.stars,
    Date.now(),
  );
}
