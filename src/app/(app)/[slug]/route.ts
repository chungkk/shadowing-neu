import { canViewLesson } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { getLessonBySlug } from "@/lib/db";
import { lessonPath } from "@/lib/slug";

/**
 * Link bài học cũ hallovn.de/<slug> (trước khi bài học chuyển vào /tieng-duc) → 308 về /tieng-duc/<slug>:
 * link đã chia sẻ không gãy, Google chuyển thứ hạng sang link mới. Không phải bài học → 404.
 * Route handler thay vì page: page đang stream chỉ chuyển hướng được phía trình duyệt, không trả đúng mã 308.
 */
export async function GET(req: Request, ctx: RouteContext<"/[slug]">) {
  const lesson = getLessonBySlug((await ctx.params).slug);
  // Bài nháp / bài riêng người khác → 404 như slug lạ (không cho dò xem bài có tồn tại không)
  if (!lesson || !canViewLesson(await getCurrentUser(), lesson)) return notFoundPage();
  // Location tương đối: sau proxy (Coolify) req.url có thể mang host nội bộ
  return new Response(null, { status: 308, headers: { Location: `${lessonPath(lesson.slug)}${new URL(req.url).search}` } });
}

// notFound() trong route handler chỉ trả 404 trống → tự trả 1 trang 404 gọn (cùng màu với app), có link về trang chủ
// Cùng bố cục, màu (token sáng/tối của DESIGN.md) và lời văn với components/NotFoundView.tsx
const NOT_FOUND_HTML = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Không tìm thấy trang | HalloVN</title>
<style>
:root{--bg:#fafafa;--fg:#09090b;--muted:#52525b;--line:#e4e4e7;--card:#fff;--hover:#f4f4f5;--band:#166534;--band-accent:#86efac;--btn:#15803d;--on-btn:#fff;--ring:#16a34a;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#09090b;--fg:#fafafa;--muted:#a1a1aa;--line:#27272a;--card:#141417;--hover:#1c1c21;--band:#0f3d24;--btn:#22c55e;--on-btn:#052010}}
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;flex-direction:column;background:var(--bg);color:var(--fg);font-family:Manrope,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
::selection{background:#86efac;color:#052010}a:focus-visible{outline:2px solid var(--ring);outline-offset:2px}
header{background:var(--band);color:#fff;height:56px;display:flex;align-items:center;padding:0 16px}
header a{display:flex;align-items:center;gap:6px;color:inherit;text-decoration:none;font-weight:800;font-size:18px;letter-spacing:-.03em;border-radius:8px}header b{color:var(--band-accent)}
main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;max-width:28rem;width:100%;margin:0 auto;padding:40px 16px}
.n{display:flex;align-items:center;font-size:clamp(72px,22vw,96px);line-height:1;font-weight:800;letter-spacing:-.04em;font-variant-numeric:tabular-nums}
.n span{position:relative;width:1.05em;height:1.05em;margin:0 .04em;display:inline-flex}.n span::before{content:"";position:absolute;inset:8%;border-radius:50%;background:rgba(22,163,74,.12)}.n img{position:relative;width:100%;height:100%;transform:translateY(-4%)}
h1{margin:24px 0 8px;font-size:clamp(24px,6vw,30px);line-height:1.2;letter-spacing:-.02em;text-wrap:balance}
p{margin:0;color:var(--muted);line-height:1.6;text-wrap:pretty}
.btn{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:24px;padding:0 32px;border-radius:12px;background:var(--btn);color:var(--on-btn);font-weight:700;text-decoration:none}.btn:hover{filter:brightness(1.08)}
ul{list-style:none;margin:32px 0 0;padding:0;width:100%;text-align:left;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--card)}
li+li{border-top:1px solid var(--line)}li a{display:flex;align-items:center;min-height:48px;padding:10px 16px;color:inherit;text-decoration:none;font-size:14px;font-weight:500}li a:hover,li a:focus-visible{background:var(--hover)}li a::after{content:"→";margin-left:auto;color:var(--muted)}
@media (max-width:639px){.btn{width:100%}}
</style></head>
<body><header><a href="/" aria-label="HalloVN — trang chủ"><img src="/mascot.svg" alt="" width="28" height="28"><span>Hallo<b>VN</b></span></a></header>
<main><div class="n" aria-hidden="true">4<span><img src="/mascot-animated.svg" alt=""></span>4</div>
<h1>Ối, trang này lạc mất rồi!</h1><p>Tắc kè đã lục khắp nơi mà vẫn không thấy. Có thể đường dẫn đã đổi hoặc nội dung đã được chuyển đi.</p>
<a class="btn" href="/">Về trang chủ</a>
<ul><li><a href="/tieng-duc">Tiếng Đức – bài học video</a></li><li><a href="/vocab">Kho từ vựng A1–C1</a></li><li><a href="/lai-xe">Lý thuyết lái xe Đức</a></li><li><a href="/leben-in-deutschland">Leben in Deutschland</a></li></ul>
</main></body></html>`;

const notFoundPage = () => new Response(NOT_FOUND_HTML, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
