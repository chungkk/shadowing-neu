import { NextResponse, type NextRequest } from "next/server";
import { fuehrerscheinGuard } from "@/lib/laixe/guard";
import { crawlGuard } from "@/lib/crawl-guard";
import { LID_BASE, LID_PAGES, LID_PRIVATE, LID_SET_IDS } from "@/lib/lid/routes";
import { LAIXE_BASE, LAIXE_PRIVATE, isLaixePath } from "@/lib/laixe/routes";
import { isTiengDucPath } from "@/lib/lesson-routes";
import { isBlogSlug } from "@/lib/blog-routes";
import { ALL_GRAMMAR_LESSONS } from "@/lib/grammar";
import { isCamNangCategory, listCamNangSlugs } from "@/lib/cam-nang";
import { isLetterTemplateSlug } from "@/lib/mau-thu";

// Tên miền chính thức: hallovn.de. ckk.pro (tên cũ) chỉ còn trỏ về app này để link cũ và app di động bản cũ không gãy.
// ckk.biz KHÔNG còn thuộc HalloVN: là dự án riêng (API) của 2 app Führerschein / Leben in Deutschland.
// - www.hallovn.de → hallovn.de, cùng đường dẫn
// - Trang cũ của 2 app trên hallovn.de (/fuehrerschein, /lid, …/privacy, …/support, /delete-account) → ckk.biz, cùng đường dẫn
// - ckk.pro → hallovn.de, cùng đường dẫn. Riêng /api/* KHÔNG chuyển (mọi tên miền cũ): app di động đã phát hành
//   gọi thẳng ckk.pro/api/v1 hoặc ckk.biz/api/v1 kèm Bearer token — chuyển hướng sang tên miền khác thì iOS bỏ header Authorization.
//   Link pháp lý cũ của app (ckk.pro/privacy, /terms, …/de) → trang chính sách của HalloVN trên hallovn.de.
// - /api/fuehrerschein/*: CORS, chặn bot, App Key, giới hạn tần suất (như ckk-biz trước đây)
// - /lai-xe, /leben-in-deutschland: chống crawl bộ câu hỏi; /tieng-duc: chặn bot + trần số bài / giờ (lib/crawl-guard.ts)
// - /leben-in-deutschland, /lai-xe: đường dẫn lạ → 404 thật, trang cá nhân chưa đăng nhập → 307 sang /login. Làm ở đây vì trang
//   render trong <Suspense> đã gửi 200 trước khi notFound() / redirect() chạy (chỉ còn noindex + chuyển trang phía trình duyệt).
// - /tieng-duc/<bài | kenh/… | trinh-do/…> lạ → 404 thật (cùng lý do)

const MAIN_HOST = "hallovn.de";
const OLD_HOSTS = new Set(["www.hallovn.de", "ckk.pro", "www.ckk.pro"]);
const CKK_BIZ = "ckk.biz";
const CKK_BIZ_HOSTS = new Set([CKK_BIZ, "www.ckk.biz"]);
/** Trang pháp lý cũ của app HalloVN (/deutsch-shadowing/privacy|terms[/de]) → trang chung /privacy, /terms đúng ngôn ngữ.
 *  Làm ở proxy để có 308 thật (redirect trong page chạy sau khi layout đã gửi 200). */
const OLD_APP_LEGAL = /^\/deutsch-shadowing\/(privacy|terms)(\/de)?\/?$/;
/** Trang của 2 app riêng (đã chuyển sang ckk.biz) */
const MOVED_TO_CKK_BIZ = /^\/(?:(?:fuehrerschein|lid)(?:\/(?:privacy|support))?|delete-account)\/?$/;
const OLD_LEGAL = /^\/(privacy|terms)(\/de)?\/?$/;

const LID_KNOWN = new Set<string>([...LID_SET_IDS, ...LID_PAGES]);
const GRAMMAR_SLUGS = new Set(ALL_GRAMMAR_LESSONS.map((l) => l.slug));

