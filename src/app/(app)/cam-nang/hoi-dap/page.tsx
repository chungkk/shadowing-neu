import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import CamNangBreadcrumb from "@/components/cam-nang/CamNangBreadcrumb";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import FaqHub from "@/components/cam-nang/FaqHub";
import { CAM_NANG_OG_IMAGE } from "@/lib/cam-nang";
import { listMergedFaqGroups } from "@/lib/cam-nang-faq";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Hỏi đáp thủ tục tại Đức cho người Việt",
  description:
    "Giải đáp câu hỏi thường gặp về cư trú, hộ chiếu, học nghề, đi làm, thuế, bảo hiểm và nhà ở tại Đức bằng tiếng Việt, có dẫn điều luật gốc.",
  path: "/cam-nang/hoi-dap",
  image: CAM_NANG_OG_IMAGE,
});

export default function CamNangFaqPage() {
  const groups = listMergedFaqGroups();

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        name: "Hỏi đáp thủ tục tại Đức cho người Việt",
        url: `${SITE_URL}/cam-nang/hoi-dap`,
        inLanguage: ["vi", "de"],
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
        mainEntity: groups.flatMap((g) =>
          g.items.map((it) => ({
            "@type": "Question",
            name: it.q,
            acceptedAnswer: { "@type": "Answer", text: it.a.replace(/^\s*-\s+/gm, "• ") },
          })),
        ),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: "Hỏi đáp", item: `${SITE_URL}/cam-nang/hoi-dap` },
        ],
      },
    ],
  };

  return (
    <main className="page gap-7" data-sec="guide">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <div className="flex flex-col gap-3">
        <CamNangBreadcrumb items={[{ label: "Cẩm nang tại Đức", href: "/cam-nang" }, { label: "Hỏi đáp" }]} />
        <PageHeader
          sec="guide"
          title="Hỏi đáp thủ tục tại Đức"
          sub="Câu người Việt hay hỏi nhất, trả lời kèm điều luật và nguồn."
        >
          <CamNangSubnav active="faq" />
        </PageHeader>
      </div>

      <FaqHub groups={groups} />
    </main>
  );
}
