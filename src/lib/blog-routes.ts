// Kiểm đường dẫn /blog/<slug> cho proxy.ts (trang render trong <Suspense> đã gửi 200 trước khi notFound() chạy).
// File nhẹ như lib/lesson-routes.ts: không import lib/db.ts (server-only, chạy migration) mà mở thẳng DB chỉ-đọc, nhớ vài giây.
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { BLOG_POSTS } from "@/content/blog";
import { todayBerlin } from "@/lib/tz";

const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "shadow.db");
const TTL_MS = 3_000; // bài admin vừa đăng chỉ 404 tối đa vài giây

let db: DatabaseSync | null = null;
let cache: { at: number; slugs: Set<string> } | null = null;

export function isBlogSlug(slug: string): boolean {
  if (!cache || Date.now() - cache.at >= TTL_MS) {
    const today = todayBerlin(); // bài hẹn ngày: chưa tới ngày thì 404
    const slugs = new Set(BLOG_POSTS.filter((p) => p.published <= today).map((p) => p.slug));
    try {
      db ??= new DatabaseSync(DB_PATH, { readOnly: true, timeout: 2000 });
      for (const r of db.prepare("SELECT slug, status, json_extract(data, '$.published') AS published FROM blog_posts").all() as { slug: string; status: string; published: string | null }[]) {
        if (r.status === "published" && (r.published ?? "") <= today) slugs.add(r.slug);
        else slugs.delete(r.slug);
      }
    } catch {
      db = null;
      return true; // không đọc được DB (chưa tạo, đang khoá…) → cho qua, trang tự xử lý
    }
    cache = { at: Date.now(), slugs };
  }
  return cache.slugs.has(slug);
}
