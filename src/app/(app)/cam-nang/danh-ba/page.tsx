import { Suspense } from "react";
import type { Metadata } from "next";
import { Contact } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import DirectoryView, { type DirSearchParams } from "@/components/danh-ba/DirectoryView";
import DirectoryNotice from "@/components/danh-ba/DirectoryNotice";
import { CAM_NANG_OG_IMAGE } from "@/lib/cam-nang";
import { DIR_CATEGORIES, danhBaPath, dirQuerySeoState } from "@/lib/danh-ba-types";
import { pageMeta } from "@/lib/page-meta";
import { serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export async function generateMetadata({ searchParams }: { searchParams: DirSearchParams }): Promise<Metadata> {
  const { hasFilterOrSort, page, noindex } = dirQuerySeoState(await searchParams);
  const meta = pageMeta({
    title: "Danh bạ dịch vụ tiếng Việt tại Đức theo PLZ",
    description:
      "Tìm bác sĩ, tư vấn thuế, luật sư, phiên dịch, trường lái và dịch vụ nói tiếng Việt gần bạn tại Đức theo PLZ hoặc thành phố. Miễn phí.",
    path: !hasFilterOrSort && page > 1 ? `${danhBaPath}?trang=${page}` : danhBaPath,
    image: CAM_NANG_OG_IMAGE,
  });
  return noindex ? { ...meta, robots: { index: false, follow: true } } : meta;
}

export default function DanhBaPage({ searchParams }: { searchParams: DirSearchParams }) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
      { "@type": "ListItem", position: 3, name: "Danh bạ", item: `${SITE_URL}${danhBaPath}` },
    ],
  };
  return (
    <main className="page gap-6 md:gap-8" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <PageHeader
        sec="de"
        icon={Contact}
        mascot
        title="Danh bạ dịch vụ nói tiếng Việt tại Đức"
        sub="Bác sĩ, tư vấn thuế, luật sư, phiên dịch, trường lái, chùa và hội đoàn — tìm theo mã bưu chính hoặc thành phố, liên hệ trực tiếp, miễn phí."
        meta={
          <>
            <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">{DIR_CATEGORIES.length} ngành</span>
            <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text">Miễn phí · không cần đăng nhập</span>
          </>
        }
      >
        <CamNangSubnav active="directory" />
      </PageHeader>

      <Suspense fallback={<ListSkeleton rows={6} />}>
        <DirectoryView searchParams={searchParams} />
      </Suspense>

      <DirectoryNotice />
    </main>
  );
}
