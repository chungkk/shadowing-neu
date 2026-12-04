import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { headers } from "next/headers";
import {
  BadgeCheck,
  ChevronLeft,
  ExternalLink,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  MonitorSmartphone,
  Moon,
  Pencil,
  Phone,
  ShieldAlert,
  User,
  Clock,
} from "lucide-react";
import ContactLink from "@/components/danh-ba/ContactLink";
import { ListSkeleton } from "@/components/Skeleton";
import { LoginLink } from "@/components/auth/LoginDialog";
import FavoriteButton from "@/components/danh-ba/FavoriteButton";
import ProviderCard from "@/components/danh-ba/ProviderCard";
import RequestForm from "@/components/danh-ba/RequestForm";
import ReviewForm from "@/components/danh-ba/ReviewForm";
import Stars from "@/components/danh-ba/Stars";
import { getCurrentUser } from "@/lib/auth";
import { CAM_NANG_OG_IMAGE, getCamNangCategory, camNangCategoryPath } from "@/lib/cam-nang";
import {
  danhBaPath,
  dirCategoryPath,
  getDirCategory,
  getProviderBySlug,
  getUserReview,
  isFavorite,
  hasHours,
  isThinProvider,
  listReviews,
  ownerPath,
  providerImageUrl,
  providerPath,
  similarProviders,
  socialUrl,
  trackProvider,
  WEEKDAYS,
  WEEKDAY_LABEL,
  type Weekday,
} from "@/lib/danh-ba";
import { clip, pageMeta } from "@/lib/page-meta";
import { serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const p = getProviderBySlug((await params).slug);
  if (!p) return { title: "Không tìm thấy hồ sơ", robots: { index: false, follow: false } };
  const cat = getDirCategory(p.category);
  const fullTitle = `${p.name} – ${cat?.title ?? "Danh bạ"}${p.city ? ` tại ${p.city}` : ""}`;
  const title = fullTitle.length <= 52 ? fullTitle : clip(`${p.name}${p.city ? ` – ${p.city}` : ""}`, 52);
  const image =
    p.photos.length > 0
      ? { url: providerImageUrl(p.id, p.photos[0]), alt: p.name }
      : p.logoAt
        ? { url: providerImageUrl(p.id, "logo", p.logoAt), alt: `Logo ${p.name}` }
        : CAM_NANG_OG_IMAGE;
  const meta = pageMeta({
    title,
    description: clip(p.description || `${p.name}: ${cat?.title ?? ""} nói tiếng Việt${p.city ? ` tại ${p.city}` : ""}. Địa chỉ, điện thoại, liên hệ trực tiếp.`),
    path: providerPath(p.slug),
    image,
  });
  return isThinProvider(p) ? { ...meta, robots: { index: false, follow: true } } : meta;
}

const telHref = (v: string) => `tel:${v.replace(/[^\d+]/g, "")}`;
const waHref = (v: string) => {
  let d = v.replace(/[^\d+]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = `49${d.slice(1)}`;
  return `https://wa.me/${d}`;
};

const BOT_UA = /bot|crawl|spider|slurp|preview|fetch|monitor|headless|lighthouse/i;
const SOCIALS = [
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
] as const;

/** Thứ hôm nay theo giờ Đức */
function berlinWeekday(): Weekday {
  const d = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "Europe/Berlin" }).format(new Date()).slice(0, 2).toLowerCase();
  return (WEEKDAYS as readonly string[]).includes(d) ? (d as Weekday) : "mo";
}

