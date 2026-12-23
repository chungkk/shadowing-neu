import type { Metadata } from "next";
import InfoList from "@/components/InfoList";
import PageHeader from "@/components/PageHeader";
import CamNangBreadcrumb from "@/components/cam-nang/CamNangBreadcrumb";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import GuideCatalog from "@/components/cam-nang/GuideCatalog";
import {
  CAM_NANG_CATEGORIES,
  CAM_NANG_OG_IMAGE,
  listCamNangSummaries,
} from "@/lib/cam-nang";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export function generateMetadata(): Metadata {
  const guideCount = listCamNangSummaries().length;
  return pageMeta({
    title: "Cẩm nang cuộc sống & thủ tục tại Đức (Luật gốc)",
    description: `Tổng hợp ${guideCount} bài hướng dẫn thủ tục tại Đức: cư trú, học nghề, đi làm, thuế, bảo hiểm, nhà ở — kèm ${MAU_THU_COUNT} mẫu thư DIN 5008 & luật gốc.`,
    path: "/cam-nang",
    image: CAM_NANG_OG_IMAGE,
  });
}

export default function CamNangIndexPage() {
  const articles = listCamNangSummaries();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Cẩm nang cuộc sống & thủ tục tại Đức",
        description:
          "Kho bài hướng dẫn thủ tục cư trú, học nghề, lao động, thuế, y tế và đời sống tại Đức bằng tiếng Việt có trích dẫn điều luật gốc.",
        url: `${SITE_URL}/cam-nang`,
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
        ],
      },
    ],
  };

  return (
    <main className="page gap-7 md:gap-9" data-sec="guide">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <div className="flex flex-col gap-3">
        <CamNangBreadcrumb items={[{ label: "Cẩm nang tại Đức" }]} />
        <PageHeader
          sec="guide"
          title="Cẩm nang cuộc sống & thủ tục tại Đức"
          sub={`${articles.length} bài hướng dẫn bằng tiếng Việt, đối chiếu luật gốc của Đức.`}
        >
          <CamNangSubnav active="guides" />
        </PageHeader>
      </div>

      <GuideCatalog categories={CAM_NANG_CATEGORIES} articles={articles} />

      <InfoList
        id="cn-about-title"
        title="Về cẩm nang này"
        items={[
          {
            q: "Nội dung lấy từ đâu?",
            a: (
              <>
                Từ văn bản luật công khai trên{" "}
                <a href="https://www.gesetze-im-internet.de" target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-text underline-offset-4 hover:underline">
                  gesetze-im-internet.de
                </a>{" "}
                và tài liệu của BAMF, Bundesagentur für Arbeit, Deutsche Rentenversicherung, Make it in Germany. Cuối mỗi bài có nguyên văn điều luật để bạn đối chiếu.
              </>
            ),
          },
        ]}
      />
      <p className="max-w-[70ch] text-sm leading-relaxed text-muted">
        Thông tin chung, không thay thế tư vấn pháp lý cho từng hồ sơ. Thủ tục có thể khác nhau theo bang hoặc thành phố.
      </p>
    </main>
  );
}
