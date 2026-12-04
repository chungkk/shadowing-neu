import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  Mail,
  PenTool,
  Scale,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import CvBuilderWorkspace from "@/components/cam-nang/CvBuilderWorkspace";
import FormGuideView from "@/components/cam-nang/FormGuideView";
import GuideVocabBox from "@/components/cam-nang/GuideVocabBox";
import LetterWorkspace from "@/components/cam-nang/LetterWorkspace";
import { getCamNangArticle } from "@/lib/cam-nang";
import {
  MAU_THU_COUNT,
  getLetterTemplateMeta,
  getMauThuCategory,
  listLetterTemplateSlugs,
  relatedTemplatesForTemplate,
} from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type PageProps = {
  params: Promise<{ slug: string }>;
};

const MAU_THU_DEFAULT_UPDATED = "2026-12-04";

export function generateStaticParams() {
  return listLetterTemplateSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const tpl = getLetterTemplateMeta(slug);
  if (!tpl) return { title: "Không tìm thấy mẫu thư", robots: { index: false, follow: false } };

  const category = getMauThuCategory(tpl.category);
  const updatedIso = `${tpl.formGuide?.lastChecked ?? MAU_THU_DEFAULT_UPDATED}T00:00:00+01:00`;
  const ogImage = {
    url: `/og/mau-thu/${tpl.id}`,
    width: 1200,
    height: 630,
    alt: `${tpl.title} (${tpl.germanTitle}) – HalloVN`,
  };
  const base = pageMeta({
    title: tpl.seoTitle,
    description: tpl.seoDescription,
    path: `/cam-nang/mau-thu/${tpl.id}`,
    image: ogImage,
    type: "article",
  });

  return {
    ...base,
    keywords: tpl.keywords,
    openGraph: {
      ...base.openGraph,
      type: "article",
      publishedTime: updatedIso,
      modifiedTime: updatedIso,
      section: category?.title,
      tags: tpl.keywords.slice(0, 8),
    },
  };
}

