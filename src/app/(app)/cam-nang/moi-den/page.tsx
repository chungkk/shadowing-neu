import type { Metadata } from "next";
import { ListChecks } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CamNangBreadcrumb from "@/components/cam-nang/CamNangBreadcrumb";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import NewcomerChecklist from "@/components/cam-nang/NewcomerChecklist";
import { CAM_NANG_OG_IMAGE, listCamNangSummaries } from "@/lib/cam-nang";
import { NEWCOMER_LAST_CHECKED, NEWCOMER_PHASES, NEWCOMER_TOTAL_TASKS } from "@/lib/cam-nang-newcomer";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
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
  const summaries = listCamNangSummaries();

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
    <main className="page gap-7" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <div className="flex flex-col gap-3">
        <CamNangBreadcrumb items={[{ label: "Cẩm nang tại Đức", href: "/cam-nang" }, { label: "Mới sang Đức" }]} />
        <PageHeader
          sec="de"
          icon={ListChecks}
          title="Việc cần làm khi mới đến Đức"
          sub="Xếp theo thứ tự nên làm từ 2 tuần đầu tới hết năm đầu tiên. Đánh dấu từng việc khi xong — mỗi mục đều có điều luật gốc và bài hướng dẫn chi tiết."
          meta={
            <>
              <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
                {NEWCOMER_TOTAL_TASKS} đầu việc
              </span>
              <span className="badge border border-line bg-sidebar font-semibold text-foreground">
                4 giai đoạn
              </span>
              <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text">
                Stand {NEWCOMER_LAST_CHECKED} · VI / EN / DE
              </span>
            </>
          }
        >
          <CamNangSubnav active="newcomer" guideCount={summaries.length} templateCount={MAU_THU_COUNT} />
        </PageHeader>
      </div>

      <NewcomerChecklist />
    </main>
  );
}
