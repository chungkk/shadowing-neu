import { Suspense } from "react";
import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import PaperworkAssistant from "@/components/cam-nang/PaperworkAssistant";
import { CAM_NANG_OG_IMAGE, listCamNangSummaries } from "@/lib/cam-nang";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Trợ lý AI dịch thư cơ quan & soạn thư tiếng Đức",
  description:
    "Chụp ảnh, tải PDF hoặc dán thư Ausländerbehörde, Finanzamt, Jobcenter, chủ nhà để AI giải thích tiếng Việt, bắt hạn chót và soạn thư hồi đáp.",
  path: "/cam-nang/tro-ly",
  image: CAM_NANG_OG_IMAGE,
});

export default function CamNangAssistantPage() {
  const url = `${SITE_URL}/cam-nang/tro-ly`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "Trợ lý giấy tờ AI tại Đức – HalloVN",
        description:
          "Công cụ AI đọc hiểu thư cơ quan Đức (Ausländerbehörde, Finanzamt, Jobcenter, chủ nhà), bắt hạn chót và soạn thư hồi đáp tiếng Đức cho người Việt.",
        url,
        inLanguage: ["vi", "de"],
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "All",
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: "Trợ lý giấy tờ AI", item: url },
        ],
      },
    ],
  };

  return (
    <main className="page gap-7" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <PageHeader
        sec="de"
        icon={Sparkles}
        title="Trợ lý giấy tờ AI"
        sub="Nhận thư tiếng Đức mà chưa hiểu? Chụp ảnh, tải PDF hoặc dán chữ để biết ai gửi, hạn đến bao giờ và cần chuẩn bị gì; lưu hạn vào Nhắc hạn chỉ với một nút. Cần gửi thư ngắn? Viết bằng tiếng Việt, AI soạn thư tiếng Đức kèm bản dịch."
        meta={
          <span className="badge border border-line bg-sidebar font-semibold text-foreground">Miễn phí · cần đăng nhập</span>
        }
      >
        <CamNangSubnav active="assistant" guideCount={listCamNangSummaries().length} templateCount={MAU_THU_COUNT} />
      </PageHeader>

      <Suspense fallback={<ListSkeleton rows={5} />}>
        <PaperworkAssistant />
      </Suspense>
    </main>
  );
}
