import type { Metadata } from "next";
import { HelpCircle } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import FaqHub from "@/components/cam-nang/FaqHub";
import { CAM_NANG_OG_IMAGE, listCamNangSummaries } from "@/lib/cam-nang";
import { listCuratedFaqs, listMergedFaqGroups } from "@/lib/cam-nang-faq";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Hỏi đáp thủ tục tại Đức cho người Việt",
  description:
    "Tổng hợp câu hỏi thường gặp về cư trú, hộ chiếu, học nghề, đi làm, thuế, bảo hiểm, nhà ở và Deutschlandticket tại Đức — trả lời bằng tiếng Việt (kèm EN/DE) có dẫn điều luật gốc.",
  path: "/cam-nang/hoi-dap",
  image: CAM_NANG_OG_IMAGE,
});

export default function CamNangFaqPage() {
  const summaries = listCamNangSummaries();
  const groups = listMergedFaqGroups();
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const curatedCount = listCuratedFaqs().length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        name: "Hỏi đáp thủ tục tại Đức cho người Việt",
        url: `${SITE_URL}/cam-nang/hoi-dap`,
        inLanguage: ["vi", "en", "de"],
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
        mainEntity: groups.flatMap((g) =>
          g.items.map((it) => ({
            "@type": "Question",
            name: it.q,
            acceptedAnswer: { "@type": "Answer", text: it.a },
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
    <main className="page gap-7" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <PageHeader
        sec="de"
        icon={HelpCircle}
        title="Hỏi đáp thủ tục tại Đức"
        sub="Câu hỏi người Việt hay gặp nhất khi sống, học và làm việc tại Đức — trả lời rõ ràng kèm điều luật, nguồn chính thức và liên kết bài hướng dẫn đầy đủ."
        meta={
          <>
            <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
              {total} câu hỏi
            </span>
            <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text tabular-nums">
              {curatedCount} câu đối chiếu luật · VI / EN / DE
            </span>
          </>
        }
      >
        <CamNangSubnav active="faq" guideCount={summaries.length} templateCount={MAU_THU_COUNT} />
      </PageHeader>

      <FaqHub groups={groups} />
    </main>
  );
}
