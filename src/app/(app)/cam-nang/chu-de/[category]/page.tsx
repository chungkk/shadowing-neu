import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Compass } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import CamNangBreadcrumb from "@/components/cam-nang/CamNangBreadcrumb";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import GuideCard from "@/components/cam-nang/GuideCard";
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

      <div className="flex flex-col gap-3">
        <CamNangBreadcrumb items={[{ label: "Cẩm nang tại Đức", href: "/cam-nang" }, { label: cat.title }]} />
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
          <CamNangSubnav active="guides" />
          <nav aria-label="Chuyển lĩnh vực cẩm nang" className="flex flex-wrap gap-2">
            {CAM_NANG_CATEGORIES.map((other) => (
              <Link
                key={other.id}
                href={camNangCategoryPath(other.id)}
                aria-current={other.id === cat.id ? "page" : undefined}
                className={`chip hit-44 text-xs ${other.id === cat.id ? "border-accent bg-accent-soft font-bold text-accent-text" : ""}`}
              >
                {other.order}. {other.title}
              </Link>
            ))}
          </nav>
        </PageHeader>
      </div>

      {/* Tổng quan khung pháp lý của lĩnh vực */}
      <section className="card p-5 sm:p-6">
        <p className="text-sm leading-relaxed text-muted">{cat.intro}</p>
      </section>

      {/* Danh sách bài cẩm nang trong lĩnh vực */}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((a) => (
          <li key={a.id} className="flex">
            <GuideCard article={a} Heading="h2" />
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
