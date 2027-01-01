import { lookup, reverse } from "node:dns/promises";
import { NextResponse, type NextRequest } from "next/server";
import { BoundedWindowCounter, evictBoundedMap, extractClientIp } from "./security-core";

/**
 * Chống crawl bộ câu hỏi (tab Lái xe, Leben in Deutschland) và bài học (/tieng-duc) trên web — chạy trong proxy.ts.
 * Không chặn được tuyệt đối (nội dung công khai), mục tiêu là làm việc lấy cả bộ đề tốn công:
 * 1. Chặn User-Agent của công cụ dòng lệnh / thư viện scraping / trình duyệt headless / bot AI → 403
 * 2. Giới hạn số request theo IP (phút / giờ / ngày) → 429. Người học thật làm bài ngay trong trình duyệt.
 *    - Mở trang trực tiếp (HTML — cách scraper hay dùng): chặt
 *    - Request nội bộ khi bấm link trong trang (có header next-url, gồm cả prefetch): rộng gấp 5 lần.
 *      Next xoá header rsc / next-router-prefetch trước khi tới proxy nên không tách riêng prefetch được.
 * 3. /tieng-duc: chỉ áp dụng mục 1 và trần số BÀI khác nhau / giờ (LESSON_MAX), không dùng giới hạn request ở mục 2.
 * Bot tìm kiếm (Googlebot, Bingbot…) vẫn vào được để index và KHÔNG bị giới hạn tần suất — nhưng chỉ khi xác minh được bằng
 * DNS (IP → tên miền của Google/Bing → lại đúng IP đó); ai giả User-Agent Googlebot vẫn bị giới hạn như người thường.
 * robots.txt cấm riêng bot AI.
 */

const GUARDED = ["/lai-xe", "/leben-in-deutschland"];
const LESSONS = "/tieng-duc"; // bài học: chặn bot + trần số bài, xem LESSON_MAX

// Công cụ / thư viện tự động, trình duyệt headless, bot AI và bot SEO hút dữ liệu
const BLOCKED_UA = [
  // dòng lệnh, thư viện HTTP
  "curl",
  "wget",
  "python-requests",
  "python-urllib",
  "python-httpx",
  "httpx",
  "aiohttp",
  "scrapy",
  "go-http-client",
  "okhttp",
  "java/",
  "apache-httpclient",
  "node-fetch",
  "axios",
  "undici",
  "libwww-perl",
  "postmanruntime",
  "insomnia",
  "httpie",
  // trình duyệt điều khiển tự động
  "headlesschrome",
  "phantomjs",
  "puppeteer",
  "playwright",
  "selenium",
  // bot AI / gom dữ liệu
  "gptbot",
  "chatgpt-user",
  "oai-searchbot",
  "ccbot",
  "claudebot",
  "claude-web",
  "anthropic-ai",
  "bytespider",
  "perplexitybot",
  "amazonbot",
  "applebot-extended",
  "meta-externalagent",
  "facebookbot",
  "cohere-ai",
  "diffbot",
  "imagesiftbot",
  "omgilibot",
  "youbot",
  "timpibot",
  "petalbot",
  "riverbot", // River AI, lấy trang để huấn luyện AI (river.ai/bot)
  "de-domain-archive", // không rõ chủ; 01/2027 lấy 282 bài / giờ
  // bot SEO
  "ahrefsbot",
  "semrushbot",
  "mj12bot",
  "dotbot",
  "dataforseobot",
  "blexbot",
  "serpstatbot",
];

/** Bot AI / SEO trong robots.txt (tên đúng như họ công bố) */
export const AI_BOTS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "CCBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "Google-Extended",
  "Applebot-Extended",
  "Bytespider",
  "PerplexityBot",
  "Amazonbot",
  "meta-externalagent",
  "FacebookBot",
  "cohere-ai",
  "Diffbot",
  "ImagesiftBot",
  "Omgilibot",
  "YouBot",
  "Timpibot",
  "PetalBot",
  "RiverBot",
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "DataForSeoBot",
  "BLEXBot",
  "serpstatbot",
];

/** Bot tìm kiếm AI có trích dẫn link nguồn (không train model) → mở riêng /cam-nang và /blog để hỗ trợ GEO */
export const AI_SEARCH_BOTS = ["OAI-SearchBot", "ChatGPT-User", "PerplexityBot"];

/** Bot AI huấn luyện mô hình & bot SEO cào dữ liệu → chặn toàn site trong robots.txt */
export const AI_SCRAPER_BOTS = AI_BOTS.filter((b) => !AI_SEARCH_BOTS.includes(b));

