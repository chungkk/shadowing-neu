import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import CamNangBreadcrumb from "@/components/cam-nang/CamNangBreadcrumb";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import NewcomerChecklist from "@/components/cam-nang/NewcomerChecklist";
import { CAM_NANG_OG_IMAGE } from "@/lib/cam-nang";
import { NEWCOMER_LAST_CHECKED, NEWCOMER_PHASES } from "@/lib/cam-nang-newcomer";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Mới sang Đức: Checklist 14 thủ tục cần làm",
  description:
    "Checklist 14 việc cần làm khi mới sang Đức theo thứ tự: Anmeldung, Krankenkasse, thẻ cư trú, ngân hàng, Steuer-ID, đổi bằng lái và khai thuế.",
  path: "/cam-nang/moi-den",
  image: CAM_NANG_OG_IMAGE,
});

export default function CamNangNewcomerPage() {

  const allTasks = NEWCOMER_PHASES.flatMap((p) => p.tasks);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "HowTo",
        name: "Việc cần làm khi mới đến Đức",
        description:
          "Checklist 14 thủ tục thiết yếu khi mới sang Đức xếp theo mốc 2 tuần đầu, tháng đầu, 3–6 tháng đầu và khi đã ổn định, có trích dẫn điều luật gốc.",
        inLanguage: ["vi", "de"],
        step: allTasks.map((t, i) => ({
          "@type": "HowToStep",
          position: i + 1,
          name: t.title.vi,
          text: t.detail.vi,
          url: `${SITE_URL}/cam-nang/${t.articleId}`,
        })),
      },
      {
        "@type": "WebPage",
        url: `${SITE_URL}/cam-nang/moi-den`,
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: "Mới sang Đức", item: `${SITE_URL}/cam-nang/moi-den` },
        ],
      },
    ],
  };

  return (
    <main className="page gap-7" data-sec="guide">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <div className="flex flex-col gap-3">
        <CamNangBreadcrumb items={[{ label: "Cẩm nang tại Đức", href: "/cam-nang" }, { label: "Mới sang Đức" }]} />
        <PageHeader
          sec="guide"
          title="Việc cần làm khi mới đến Đức"
          sub={`Xếp theo thứ tự nên làm trong năm đầu. Kiểm tra lần cuối ${NEWCOMER_LAST_CHECKED}.`}
        >
          <CamNangSubnav active="newcomer" />
        </PageHeader>
      </div>

      <NewcomerChecklist />
    </main>
  );
}
