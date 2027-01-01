/** Đường dẫn bài học hallovn.de/tieng-duc/<slug> — dùng được cả server lẫn trình duyệt (xem trước trong form admin) */

/** Tên thư mục / file ở gốc app — slug bài không được trùng (route tĩnh luôn thắng route [slug]) */
const RESERVED = new Set([
  "admin", "api", "lesson", "login", "register", "settings", "vocab", "watch", "forgot-password", "privacy", "terms", "leaderboard",
  "sitemap", "robots", "favicon", "icon", "apple-icon", "_next", "lai-xe", "lid", "games", "stats", "sprechen", "leben-in-deutschland", "deutsch-shadowing", "about", "tieng-duc", "tin-tuc", "huong-dan", "thuyet-minh",
  "fuehrerschein", "shadowing", "calendar", "deutsch-redewendung", "impressum", "refund", "support", "delete-account", "manifest", "download", "ckk", "apps", "brand", "deals", "praha",
  "trinh-do", "kenh", "kho", "da-hoc-xong", "tra-cau", "a1", "a2", "b1", "b2", "c1", "c2",
]);

/** "Wie geht's? – Lektion 1: Chào hỏi" → "wie-gehts-lektion-1-chao-hoi" */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // bỏ dấu (tiếng Việt, é, à…)
    .replace(/['’]/g, "") // geht's → gehts
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/, "");
}

/** Đường dẫn trang kênh YouTube trong thư viện bài: "Easy German" → /tieng-duc/kenh/easy-german */
export const channelSlug = (name: string) => slugify(name) || "x";
export const channelPath = (name: string) => `/tieng-duc/kenh/${channelSlug(name)}`;

export const isReservedSlug = (slug: string) => RESERVED.has(slug) || /^\d+$/.test(slug);

/** Đường dẫn trang bài học: hallovn.de/tieng-duc/<slug> (link cũ hallovn.de/<slug> và /lesson/<id> chuyển hướng 308 về đây) */
export const lessonPath = (slug: string) => `/tieng-duc/${slug}`;
