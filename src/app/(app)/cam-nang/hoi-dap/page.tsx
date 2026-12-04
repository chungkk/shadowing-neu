import type { Metadata } from "next";
import { HelpCircle } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import FaqHub, { type FaqHubGroup } from "@/components/cam-nang/FaqHub";
import { CAM_NANG_CATEGORIES, CAM_NANG_OG_IMAGE, getCamNangArticle, listCamNangSummaries } from "@/lib/cam-nang";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Hỏi đáp thủ tục tại Đức cho người Việt",
  description:
    "Tổng hợp câu hỏi thường gặp về cư trú, học nghề, đi làm, thuế, bảo hiểm và nhà ở tại Đức, trả lời bằng tiếng Việt có dẫn điều luật gốc.",
  path: "/cam-nang/hoi-dap",
  image: CAM_NANG_OG_IMAGE,
});

export default function CamNangFaqPage() {
  const summaries = listCamNangSummaries();
  const groups: FaqHubGroup[] = CAM_NANG_CATEGORIES.map((c) => ({
    id: c.id,
    title: c.title,
    items: summaries
      .filter((s) => s.category === c.id)
      .flatMap((s) =>
        (getCamNangArticle(s.id)?.faq ?? []).map((f) => ({ q: f.q, a: f.a, articleId: s.id, articleTitle: s.title })),
      ),
  })).filter((g) => g.items.length > 0);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        name: "Hỏi đáp thủ tục tại Đức cho người Việt",
        url: `${SITE_URL}/cam-nang/hoi-dap`,
        inLanguage: "vi",
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
        mainEntity: groups.flatMap((g) =>
          g.items.map((it) => ({ "@type": "Question", name: it.q, acceptedAnswer: { "@type": "Answer", text: it.a } })),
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
        sub="Câu hỏi người Việt hay gặp khi làm giấy tờ ở Đức, trả lời ngắn gọn kèm điều luật. Mỗi câu dẫn tới bài hướng dẫn đầy đủ."
        meta={
          <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
            {total} câu hỏi
          </span>
        }
      >
        <CamNangSubnav active="faq" guideCount={summaries.length} templateCount={MAU_THU_COUNT} />
      </PageHeader>

      <FaqHub groups={groups} />
    </main>
  );
}
