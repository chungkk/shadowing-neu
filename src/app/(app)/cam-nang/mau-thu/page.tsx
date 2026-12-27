import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import CamNangBreadcrumb from "@/components/cam-nang/CamNangBreadcrumb";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import LetterCatalog from "@/components/cam-nang/LetterCatalog";
import { CAM_NANG_OG_IMAGE } from "@/lib/cam-nang";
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
    <main className="page gap-7 md:gap-9" data-sec="guide">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <div className="flex flex-col gap-3">
        <CamNangBreadcrumb items={[{ label: "Cẩm nang tại Đức", href: "/cam-nang" }, { label: "Mẫu thư & tờ khai" }]} />
        <PageHeader
          sec="guide"
          title="Mẫu thư tiếng Đức & Hướng dẫn tờ khai"
          sub="Hướng dẫn bằng tiếng Việt, thư tiếng Đức chuẩn DIN 5008 để in hoặc gửi email. Phần lý do bạn tự viết bằng tiếng Đức."
        >
          <CamNangSubnav active="templates" />
        </PageHeader>
      </div>

      <LetterCatalog categories={MAU_THU_CATEGORIES} templates={templates} />

      <p className="max-w-[70ch] text-sm leading-relaxed text-muted">
        Thông tin bạn nhập chỉ xử lý trên trình duyệt, HalloVN không lưu lại. Mẫu thư không thay thế tư vấn pháp lý, hãy đọc kỹ trước khi ký và gửi.
      </p>
    </main>
  );
}