/** Trang 404 chung với HTTP 404: rewrite sang một đường dẫn không có route nào */
const notFound = (request: NextRequest) => NextResponse.rewrite(new URL("/khong-co/khong-co", request.url));

/** /ngu-phap/<slug lạ> → 404 thật (tránh soft 404 do trang stream đã gửi HTTP 200) */
function grammarRoute(request: NextRequest): NextResponse | null {
  const m = /^\/ngu-phap\/([^/]+)\/?$/.exec(request.nextUrl.pathname);
  if (!m || GRAMMAR_SLUGS.has(m[1]) || m[1].startsWith("opengraph-image")) return null;
  return notFound(request);
}

/** /blog/<slug lạ> → 404 thật */
function blogRoute(request: NextRequest): NextResponse | null {
  const parts = under(request.nextUrl.pathname, "/blog");
  if (!parts || parts.length === 0 || (parts.length === 1 && (parts[0] === "rss.xml" || isBlogSlug(parts[0])))) return null;
  return notFound(request);
}

/** Trang công cụ cố định dưới /cam-nang (không phải bài viết) */
const CAM_NANG_TOOL_PAGES = new Set(["moi-den", "mau-thu", "hoi-dap"]);

const CAM_NANG_REMOVED = new Set(["danh-ba", "tro-ly", "nhac-han", "cap-nhat"]);

/** /cam-nang/<slug lạ>, /cam-nang/chu-de/<nhóm lạ> hoặc /cam-nang/mau-thu/<slug lạ> → 404 thật */
function camNangRoute(request: NextRequest): NextResponse | null {
  const parts = under(request.nextUrl.pathname, "/cam-nang");
  if (!parts || parts.length === 0) return null;
  if (parts.length === 1 && (CAM_NANG_TOOL_PAGES.has(parts[0]) || listCamNangSlugs().has(parts[0]) || parts[0].startsWith("opengraph-image"))) return null;
  if (parts.length === 2 && parts[0] === "chu-de" && isCamNangCategory(parts[1])) return null;
  if (parts.length === 2 && parts[0] === "mau-thu" && isLetterTemplateSlug(parts[1])) return null;
  // Danh bạ, Trợ lý AI, Nhắc hạn & Cập nhật luật đã bỏ (12/2026): đường dẫn cũ → 301 về Cẩm nang để link & index cũ không gãy
  if (CAM_NANG_REMOVED.has(parts[0])) return NextResponse.redirect(new URL("/cam-nang", request.url), 301);
  return notFound(request);
}

/** Trang cá nhân chưa đăng nhập → /login?next=… (307 thật) */
function toLogin(request: NextRequest) {
  const login = new URL("/login", request.url);
  login.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(login, 307);
}

/** Tách phần đường dẫn sau `base/`; null = không thuộc base */
function under(pathname: string, base: string): string[] | null {
  if (pathname !== base && !pathname.startsWith(base + "/")) return null;
  return pathname.slice(base.length + 1).split("/").filter(Boolean);
}

/** /lai-xe/…: null = cho qua */
function laixeRoute(request: NextRequest): NextResponse | null {
  const parts = under(request.nextUrl.pathname, LAIXE_BASE);
  if (!parts) return null;
  if (!isLaixePath(parts)) return notFound(request);
  if (LAIXE_PRIVATE.test(request.nextUrl.pathname) && !request.cookies.has("session")) return toLogin(request);
  return null;
}

/** /tieng-duc/…: null = cho qua */
function tiengDucRoute(request: NextRequest): NextResponse | null {
  const parts = under(request.nextUrl.pathname, "/tieng-duc");
  if (!parts) return null;
  return isTiengDucPath(parts) === false ? notFound(request) : null;
}

