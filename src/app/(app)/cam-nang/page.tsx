import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Car, Compass, Contact, FileText, GraduationCap, Landmark, Languages, ListChecks, Scale, Sparkles } from "lucide-react";
import PageHeader from "@/components/PageHeader";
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
    <main className="page gap-7 md:gap-9" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <PageHeader
        sec="de"
        icon={Compass}
        mascot
        title="Cẩm nang cuộc sống & thủ tục tại Đức"
        sub="Hướng dẫn rõ ràng bằng tiếng Việt về cư trú, học nghề, đi làm, thuế, bảo hiểm và đổi bằng lái — mọi mốc thời hạn, quyền lợi đều dẫn điều luật gốc từ gesetze-im-internet.de và cơ quan nhà nước Đức."
        meta={
          <>
            <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
              {CAM_NANG_CATEGORIES.length} lĩnh vực
            </span>
            <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
              {articles.length} bài hướng dẫn
            </span>
            <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
              {MAU_THU_COUNT} mẫu thư &amp; tờ khai
            </span>
            <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text">
              Trích dẫn luật gốc
            </span>
          </>
        }
      >
        <CamNangSubnav active="guides" guideCount={articles.length} templateCount={MAU_THU_COUNT} />
      </PageHeader>

      {/* 4 lối vào nhanh cân đối: Lộ trình mới đến · Quét/viết thư AI · Mẫu thư DIN 5008 · Danh bạ tiếng Việt */}
      <section aria-label="Công cụ & lộ trình nhanh" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/cam-nang/moi-den" className="group card card-link flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="icon-bubble tint-ok size-10 shrink-0">
              <ListChecks className="size-5" aria-hidden />
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none" aria-hidden />
          </div>
          <span className="text-sm font-bold text-foreground group-hover:text-accent-text">Mới sang Đức</span>
          <span className="text-xs leading-relaxed text-muted">
            Checklist 14 bước theo thứ tự từ 2 tuần đầu đến hết năm đầu tiên.
          </span>
        </Link>

        <Link href="/cam-nang/tro-ly" className="group card card-link flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="icon-bubble tint-accent size-10 shrink-0">
              <Sparkles className="size-5" aria-hidden />
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none" aria-hidden />
          </div>
          <span className="text-sm font-bold text-foreground group-hover:text-accent-text">Trợ lý giấy tờ AI</span>
          <span className="text-xs leading-relaxed text-muted">
            Chụp ảnh hoặc dán thư cơ quan Đức để dịch, bắt hạn chót &amp; soạn thư.
          </span>
        </Link>

        <Link href="/cam-nang/mau-thu" className="group card card-link flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="icon-bubble tint-accent size-10 shrink-0">
              <FileText className="size-5" aria-hidden />
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none" aria-hidden />
          </div>
          <span className="text-sm font-bold text-foreground group-hover:text-accent-text">Mẫu thư &amp; tờ khai</span>
          <span className="text-xs leading-relaxed text-muted">
            {MAU_THU_COUNT} mẫu thư chuẩn DIN 5008, CV xin việc &amp; hướng dẫn điền đơn.
          </span>
        </Link>

        <Link href="/cam-nang/danh-ba" className="group card card-link flex flex-col gap-2.5 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="icon-bubble tint-gold size-10 shrink-0">
              <Contact className="size-5" aria-hidden />
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none" aria-hidden />
          </div>
          <span className="text-sm font-bold text-foreground group-hover:text-accent-text">Danh bạ tiếng Việt</span>
          <span className="text-xs leading-relaxed text-muted">
            Tìm bác sĩ, tư vấn thuế, luật sư, phiên dịch, trường lái theo PLZ.
          </span>
        </Link>
      </section>

      <GuideCatalog categories={CAM_NANG_CATEGORIES} articles={articles} />

      {/* Nguồn biên soạn & liên kết hệ sinh thái học tập HalloVN */}
      <section aria-labelledby="cn-about-title" className="card flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-1.5">
          <h2 id="cn-about-title" className="section-title flex items-center gap-2 text-lg">
            <Scale className="size-5 text-accent-text" aria-hidden />
            Nguyên tắc biên soạn &amp; nguồn đối chiếu
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Mỗi bài cẩm nang trên HalloVN được biên soạn bằng tiếng Việt dễ hiểu dựa trực tiếp trên văn bản luật công khai của Cộng hoà Liên bang Đức (từ cổng chính thức{" "}
            <a href="https://www.gesetze-im-internet.de" target="_blank" rel="noopener noreferrer" className="font-semibold text-link hover:underline">
              gesetze-im-internet.de
            </a>{" "}
            theo § 5 UrhG) cùng tài liệu hướng dẫn của các cơ quan liên bang như BAMF, Bundesagentur für Arbeit, Deutsche Rentenversicherung và Make it in Germany. Cuối mỗi bài đều đính kèm nguyên văn điều luật tiếng Đức và hộp từ vựng hành chính có phát âm để bạn chủ động đối chiếu khi làm hồ sơ.
          </p>
        </div>

        <p className="alert alert-info text-xs leading-relaxed sm:text-sm">
          <span>
            <b>Lưu ý pháp lý:</b> Nội dung trên HalloVN là thông tin phổ biến kiến thức chung nhằm giúp cộng đồng người Việt tại Đức nắm quy trình cơ bản, không thay thế tư vấn pháp lý cho từng hồ sơ cụ thể (<i>Rechtsdienstleistungsgesetz – RDG</i>). Thủ tục thực tế có thể khác nhau theo từng bang hoặc thành phố.
          </span>
        </p>

        <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/tieng-duc" className="surface card-link flex items-center gap-3 p-3.5">
            <span className="icon-bubble tint-accent size-9 shrink-0">
              <Languages className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Tiếng Đức qua video</span>
              <span className="block text-xs text-muted">Shadowing &amp; Dictation A1–C2</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
          </Link>
          <Link href="/ngu-phap" className="surface card-link flex items-center gap-3 p-3.5">
            <span className="icon-bubble tint-accent size-9 shrink-0">
              <GraduationCap className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Ngữ pháp A1–B2</span>
              <span className="block text-xs text-muted">58 bài giải thích tiếng Việt</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
          </Link>
          <Link href="/lai-xe" className="surface card-link flex items-center gap-3 p-3.5">
            <span className="icon-bubble tint-gold size-9 shrink-0">
              <Car className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Lý thuyết lái xe Đức</span>
              <span className="block text-xs text-muted">1.700+ câu &amp; thi thử 30 câu</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
          </Link>
          <Link href="/leben-in-deutschland" className="surface card-link flex items-center gap-3 p-3.5">
            <span className="icon-bubble tint-coral size-9 shrink-0">
              <Landmark className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Leben in Deutschland</span>
              <span className="block text-xs text-muted">460 câu BAMF &amp; thi thử</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
