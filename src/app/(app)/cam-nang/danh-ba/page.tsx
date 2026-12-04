import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Contact } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import DirectoryView, { type DirSearchParams } from "@/components/danh-ba/DirectoryView";
import DirectoryNotice from "@/components/danh-ba/DirectoryNotice";
import { CAM_NANG_OG_IMAGE } from "@/lib/cam-nang";
import { DIR_CATEGORIES, danhBaPath } from "@/lib/danh-ba-types";
import { pageMeta } from "@/lib/page-meta";
import { serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Danh bạ người Việt tại Đức – bác sĩ, thuế, luật sư, phiên dịch nói tiếng Việt",
  description:
    "Tìm bác sĩ, tư vấn thuế, luật sư, phiên dịch, trường lái và dịch vụ nói tiếng Việt gần bạn tại Đức. Tìm theo PLZ / thành phố, miễn phí, không cần đăng nhập.",
  path: danhBaPath,
  image: CAM_NANG_OG_IMAGE,
});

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
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href="/cam-nang" className="inline-flex items-center gap-1 font-semibold hover:text-foreground hover:underline">
          <ChevronLeft className="size-3.5" aria-hidden /> Cẩm nang tại Đức
        </Link>
        <span aria-hidden>/</span>
        <span className="font-semibold text-foreground">Danh bạ</span>
      </nav>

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
      />

      <Suspense fallback={<ListSkeleton rows={6} />}>
        <DirectoryView searchParams={searchParams} />
      </Suspense>

      <DirectoryNotice />
    </main>
  );
}
