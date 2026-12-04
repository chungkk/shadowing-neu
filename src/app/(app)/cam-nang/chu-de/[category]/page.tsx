import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronLeft, Clock, Compass, FileText, Scale } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import {
  CAM_NANG_CATEGORIES,
  CAM_NANG_OG_IMAGE,
  camNangCategoryPath,
  getCamNangCategory,
  isCamNangCategory,
  listCamNangSummaries,
} from "@/lib/cam-nang";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type PageProps = {
  params: Promise<{ category: string }>;
};

export function generateStaticParams() {
  return CAM_NANG_CATEGORIES.map((c) => ({ category: c.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category } = await params;
  if (!isCamNangCategory(category)) {
    return { title: "Không tìm thấy chủ đề cẩm nang", robots: { index: false, follow: false } };
  }
  const cat = getCamNangCategory(category)!;
  return pageMeta({
    title: cat.seoTitle,
    description: cat.seoDescription,
    path: camNangCategoryPath(cat.id),
    image: CAM_NANG_OG_IMAGE,
  });
}

async function CategoryView({ params }: PageProps) {
  const { category } = await params;
  if (!isCamNangCategory(category)) notFound();

  const cat = getCamNangCategory(category)!;
  const articles = listCamNangSummaries(cat.id);
  const url = `${SITE_URL}${camNangCategoryPath(cat.id)}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: cat.title,
        description: cat.seoDescription,
        url,
        inLanguage: ["vi", "de"],
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: articles.length,
          itemListElement: articles.map((a, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}/cam-nang/${a.id}`,
            name: a.title,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: cat.title, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href="/cam-nang" className="inline-flex items-center gap-1 font-semibold hover:text-foreground hover:underline">
          <ChevronLeft className="size-3.5" aria-hidden /> Cẩm nang tại Đức
        </Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-foreground">{cat.title}</span>
      </nav>

      <PageHeader
        sec="de"
        icon={Compass}
        mascot
        title={cat.title}
        sub={cat.description}
        meta={
          <>
            <span lang="de" className="badge border border-line bg-sidebar font-medium text-muted">
              {cat.germanTitle}
            </span>
            <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text tabular-nums">
              {articles.length} bài cẩm nang
            </span>
          </>
        }
      >
        <nav aria-label="Chuyển lĩnh vực cẩm nang" className="flex flex-wrap gap-2 pt-1">
          {CAM_NANG_CATEGORIES.map((other) => (
            <Link
              key={other.id}
              href={camNangCategoryPath(other.id)}
              aria-current={other.id === cat.id ? "page" : undefined}
              className={`chip hit-44 text-xs ${other.id === cat.id ? "border-accent bg-accent-soft font-bold text-accent-text" : ""}`}
            >
              {other.title}
            </Link>
          ))}
          <Link href="/cam-nang/mau-thu" className="chip hit-44 text-xs">
            <FileText className="size-3.5" aria-hidden /> Mẫu thư &amp; tờ khai
          </Link>
        </nav>
      </PageHeader>

      {/* Tổng quan khung pháp lý của lĩnh vực */}
      <section className="card p-5 sm:p-6">
        <p className="text-sm leading-relaxed text-muted">{cat.intro}</p>
      </section>

      {/* Danh sách bài cẩm nang trong lĩnh vực */}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => (
          <li key={a.id} className="flex">
            <Link href={`/cam-nang/${a.id}`} className="group card card-link flex w-full flex-col gap-3 p-4 sm:p-5">
              <div className="flex items-start justify-between gap-2">
                <h2 className="text-base leading-snug font-bold text-foreground transition-colors group-hover:text-accent-text">
                  {a.title}
                </h2>
                <ArrowRight
                  className="mt-1 size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none"
                  aria-hidden
                />
              </div>

              <p className="line-clamp-3 text-xs leading-relaxed text-muted sm:text-[13px]">{a.summary}</p>

              <div className="mt-auto flex flex-col gap-2.5 border-t border-line pt-3">
                {a.laws.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {a.laws.slice(0, 3).map((law) => (
                      <span
                        key={law}
                        lang="de"
                        className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted"
                      >
                        {law}
                      </span>
                    ))}
                    {a.laws.length > 3 && (
                      <span className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted">
                        +{a.laws.length - 3}
                      </span>
                    )}
                  </div>
                )}
                <div className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1">
                    <Scale className="size-3.5" aria-hidden />
                    {a.laws.length > 0 ? `${a.laws.length} điều luật` : "Nguồn chính thức"}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="size-3.5" aria-hidden />
                    ~{a.readingMinutes} phút đọc
                  </span>
                </div>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function CamNangCategoryPage(props: PageProps) {
  return (
    <main className="page gap-6 md:gap-8" data-sec="de">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <CategoryView {...props} />
      </Suspense>
    </main>
  );
}