/** null = cho qua */
function lidRoute(request: NextRequest): NextResponse | null {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith(LID_BASE + "/")) return null;
  const parts = pathname.slice(LID_BASE.length + 1).split("/").filter(Boolean);
  const ok =
    parts.length === 0 ||
    (parts.length === 1 && (LID_KNOWN.has(parts[0]) || parts[0].startsWith("opengraph-image"))) || // ảnh OG: "opengraph-image-<mã>"
    (parts.length === 2 && parts[0] === "thi-thu" && (parts[1] === "lam-bai" || /^\d{1,10}$/.test(parts[1])));
  // Đường dẫn không khớp route nào → Next tự trả trang 404 chung với HTTP 404
  if (!ok) return NextResponse.rewrite(new URL(`${LID_BASE}/hoc/khong-co`, request.url));
  if (LID_PRIVATE.test(pathname) && !request.cookies.has("session")) return toLogin(request);
  return null;
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const host = (request.headers.get("host") ?? "").split(":")[0].toLowerCase();

  if (OLD_HOSTS.has(host) && !pathname.startsWith("/api/")) {
    // Trang chủ cũ của ckk.pro là bài học tiếng Đức (trang chủ hiện là trang giới thiệu)
    if (host.endsWith("ckk.pro") && pathname === "/") return NextResponse.redirect(`https://${MAIN_HOST}/tieng-duc${search}`, 308);
    // Link pháp lý cũ ckk.pro/privacy|terms[/de] → 1 bước thẳng tới /privacy|terms?lang=vi|de (không qua /deutsch-shadowing)
    const oldLegal = host.endsWith("ckk.pro") ? OLD_LEGAL.exec(pathname) : null;
    if (oldLegal) return NextResponse.redirect(`https://${MAIN_HOST}/${oldLegal[1]}?lang=${oldLegal[2] ? "de" : "vi"}`, 308);
    return NextResponse.redirect(`https://${MAIN_HOST}${pathname}${search}`, 308);
  }

  const legal = OLD_APP_LEGAL.exec(pathname);
  if (legal) return NextResponse.redirect(new URL(`/${legal[1]}?lang=${legal[2] ? "de" : "vi"}`, request.url), 308);

  // Chỉ chuyển khi không phải chính ckk.biz gọi tới (lúc DNS ckk.biz còn trỏ về đây) — tránh vòng lặp chuyển hướng
  if (MOVED_TO_CKK_BIZ.test(pathname) && !CKK_BIZ_HOSTS.has(host)) {
    return NextResponse.redirect(`https://${CKK_BIZ}${pathname.replace(/\/$/, "")}${search}`, 308);
  }

  if (pathname.startsWith("/api/fuehrerschein")) return fuehrerscheinGuard(request);

  // Bảo vệ API ghi trạng thái bằng cookie (chống thiếu Origin header khi không dùng Bearer token / token nội bộ)
  if (
    pathname.startsWith("/api/") &&
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    request.method !== "OPTIONS" &&
    request.cookies.has("session") &&
    !request.headers.has("authorization") &&
    !request.headers.has("x-auto-post-token") &&
    !request.headers.get("origin")
  ) {
    return NextResponse.json({ error: "Yêu cầu không hợp lệ (thiếu Origin)" }, { status: 403 });
  }

  // Chặn sớm các trang riêng tư / quản trị khi chưa có cookie phiên (tránh stream vỏ trang HTTP 200 trước khi redirect)
  if (
    !request.cookies.has("session") &&
    (pathname === "/admin" ||
      pathname.startsWith("/admin/") ||
      pathname === "/settings" ||
      pathname.startsWith("/settings/") ||
      pathname === "/vocab/notebook" ||
      pathname.startsWith("/vocab/notebook/"))
  ) {
    return toLogin(request);
  }

  return (
    (await crawlGuard(request)) ?? lidRoute(request) ?? laixeRoute(request) ?? tiengDucRoute(request) ?? grammarRoute(request) ?? blogRoute(request) ?? camNangRoute(request) ?? NextResponse.next()
  );
}

export const config = {
  // Bỏ qua file tĩnh của Next (đã có hash, không cần chuyển hướng) để proxy không chạy cho từng file JS/CSS
  matcher: ["/((?!_next/static|_next/image).*)"],
};