async function ProviderView({ params }: PageProps) {
  await connection();
  const { slug } = await params;
  const p = getProviderBySlug(slug);
  if (!p) notFound();
  const user = await getCurrentUser();
  const isOwner = !!user && (user.id === p.ownerUserId || user.role === "admin");
  // Đếm lượt xem cho thống kê của chủ hồ sơ (bỏ bot và chính chủ / admin)
  if (!isOwner && !BOT_UA.test((await headers()).get("user-agent") ?? "")) trackProvider(p.id, "views");
  const todayKey = berlinWeekday();
  const socials = SOCIALS.map(([k, label]) => ({ k, label, url: socialUrl(k, p[k]) })).filter((x) => x.url);
  const cat = getDirCategory(p.category);
  const reviews = listReviews(p.id);
  const own = user ? getUserReview(p.id, user.id) : null;
  const saved = user ? isFavorite(user.id, p.id) : false;
  const similar = similarProviders(p);
  const guides = (cat?.camNang ?? []).map(getCamNangCategory).filter((c) => !!c);
  const address = [p.street, [p.plz, p.city].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  const mapHref =
    p.lat != null && p.lon != null && p.street
      ? `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=17/${p.lat}/${p.lon}`
      : `https://www.openstreetmap.org/search?query=${encodeURIComponent(address)}`;
  const here = providerPath(p.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LocalBusiness",
        "@id": `${SITE_URL}${here}#business`,
        name: p.name,
        url: `${SITE_URL}${here}`,
        ...(p.description && { description: p.description }),
        ...(p.phone && { telephone: p.phone }),
        ...((p.website || socials.length > 0) && { sameAs: [p.website, ...socials.map((x) => x.url)].filter(Boolean) }),
        ...(p.logoAt && { logo: `${SITE_URL}${providerImageUrl(p.id, "logo", p.logoAt)}` }),
        ...(p.photos.length > 0 && { image: p.photos.map((at) => `${SITE_URL}${providerImageUrl(p.id, at)}`) }),
        knowsLanguage: ["vi", "de"],
        ...(address && {
          address: { "@type": "PostalAddress", streetAddress: p.street || undefined, postalCode: p.plz || undefined, addressLocality: p.city, addressCountry: "DE" },
        }),
        ...(p.lat != null && p.lon != null && { geo: { "@type": "GeoCoordinates", latitude: p.lat, longitude: p.lon } }),
        ...(p.ratingCount > 0 && p.ratingAvg != null && {
          aggregateRating: { "@type": "AggregateRating", ratingValue: Number(p.ratingAvg.toFixed(1)), reviewCount: p.ratingCount, bestRating: 5, worstRating: 1 },
        }),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: "Danh bạ", item: `${SITE_URL}${danhBaPath}` },
          ...(cat ? [{ "@type": "ListItem", position: 4, name: cat.title, item: `${SITE_URL}${dirCategoryPath(cat.id)}` }] : []),
          { "@type": "ListItem", position: cat ? 5 : 4, name: p.name, item: `${SITE_URL}${here}` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href={danhBaPath} className="inline-flex items-center gap-1 font-semibold hover:text-foreground hover:underline">
          <ChevronLeft className="size-3.5" aria-hidden /> Danh bạ
        </Link>
        {cat && (
          <>
            <span aria-hidden>/</span>
            <Link href={dirCategoryPath(cat.id)} className="font-semibold hover:text-foreground hover:underline">
              {cat.title}
            </Link>
          </>
        )}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Đầu hồ sơ */}
          <header className="flex flex-col gap-3 border-b border-line pb-5">
            <div className="flex items-center gap-4">
              {p.logoAt && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={providerImageUrl(p.id, "logo", p.logoAt)}
                  alt={`Logo ${p.name}`}
                  width={72}
                  height={72}
                  className="size-16 shrink-0 rounded-xl border border-line bg-white object-contain sm:size-18"
                />
              )}
              <div className="flex min-w-0 flex-col gap-1.5">
                <p className="text-xs font-semibold tracking-wide text-accent-text uppercase">{cat?.title}</p>
                <h1 className="text-2xl leading-tight font-extrabold text-foreground sm:text-3xl">{p.name}</h1>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              {p.city && (
                <span className="inline-flex items-center gap-1 text-muted">
                  <MapPin className="size-4" aria-hidden /> {p.city}
                </span>
              )}
              {p.ratingCount > 0 && p.ratingAvg != null && (
                <a href="#danh-gia" className="inline-flex items-center gap-1.5 font-semibold text-foreground hover:underline">
                  <Stars value={p.ratingAvg} /> {p.ratingAvg.toFixed(1).replace(".", ",")}
                  <span className="font-normal text-muted">({p.ratingCount} đánh giá)</span>
                </a>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {p.verified && (
                <span className="badge badge-gold" title="HalloVN đã kiểm tra giấy tờ hoạt động (đăng ký kinh doanh / giấy phép hành nghề)">
                  <BadgeCheck className="size-3" aria-hidden /> Đã xác minh giấy tờ
                </span>
              )}
              {p.confirmed ? (
                <span className="badge badge-ok">
                  <BadgeCheck className="size-3" aria-hidden /> Đã xác nhận bởi nhà cung cấp
                </span>
              ) : (
                <span className="badge badge-muted">Chưa xác nhận</span>
              )}
              {p.online && (
                <span className="badge badge-muted">
                  <MonitorSmartphone className="size-3" aria-hidden /> Tư vấn online / điện thoại
                </span>
              )}
              {p.evening && (
                <span className="badge badge-muted">
                  <Moon className="size-3" aria-hidden /> Hẹn tối / cuối tuần
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <FavoriteButton providerId={p.id} initial={saved} loginHref={`/login?next=${encodeURIComponent(here)}`} />
              {isOwner && (
                <Link href={ownerPath(p.id)} className="btn btn-sm">
                  <Pencil className="size-3.5" aria-hidden /> Sửa hồ sơ của tôi
                </Link>
              )}
            </div>
          </header>

          {!p.confirmed && p.origin === "import" && (
            <p className="alert alert-warn text-xs leading-relaxed sm:text-sm">
              <span>
                Hồ sơ này được tổng hợp từ nguồn công khai
                {p.sourceName && (
                  <>
                    {" "}
                    (
                    {p.sourceUrl ? (
                      <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold underline">
                        {p.sourceName}
                      </a>
                    ) : (
                      p.sourceName
                    )}
                    {p.sourceLicense && `, ${p.sourceLicense}`})
                  </>
                )}{" "}
                và chưa được nhà cung cấp xác nhận — thông tin có thể chưa đầy đủ hoặc đã cũ, nên gọi điện hỏi trước. Là chủ hồ sơ? Bạn có thể nhận quản lý hoặc yêu cầu xóa miễn phí ở cuối trang.
              </span>
            </p>
          )}

          {p.description && (
            <section aria-labelledby="gioi-thieu" className="flex flex-col gap-2">
              <h2 id="gioi-thieu" className="section-title text-lg">
                Giới thiệu
              </h2>
              <p className="text-[15px] leading-relaxed whitespace-pre-line text-foreground">{p.description}</p>
            </section>
          )}

          {p.descriptionDe && (
            <details className="card group p-4 sm:p-5" lang="de">
              <summary className="cursor-pointer list-none text-sm font-semibold text-foreground">🇩🇪 Beschreibung auf Deutsch</summary>
              <p className="pt-3 text-[15px] leading-relaxed whitespace-pre-line text-foreground">{p.descriptionDe}</p>
            </details>
          )}

          {p.photos.length > 0 && (
            <section aria-labelledby="hinh-anh" className="flex flex-col gap-2">
              <h2 id="hinh-anh" className="section-title text-lg">
                Hình ảnh
              </h2>
              <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {p.photos.map((at, i) => (
                  <li key={at}>
                    <a href={providerImageUrl(p.id, at)} target="_blank" rel="noopener" className="block overflow-hidden rounded-xl border border-line">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={providerImageUrl(p.id, at)}
                        alt={`${p.name} – ảnh ${i + 1}`}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover transition-transform hover:scale-[1.02]"
                      />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {p.services.length > 0 && (
            <section aria-labelledby="dich-vu" className="flex flex-col gap-2">
              <h2 id="dich-vu" className="section-title text-lg">
                Dịch vụ
              </h2>
              <ul className="flex flex-wrap gap-2">
                {p.services.map((s) => (
                  <li key={s} className="chip text-xs">
                    {s}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Đánh giá */}
          <section id="danh-gia" aria-labelledby="danh-gia-title" className="card flex scroll-mt-24 flex-col gap-4 p-4 sm:p-5">
            <h2 id="danh-gia-title" className="section-title text-lg">
              Đánh giá {p.ratingCount > 0 && <span className="font-normal text-muted tabular-nums">({p.ratingCount})</span>}
            </h2>
            {reviews.length ? (
              <ul className="flex flex-col divide-y divide-line">
                {reviews.map((r) => (
                  <li key={r.id} className="flex flex-col gap-1.5 py-3 first:pt-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <Stars value={r.rating} size="sm" />
                      <span className="font-semibold text-foreground">{r.userName}</span>
                      <span>· {new Date(r.createdAt.replace(" ", "T") + "Z").toLocaleDateString("vi-VN")}</span>
                    </div>
                    <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">{r.text}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Chưa có đánh giá nào. Bạn đã dùng dịch vụ này? Hãy chia sẻ để giúp người sau.</p>
            )}
            <div className="border-t border-line pt-4">
              {user ? (
                <ReviewForm providerId={p.id} own={own ? { rating: own.rating, text: own.text, status: own.status } : null} />
              ) : (
                <p className="text-sm text-muted">
                  <LoginLink href={`/login?next=${encodeURIComponent(`${here}#danh-gia`)}`} className="font-semibold text-link hover:underline">
                    Đăng nhập
                  </LoginLink>{" "}
                  để viết đánh giá.
                </p>
              )}
            </div>
          </section>

          {/* Sửa / nhận / xóa */}
          <details className="card group p-4 sm:p-5">
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground">
              <ShieldAlert className="size-4 text-muted" aria-hidden />
              Sửa, nhận quản lý hoặc xóa hồ sơ · Báo vi phạm
            </summary>
            <div className="pt-4">
              <RequestForm providerId={p.id} defaultKind={p.confirmed ? "fix" : "claim"} user={user ? { name: user.name, email: user.email } : null} />
            </div>
          </details>
        </div>

        {/* Cột liên hệ */}
        <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
          <section aria-labelledby="lien-he" className="card flex flex-col gap-3 p-4 sm:p-5">
            <h2 id="lien-he" className="section-title text-base">
              Liên hệ trực tiếp
            </h2>
            {p.contactPerson && (
              <p className="inline-flex items-center gap-1.5 text-sm text-foreground">
                <User className="size-4 shrink-0 text-muted" aria-hidden /> {p.contactPerson}
              </p>
            )}
            <div className="flex flex-col gap-2">
              {p.phone && (
                <ContactLink providerId={p.id} href={telHref(p.phone)} className="btn btn-primary btn-block">
                  <Phone className="size-4" aria-hidden /> {p.phone}
                </ContactLink>
              )}
              {p.whatsapp && (
                <ContactLink providerId={p.id} href={waHref(p.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn btn-block">
                  <MessageCircle className="size-4" aria-hidden /> WhatsApp
                </ContactLink>
              )}
              {p.email && (
                <ContactLink providerId={p.id} href={`mailto:${p.email}`} className="btn btn-block">
                  <Mail className="size-4" aria-hidden /> <span className="truncate">{p.email}</span>
                </ContactLink>
              )}
              {p.website && (
                <ContactLink providerId={p.id} href={p.website} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-block">
                  <Globe className="size-4" aria-hidden /> Website <ExternalLink className="size-3.5" aria-hidden />
                </ContactLink>
              )}
              {!p.phone && !p.whatsapp && !p.email && !p.website && <p className="text-sm text-muted">Chưa có thông tin liên hệ.</p>}
            </div>
            {address && (
              <div className="flex flex-col gap-1 border-t border-line pt-3 text-sm">
                <span className="inline-flex items-start gap-1.5 text-foreground">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden /> {address}
                </span>
                <a href={mapHref} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 pl-5.5 text-xs font-semibold text-link hover:underline">
                  Xem trên bản đồ (OpenStreetMap) <ExternalLink className="size-3" aria-hidden />
                </a>
              </div>
            )}
            {socials.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-line pt-3">
                {socials.map((x) => (
                  <ContactLink key={x.k} providerId={p.id} href={x.url} target="_blank" rel="noopener noreferrer nofollow" className="chip text-xs">
                    {x.label}
                  </ContactLink>
                ))}
              </div>
            )}
            <p className="border-t border-line pt-3 text-xs text-muted">HalloVN không môi giới và không nhận hoa hồng — bạn thỏa thuận trực tiếp với nhà cung cấp.</p>
          </section>

          {hasHours(p.hours) && (
            <section aria-labelledby="gio-mo-cua" className="card flex flex-col gap-2 p-4 sm:p-5">
              <h2 id="gio-mo-cua" className="section-title inline-flex items-center gap-1.5 text-base">
                <Clock className="size-4 text-muted" aria-hidden /> Giờ mở cửa
              </h2>
              <table className="w-full text-sm">
                <tbody>
                  {WEEKDAYS.map((d) => (
                    <tr key={d} className={d === todayKey ? "font-semibold text-foreground" : "text-muted"}>
                      <th scope="row" className="py-0.5 pr-3 text-left font-[inherit]">
                        {WEEKDAY_LABEL[d]}
                        {d === todayKey && <span className="sr-only"> (hôm nay)</span>}
                      </th>
                      <td className="py-0.5 text-right">{p.hours[d] || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-muted">Giờ ở Đức. Ngày lễ có thể khác — nên gọi trước.</p>
            </section>
          )}

          {guides.length > 0 && (
            <section className="card flex flex-col gap-2 p-4 text-sm">
              <h2 className="section-title text-sm">Cẩm nang liên quan</h2>
              {guides.map((g) => (
                <Link key={g.id} href={camNangCategoryPath(g.id)} className="font-semibold text-link hover:underline">
                  {g.title}
                </Link>
              ))}
            </section>
          )}
        </aside>
      </div>

      {similar.length > 0 && (
        <section aria-labelledby="tuong-tu" className="flex flex-col gap-3">
          <h2 id="tuong-tu" className="section-title text-lg">
            {cat?.title} khác {p.lat != null ? "ở gần" : ""}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((s) => (
              <li key={s.id} className="flex">
                <ProviderCard p={s} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export default function ProviderPage(props: PageProps) {
  return (
    <main className="page gap-6 md:gap-8" data-sec="de">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <ProviderView {...props} />
      </Suspense>
    </main>
  );
}