// Số request tối đa / IP cho 2 phần trên (gộp chung)
const LIMITS = [
  { name: "m", windowMs: 60_000, max: 40 },
  { name: "h", windowMs: 3_600_000, max: 400 },
  { name: "d", windowMs: 86_400_000, max: 1500 },
];
const CLIENT_NAV_FACTOR = 5;

// Đề mẫu (/lai-xe/de-mau/<n>): mỗi trang là trọn 30 câu + đáp án → mỗi IP chỉ mở được SHEET_MAX đề khác nhau / giờ.
// Đếm theo số đề, không theo request: đổi chế độ Đọc/Luyện/Thi, tải lại, nộp bài trong cùng đề không bị tính thêm.
const SHEET_RE = /^\/lai-xe\/de-mau\/(\d+)\/?$/;
const SHEET_MAX = 5;
const SHEET_WINDOW_MS = 3_600_000;
const sheets = new Map<string, Seen>();
const sheetsPruneState = { lastPrune: 0 };

// Bài học (/tieng-duc/<slug>): mỗi IP mở được tối đa bấy nhiêu bài KHÁC NHAU / giờ; mở lại bài cũ không tính thêm.
// - Khách mở trang trực tiếp: LESSON_MAX (chừa chỗ cho lớp học dùng chung mạng; người học thật mở nhiều nhất 6 bài / giờ)
// - Bấm link trong trang (Next tải trước cả những bài chưa bấm) hoặc có cookie phiên: LESSON_MAX_WIDE. Cookie và next-url giả được
//   (proxy không kiểm chữ ký phiên vì cần lib/db.ts) nên vẫn phải có trần, không miễn hẳn.
const LESSON_RE = /^\/tieng-duc\/([^/]+)\/?$/;
const LESSON_MAX = 60;
const LESSON_MAX_WIDE = 300;
const LESSON_WINDOW_MS = 3_600_000;
const lessons = new Map<string, Seen>();
const lessonsPruneState = { lastPrune: 0 };

/** Các mục khác nhau một khoá đã mở trong cửa sổ thời gian hiện tại */
type Seen = { ids: Set<string>; resetAt: number };

/** Ghi nhận `id` cho `key`. null = còn lượt (hoặc đã mở từ trước); Seen = đã đủ `max` mục khác nhau */
function overDistinct(map: Map<string, Seen>, state: { lastPrune: number }, key: string, id: string, max: number, windowMs: number, now: number): Seen | null {
  let e = map.get(key);
  if (!e || now > e.resetAt) {
    evictBoundedMap(map, 20_000, (v, t) => t > v.resetAt, state, 10_000, now);
    map.set(key, (e = { ids: new Set(), resetAt: now + windowMs }));
  }
  if (e.ids.has(id)) return null;
  if (e.ids.size >= max) return e;
  e.ids.add(id);
  return null;
}

const hits = new BoundedWindowCounter(50_000);

/**
 * IP thật của người gửi — như lib/rate-limit.ts: proxy của Coolify (Traefik) thêm IP nó thấy vào CUỐI X-Forwarded-For,
 * phần đầu do trình duyệt / scraper tự gửi (đổi mỗi request là vượt mọi giới hạn) → đếm từ cuối theo TRUSTED_PROXY_HOPS và gom IPv6 /64.
 */
export function clientIp(req: Request): string {
  return extractClientIp(req.headers.get("x-forwarded-for"), req.headers.get("x-real-ip"), "unknown");
}

// Bot tìm kiếm được miễn giới hạn tần suất: UA → tên miền mà reverse DNS của IP phải thuộc về
const SEARCH_BOTS: { ua: RegExp; hosts: RegExp }[] = [
  { ua: /googlebot|google-inspectiontool|storebot-google|adsbot-google|mediapartners-google/, hosts: /\.(googlebot|google)\.com$/ },
  { ua: /bingbot|msnbot|adidxbot/, hosts: /\.search\.msn\.com$/ },
  { ua: /duckduckbot/, hosts: /\.duckduckgo\.com$/ },
  { ua: /applebot(?!-extended)/, hosts: /\.applebot\.apple\.com$/ },
];
const verified = new Map<string, { ok: boolean; exp: number }>();
const verifiedPruneState = { lastPrune: 0 };
const VERIFY_TTL_MS = 24 * 3600_000;

