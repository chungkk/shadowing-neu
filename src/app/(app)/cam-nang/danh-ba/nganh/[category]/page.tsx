import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Contact } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import DirectoryView, { type DirSearchParams } from "@/components/danh-ba/DirectoryView";
import DirectoryNotice from "@/components/danh-ba/DirectoryNotice";
import { CAM_NANG_OG_IMAGE, camNangCategoryPath, getCamNangCategory } from "@/lib/cam-nang";
import { DIR_CATEGORIES, danhBaPath, dirCategoryPath, getDirCategory, isDirCategory } from "@/lib/danh-ba-types";
import { pageMeta } from "@/lib/page-meta";
import { serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type PageProps = { params: Promise<{ category: string }>; searchParams: DirSearchParams };

export function generateStaticParams() {
  return DIR_CATEGORIES.map((c) => ({ category: c.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { category } = await params;
  const cat = getDirCategory(category);
  if (!cat) return { title: "Không tìm thấy ngành", robots: { index: false, follow: false } };
  return pageMeta({
    title: `${cat.title} nói tiếng Việt tại Đức – Danh bạ`,
    description: `${cat.description} Tìm ${cat.title.toLowerCase()} nói tiếng Việt gần bạn theo PLZ / thành phố. (${cat.germanTitle})`,
    path: dirCategoryPath(cat.id),
    image: CAM_NANG_OG_IMAGE,
  });
}

async function Header({ params }: { params: PageProps["params"] }) {
  const { category } = await params;
  if (!isDirCategory(category)) notFound();
  const cat = getDirCategory(category)!;
  const guides = cat.camNang.map(getCamNangCategory).filter((c) => !!c);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
      { "@type": "ListItem", position: 3, name: "Danh bạ", item: `${SITE_URL}${danhBaPath}` },
      { "@type": "ListItem", position: 4, name: cat.title, item: `${SITE_URL}${dirCategoryPath(cat.id)}` },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href={danhBaPath} className="inline-flex items-center gap-1 font-semibold hover:text-foreground hover:underline">
          <ChevronLeft className="size-3.5" aria-hidden /> Danh bạ
        </Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-foreground">{cat.title}</span>
      </nav>
      <PageHeader
        sec="de"
        icon={Contact}
        title={`${cat.title} nói tiếng Việt`}
        sub={cat.description}
        meta={
          <span lang="de" className="badge border border-line bg-sidebar font-medium text-muted">
            {cat.germanTitle}
          </span>
        }
      >
        {guides.length > 0 && (
          <p className="text-xs text-muted">
            Đọc trước khi liên hệ:{" "}
            {guides.map((g, i) => (
              <span key={g.id}>
                {i > 0 && " · "}
                <Link href={camNangCategoryPath(g.id)} className="font-semibold text-link hover:underline">
                  {g.title}
                </Link>
              </span>
            ))}
          </p>
        )}
      </PageHeader>
    </>
  );
}

async function Body({ params, searchParams }: PageProps) {
  const { category } = await params;
  if (!isDirCategory(category)) notFound();
  return <DirectoryView searchParams={searchParams} category={category} />;
}

export default function DirCategoryPage(props: PageProps) {
  return (
    <main className="page gap-6 md:gap-8" data-sec="de">
      <Suspense fallback={null}>
        <Header params={props.params} />
      </Suspense>
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Body {...props} />
      </Suspense>
      <DirectoryNotice />
    </main>
  );
}
