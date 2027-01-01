// Kiểm đường dẫn phần Tiếng Đức cho proxy.ts: /tieng-duc/<slug>, /tieng-duc/kenh/<kênh>, /tieng-duc/trinh-do/<trình độ>, /tieng-duc/da-hoc-xong, /tieng-duc/kho.
// Trang render trong <Suspense> đã gửi 200 trước khi notFound() chạy → chỉ proxy trả được 404 thật (như lidRoute).
// File nhẹ: không import lib/db.ts (server-only, chạy migration) mà mở thẳng DB chỉ-đọc, nhớ danh sách vài giây.
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { channelSlug } from "./slug";

const DB_PATH = process.env.DATABASE_PATH ?? path.join(process.cwd(), "data", "shadow.db");
const TTL_MS = 5_000; // bài admin vừa tạo chỉ 404 tối đa vài giây
const LEVELS = new Set(["a1", "a2", "b1", "b2", "c1", "c2"]);

let db: DatabaseSync | null = null;
let cache: { at: number; slugs: Set<string>; channels: Set<string> } | null = null;

/** null = không đọc được DB (chưa tạo, đang khoá…) → cho qua, để trang tự xử lý */
function known(): typeof cache {
  if (cache && Date.now() - cache.at < TTL_MS) return cache;
  try {
    db ??= new DatabaseSync(DB_PATH, { readOnly: true, timeout: 2000 });
    const rows = db.prepare("SELECT slug, channel_title FROM lessons").all() as { slug: string | null; channel_title: string | null }[];
    const slugs = new Set<string>();
    const channels = new Set<string>();
    for (const r of rows) {
      if (r.slug) slugs.add(r.slug);
      if (r.channel_title?.trim()) channels.add(channelSlug(r.channel_title.trim()));
    }
    cache = { at: Date.now(), slugs, channels };
    return cache;
  } catch {
    db = null;
    return null;
  }
}

/** Đường dẫn sau /tieng-duc/ (đã tách theo "/") có khớp route nào không. null = không biết (cho qua) */
export function isTiengDucPath(parts: string[]): boolean | null {
  if (parts.length === 0) return true;
  const [a, b] = parts;
  if (a === "trinh-do") return parts.length === 2 && LEVELS.has(b.toLowerCase());
  if (a === "da-hoc-xong" || a === "kho") return parts.length === 1;
  const k = known();
  if (!k) return null;
  if (a === "kenh") return parts.length === 2 && k.channels.has(b);
  // Bài học: /tieng-duc/<slug> (+ ảnh OG của bài nếu có)
  if (!k.slugs.has(a)) return false;
  return parts.length === 1 || (parts.length === 2 && b.startsWith("opengraph-image"));
}
