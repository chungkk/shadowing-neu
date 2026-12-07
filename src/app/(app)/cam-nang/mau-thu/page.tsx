import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, FileText, Scale, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CamNangBreadcrumb from "@/components/cam-nang/CamNangBreadcrumb";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import LetterCatalog from "@/components/cam-nang/LetterCatalog";
import { CAM_NANG_OG_IMAGE, listCamNangSummaries } from "@/lib/cam-nang";
import { MAU_THU_CATEGORIES, MAU_THU_COUNT, listLetterTemplateMetas } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Mẫu thư tiếng Đức DIN 5008 & Điền tờ khai",
  description: `${MAU_THU_COUNT} mẫu thư hành chính tiếng Đức chuẩn DIN 5008 & hướng dẫn điền tờ khai miễn phí: báo ốm, nghỉ việc, gia hạn cư trú, thuê nhà, SCHUFA.`,
  path: "/cam-nang/mau-thu",
  image: CAM_NANG_OG_IMAGE,
});

export default function MauThuIndexPage() {
  const templates = listLetterTemplateMetas();
  const guideCount = listCamNangSummaries().length;
  const interactiveCount = templates.filter((t) => t.format !== "form-guide").length;
  const formGuideCount = templates.filter((t) => t.format === "form-guide").length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Mẫu thư hành chính tiếng Đức (DIN 5008) & Hướng dẫn điền tờ khai",
        description:
          "Kho mẫu thư tiếng Đức chuẩn DIN 5008, mẫu email và hướng dẫn điền tờ khai chính thức miễn phí cho người Việt tại Đức.",
        url: `${SITE_URL}/cam-nang/mau-thu`,
        inLanguage: ["vi", "de"],
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: templates.length,
          itemListElement: templates.map((t, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}/cam-nang/mau-thu/${t.id}`,
            name: `${t.title} (${t.germanTitle})`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: "Mẫu thư & tờ khai", item: `${SITE_URL}/cam-nang/mau-thu` },
        ],
      },
    ],
  };

  return (
    <main className="page gap-7 md:gap-9" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <div className="flex flex-col gap-3">
        <CamNangBreadcrumb items={[{ label: "Cẩm nang tại Đức", href: "/cam-nang" }, { label: "Mẫu thư & tờ khai" }]} />
        <PageHeader
          sec="de"
          icon={FileText}
          mascot
          title="Mẫu thư tiếng Đức & Hướng dẫn tờ khai"
          sub="Điền thông tin bằng giao diện tiếng Việt, nhận ngay thư tiếng Đức chuẩn hành chính DIN 5008 hoặc email để sao chép và in/lưu PDF miễn phí — kèm hướng dẫn từng ô cho các tờ khai phổ biến."
          meta={
            <>
              <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
                {interactiveCount} mẫu thư &amp; email
              </span>
              <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
                {formGuideCount} hướng dẫn tờ khai
              </span>
              <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text">
                Miễn phí 100%
              </span>
            </>
          }
        >
          <CamNangSubnav active="templates" guideCount={guideCount} templateCount={MAU_THU_COUNT} />
        </PageHeader>
      </div>

      <LetterCatalog categories={MAU_THU_CATEGORIES} templates={templates} />

      <section aria-labelledby="mt-privacy-title" className="card flex flex-col gap-4 p-5 sm:p-6">
        <div className="flex flex-col gap-1.5">
          <h2 id="mt-privacy-title" className="section-title flex items-center gap-2 text-lg">
            <ShieldCheck className="size-5 text-accent-text" aria-hidden />
            Xử lý cục bộ &amp; chuẩn hành chính DIN 5008
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Toàn bộ thông tin cá nhân bạn nhập (họ tên, địa chỉ, ngày sinh, số hồ sơ, IBAN…) chỉ dùng để ghép văn bản ngay trên trình duyệt của bạn. HalloVN không thu thập hay lưu trữ dữ liệu bạn điền lên máy chủ. Khi bấm <b>In / Lưu PDF</b>, hệ thống xuất khổ giấy A4 chuẩn DIN 5008 (đúng vị trí cửa sổ phong bì và vạch gấp giấy tại Đức).
          </p>
        </div>

        <p className="alert alert-info text-xs leading-relaxed sm:text-sm">
          <span>
            <Scale className="mr-1.5 inline size-4 align-text-bottom text-accent-text" aria-hidden />
            <b>Lưu ý pháp lý:</b> Các mẫu thư là khung hành chính phổ biến nhằm hỗ trợ cộng đồng người Việt tại Đức, không thay thế tư vấn pháp lý cho từng tranh chấp cụ thể (<i>Rechtsdienstleistungsgesetz – RDG</i>). Luôn đọc kỹ nội dung trước khi ký và gửi.
          </span>
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-sm">
          <span className="text-muted">Cần đọc kỹ quy định luật gốc Đức trước khi viết thư?</span>
          <Link href="/cam-nang" className="inline-flex items-center gap-1 font-bold text-link hover:underline">
            Xem {guideCount} bài Cẩm nang luật gốc <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