async function MauThuDetailContent({ params }: PageProps) {
  const { slug } = await params;
  const tpl = getLetterTemplateMeta(slug);
  if (!tpl) notFound();

  const category = getMauThuCategory(tpl.category);
  const relatedGuides = tpl.relatedGuides
    .map((id) => getCamNangArticle(id))
    .filter((a): a is NonNullable<typeof a> => a !== null);
  const relatedTemplates = relatedTemplatesForTemplate(tpl.id, tpl.category, 3);
  const url = `${SITE_URL}/cam-nang/mau-thu/${tpl.id}`;

  const updatedIso = `${tpl.formGuide?.lastChecked ?? MAU_THU_DEFAULT_UPDATED}T00:00:00+01:00`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: tpl.title,
        alternativeHeadline: tpl.germanTitle,
        description: tpl.seoDescription,
        url,
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        image: `${SITE_URL}/og/mau-thu/${tpl.id}`,
        inLanguage: ["vi", "de"],
        datePublished: updatedIso,
        dateModified: updatedIso,
        ...(category ? { articleSection: category.title } : {}),
        ...(tpl.keywords.length > 0 ? { keywords: tpl.keywords.join(", ") } : {}),
        isAccessibleForFree: true,
        isPartOf: { "@id": WEBSITE_ID },
        author: { "@id": ORGANIZATION_ID },
        publisher: { "@id": ORGANIZATION_ID },
        ...(tpl.sources.length > 0 ? { citation: tpl.sources.map((s) => s.url) } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: "Mẫu thư & tờ khai", item: `${SITE_URL}/cam-nang/mau-thu` },
          { "@type": "ListItem", position: 4, name: tpl.title, item: url },
        ],
      },
    ],
  };

  const formatLabel =
    tpl.format === "email"
      ? "E-MAIL"
      : tpl.format === "bewerbung"
        ? "DIN 5008 · CV & THƯ"
        : tpl.format === "form-guide"
          ? "HƯỚNG DẪN TỜ KHAI"
          : "BRIEF · DIN 5008";

  const HeaderIcon = tpl.format === "email" ? Mail : tpl.format === "form-guide" ? ClipboardList : FileText;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      {/* Breadcrumb */}
      <nav aria-label="Đường dẫn" className="mau-thu-no-print flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href="/cam-nang" className="font-medium hover:text-foreground hover:underline">
          Cẩm nang tại Đức
        </Link>
        <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
        <Link href="/cam-nang/mau-thu" className="font-medium hover:text-foreground hover:underline">
          Mẫu thư &amp; tờ khai
        </Link>
        {category && (
          <>
            <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
            <span className="font-semibold text-foreground">{category.title}</span>
          </>
        )}
      </nav>

      <PageHeader
        sec="de"
        compact
        icon={HeaderIcon}
        title={tpl.title}
        sub={
          <>
            <span lang="de" className="mb-1 block font-mono text-xs font-semibold text-accent-text">
              {tpl.germanTitle}
            </span>
            <span>{tpl.summary}</span>
          </>
        }
        meta={
          <>
            <span className="badge badge-accent font-mono text-[11px]">{formatLabel}</span>
            {tpl.requiresWetSignature && (
              <span className="badge badge-gold text-[11px]">
                <PenTool className="size-3" aria-hidden />
                Bắt buộc ký tay gốc
              </span>
            )}
            <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text">Miễn phí</span>
          </>
        }
        className="mau-thu-no-print"
      >
        {tpl.laws.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-semibold text-muted">Căn cứ pháp lý:</span>
            {tpl.laws.map((law) => (
              <span
                key={law}
                lang="de"
                className="rounded border border-line bg-sidebar px-2 py-0.5 font-mono text-xs font-semibold text-foreground"
              >
                {law}
              </span>
            ))}
          </div>
        )}
      </PageHeader>

      {/* Công cụ điền thư trực tiếp, trình tạo CV chuyên biệt hoặc Hướng dẫn điền từng ô tờ khai */}
      {tpl.format === "form-guide" && tpl.formGuide ? (
        <FormGuideView guide={tpl.formGuide} />
      ) : tpl.format === "bewerbung" ? (
        <CvBuilderWorkspace template={tpl} />
      ) : (
        <LetterWorkspace template={tpl} />
      )}

      {/* Lưu ý cách gửi & giữ bằng chứng */}
      {tpl.sendingTips.length > 0 && (
        <section aria-labelledby="mt-tips-title" className="mau-thu-no-print card flex flex-col gap-3.5 p-5 sm:p-6">
          <h2 id="mt-tips-title" className="section-title flex items-center gap-2 text-lg">
            <CheckCircle2 className="size-5 text-accent-text" aria-hidden />
            Cách gửi &amp; lưu ý thực tế tại Đức
          </h2>
          <ul className="flex flex-col gap-2.5">
            {tpl.sendingTips.map((tip) => (
              <li key={tip} className="surface flex items-start gap-2.5 p-3.5 text-sm leading-relaxed text-foreground">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Hộp từ vựng hành chính có phát âm tiếng Đức */}
      <div className="mau-thu-no-print">
        <GuideVocabBox vocab={tpl.vocab} />
      </div>

      {/* Nguồn luật & Cổng thông tin chính thức */}
      {tpl.sources.length > 0 && (
        <section aria-labelledby="mt-sources-title" className="mau-thu-no-print card flex flex-col gap-3 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mt-sources-title" className="section-title flex items-center gap-2 text-base sm:text-lg">
              <Scale className="size-5 text-accent-text" aria-hidden />
              Nguồn luật &amp; cổng thông tin đối chiếu
            </h2>
            {tpl.formGuide?.lastChecked && (
              <span className="text-xs text-muted">
                Kiểm tra lần cuối: <span className="font-mono font-semibold text-foreground">{tpl.formGuide.lastChecked}</span>
              </span>
            )}
          </div>
          <ul className="flex flex-col gap-2 text-sm">
            {tpl.sources.map((s) => (
              <li key={s.url} className="flex flex-wrap items-center gap-2">
                {s.tier && (
                  <span
                    className={`badge font-mono text-[10px] ${
                      s.tier === "law" ? "badge-accent" : s.tier === "official" ? "badge-link" : "badge-muted"
                    }`}
                  >
                    {s.tier === "law" ? "LUẬT" : s.tier === "official" ? "CHÍNH THỨC" : "UY TÍN"}
                  </span>
                )}
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-medium text-link hover:underline"
                >
                  <span className="break-words">{s.title}</span>
                  <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Liên kết tới bài Cẩm nang hướng dẫn chi tiết */}
      {relatedGuides.length > 0 && (
        <section aria-labelledby="mt-guides-title" className="mau-thu-no-print card flex flex-col gap-3.5 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mt-guides-title" className="section-title flex items-center gap-2 text-base sm:text-lg">
              <BookOpen className="size-5 text-accent-text" aria-hidden />
              Bài Cẩm nang hướng dẫn chi tiết liên quan
            </h2>
            <Link href="/cam-nang" className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline">
              Tất cả bài cẩm nang <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {relatedGuides.map((g) => (
              <Link key={g.id} href={`/cam-nang/${g.id}`} className="group surface card-link flex items-start gap-3 p-3.5">
                <div className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-foreground group-hover:text-accent-text">{g.title}</span>
                  <span className="mt-1 line-clamp-2 block text-xs leading-relaxed text-muted">{g.summary}</span>
                </div>
                <ArrowRight className="mt-1 size-4 shrink-0 text-muted group-hover:text-accent-text" aria-hidden />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Mẫu thư cùng nhóm */}
      {relatedTemplates.length > 0 && (
        <section aria-labelledby="mt-related-title" className="mau-thu-no-print flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mt-related-title" className="section-title text-base sm:text-lg">
              Mẫu thư khác cùng nhóm
            </h2>
            <Link href="/cam-nang/mau-thu" className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline">
              Tất cả {MAU_THU_COUNT} mẫu thư <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-3">
            {relatedTemplates.map((r) => (
              <li key={r.id} className="flex">
                <Link href={`/cam-nang/mau-thu/${r.id}`} className="group card card-link flex w-full flex-col gap-1.5 p-4">
                  <h3 className="text-sm leading-snug font-bold text-foreground group-hover:text-accent-text">{r.title}</h3>
                  <p lang="de" className="text-[11px] font-medium text-muted">
                    {r.germanTitle}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Miễn trừ trách nhiệm pháp lý */}
      <p className="mau-thu-no-print alert alert-info text-xs leading-relaxed sm:text-sm">
        <span>
          <b>Lưu ý pháp lý:</b> Mẫu thư là khuôn hành chính chung để tham khảo, không phải tư vấn pháp lý cho trường hợp cá nhân (<i>Rechtsdienstleistungsgesetz – RDG</i>). Bạn luôn tự kiểm tra ngày tháng, số liệu và điều khoản hợp đồng trước khi ký gửi.
        </span>
      </p>

      <div className="mau-thu-no-print">
        <Link href="/cam-nang/mau-thu" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-foreground">
          <ArrowLeft className="size-3.5" aria-hidden /> Quay lại danh sách mẫu thư &amp; tờ khai
        </Link>
      </div>
    </>
  );
}

export default function MauThuDetailPage(props: PageProps) {
  return (
    <main className="page gap-6" data-sec="de">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <MauThuDetailContent {...props} />
      </Suspense>
    </main>
  );
}
