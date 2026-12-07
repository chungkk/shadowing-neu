import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ExternalLink, Megaphone } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CamNangBreadcrumb from "@/components/cam-nang/CamNangBreadcrumb";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import UpcomingBadge from "@/components/cam-nang/UpcomingBadge";
import { CAM_NANG_OG_IMAGE, getCamNangArticle, listCamNangSummaries } from "@/lib/cam-nang";
import { listCamNangUpdates } from "@/lib/cam-nang-updates";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Cập nhật luật & mức mới tại Đức (2025–2027)",
  description:
    "Các thay đổi quy định ảnh hưởng tới người Việt tại Đức: lương tối thiểu, Kindergeld, Minijob, mức miễn thuế, Sperrkonto, ảnh sinh trắc cho thẻ cư trú.",
  path: "/cam-nang/cap-nhat",
  image: CAM_NANG_OG_IMAGE,
});

const fmt = (iso: string) => {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
};

export default function CamNangUpdatesPage() {
  const updates = listCamNangUpdates();
  const byYear = new Map<string, typeof updates>();
  for (const u of updates) {
    const year = u.effective.slice(0, 4);
    const list = byYear.get(year);
    if (list) list.push(u);
    else byYear.set(year, [u]);
  }
  const yearGroups = [...byYear.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  const minYear = yearGroups[yearGroups.length - 1]?.[0];
  const maxYear = yearGroups[0]?.[0];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Cập nhật luật & mức mới tại Đức",
        url: `${SITE_URL}/cam-nang/cap-nhat`,
        inLanguage: "vi",
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: "Cập nhật luật", item: `${SITE_URL}/cam-nang/cap-nhat` },
        ],
      },
    ],
  };

  return (
    <main className="page gap-7" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <div className="flex flex-col gap-3">
        <CamNangBreadcrumb items={[{ label: "Cẩm nang tại Đức", href: "/cam-nang" }, { label: "Cập nhật luật" }]} />
        <PageHeader
          sec="de"
          icon={Megaphone}
          title="Cập nhật luật & mức mới"
          sub="Những thay đổi quy định có ảnh hưởng trực tiếp tới người Việt ở Đức, xếp theo năm và ngày có hiệu lực. Mỗi mục dẫn tới bài hướng dẫn đã cập nhật."
          meta={
            <>
              <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
                {updates.length} mốc thay đổi
              </span>
              {minYear && maxYear && (
                <span className="badge border border-line bg-sidebar font-mono font-semibold text-muted tabular-nums">
                  {minYear}–{maxYear}
                </span>
              )}
            </>
          }
        >
          <CamNangSubnav active="updates" guideCount={listCamNangSummaries().length} templateCount={MAU_THU_COUNT} />
        </PageHeader>
      </div>

      <div className="flex flex-col gap-7">
        {yearGroups.map(([year, items]) => (
          <section key={year} aria-labelledby={`updates-year-${year}`} className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id={`updates-year-${year}`} className="section-title text-lg tabular-nums">
                Năm {year}
              </h2>
              <span className="badge badge-muted font-mono tabular-nums">{items.length} thay đổi</span>
            </div>

            <ol className="flex flex-col gap-3">
              {items.map((u) => {
                const article = getCamNangArticle(u.articleId);
                return (
                  <li key={`${u.effective}-${u.title}`} className="card flex flex-col gap-2 p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <time dateTime={u.effective} className="badge border border-line bg-sidebar font-mono font-semibold tabular-nums">
                        Từ {fmt(u.effective)}
                      </time>
                      <UpcomingBadge effective={u.effective} />
                      {u.law && (
                        <span lang="de" className="font-mono text-xs font-semibold text-muted">
                          {u.law}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base leading-snug font-bold text-foreground">{u.title}</h3>
                    <p className="text-sm leading-relaxed text-foreground/85">{u.body}</p>
                    <div className="flex flex-wrap items-center gap-4">
                      {article && (
                        <Link
                          href={`/cam-nang/${article.id}`}
                          className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                        >
                          Đọc bài: {article.title} <ArrowRight className="size-3.5" aria-hidden />
                        </Link>
                      )}
                      {u.source && (
                        <a
                          href={u.source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-link hover:underline"
                        >
                          Nguồn: {u.source.title} <ExternalLink className="size-3" aria-hidden />
                        </a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </div>
    </main>
  );
}