/** Bot tìm kiếm thật? (reverse DNS + forward DNS, nhớ kết quả 1 ngày; lỗi DNS / quá 1,5 giây → coi như không phải) */
export async function isVerifiedSearchBot(ua: string, ip: string): Promise<boolean> {
  const bot = SEARCH_BOTS.find((b) => b.ua.test(ua));
  if (!bot || ip === "unknown") return false;
  const now = Date.now();
  const hit = verified.get(ip);
  if (hit && hit.exp > now) return hit.ok;
  let ok = false;
  try {
    const timeout = new Promise<never>((_, rej) => setTimeout(() => rej(new Error("dns timeout")), 1500));
    const names = await Promise.race([reverse(ip), timeout]);
    const host = names.find((n) => bot.hosts.test(n.toLowerCase()));
    if (host) {
      const addrs = await Promise.race([lookup(host, { all: true }), timeout]);
      ok = addrs.some((a) => a.address === ip);
    }
  } catch {}
  evictBoundedMap(verified, 10_000, (v, t) => v.exp <= t, verifiedPruneState, 10_000, now);
  verified.set(ip, { ok, exp: now + VERIFY_TTL_MS });
  return ok;
}

const page = (status: number, title: string, text: string, headers: Record<string, string> = {}) =>
  new NextResponse(
    `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title></head>` +
      `<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem;line-height:1.5"><h1 style="font-size:1.4rem">${title}</h1><p>${text}</p><p><a href="/">Về trang chủ</a></p></body></html>`,
    { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", ...headers } },
  );

/** null = cho qua; Response = chặn */
export async function crawlGuard(req: NextRequest): Promise<NextResponse | null> {
  const { pathname } = req.nextUrl;
  const under = (p: string) => pathname === p || pathname.startsWith(p + "/");
  const isLessons = under(LESSONS);
  if (!isLessons && !GUARDED.some(under)) return null;
  if (process.env.NODE_ENV === "development") return null;

  const ua = (req.headers.get("user-agent") ?? "").toLowerCase().trim();
  if (!ua || BLOCKED_UA.some((b) => ua.includes(b))) return page(403, "Không truy cập được", "Trang này không cho phép truy cập tự động.");

  const ip = clientIp(req);
  const now = Date.now();
  if (await isVerifiedSearchBot(ua, ip)) return null;

  const clientNav = req.headers.has("next-url"); // chuyển trang / prefetch từ trong app

  if (isLessons) {
    const slug = LESSON_RE.exec(pathname)?.[1];
    if (!slug || slug === "da-hoc-xong" || slug === "kho") return null;
    const wide = clientNav || req.cookies.has("session");
    const over = overDistinct(lessons, lessonsPruneState, `${wide ? "wide" : "doc"}:${ip}`, slug.slice(0, 200), wide ? LESSON_MAX_WIDE : LESSON_MAX, LESSON_WINDOW_MS, now);
    if (!over) return null;
    const wait = Math.max(1, Math.ceil((over.resetAt - now) / 1000));
    const hint = wide ? "" : " Đăng nhập thì mở được nhiều bài hơn.";
    return page(429, "Bạn mở quá nhiều bài", `Để chống sao chép bài học tự động, mỗi giờ chỉ mở được một số bài nhất định. Bài đã mở vẫn xem lại được, bài khác thử lại sau khoảng ${Math.ceil(wait / 60)} phút.${hint}`, {
      "Retry-After": String(wait),
    });
  }

  const sheet = SHEET_RE.exec(pathname)?.[1];
  if (sheet) {
    const over = overDistinct(sheets, sheetsPruneState, ip, sheet, SHEET_MAX, SHEET_WINDOW_MS, now);
    if (over) {
      const wait = Math.max(1, Math.ceil((over.resetAt - now) / 1000));
      return page(429, "Đã mở đủ đề mẫu", `Mỗi giờ chỉ mở được ${SHEET_MAX} đề mẫu (đề ${[...over.ids].join(", ")} vẫn mở lại được). Đề khác thử lại sau khoảng ${Math.ceil(wait / 60)} phút.`, {
        "Retry-After": String(wait),
      });
    }
  }

  const bucket = clientNav ? "nav" : "doc";
  for (const l of LIMITS) {
    const limit = l.max * (clientNav ? CLIENT_NAV_FACTOR : 1);
    const e = hits.hit(`${bucket}:${l.name}:${ip}`, limit, l.windowMs, now);
    if (!e.allowed) {
      const wait = Math.max(1, Math.ceil((e.resetAt - now) / 1000));
      const when = wait < 120 ? `${wait} giây` : wait < 7200 ? `${Math.ceil(wait / 60)} phút` : `${Math.ceil(wait / 3600)} giờ`;
      return page(429, "Bạn mở trang quá nhanh", `Để chống sao chép bộ đề tự động, mỗi người chỉ được mở một số trang nhất định. Thử lại sau khoảng ${when}.`, {
        "Retry-After": String(wait),
      });
    }
  }
  return null;
}
