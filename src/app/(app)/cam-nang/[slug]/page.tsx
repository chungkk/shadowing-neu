import { Suspense } from "react";
import RelatedProviders from "@/components/danh-ba/RelatedProviders";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Car,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  ExternalLink,
  FileText,
  GraduationCap,
  HelpCircle,
  Landmark,
  Languages,
  Scale,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import GuideChecklist from "@/components/cam-nang/GuideChecklist";
import GuideFacts from "@/components/cam-nang/GuideFacts";
import GuideMarkdown from "@/components/cam-nang/GuideMarkdown";
import ReportIssue from "@/components/cam-nang/ReportIssue";
import GuideVocabBox from "@/components/cam-nang/GuideVocabBox";
import {
  camNangCategoryPath,
  getAdjacentCamNang,
  getCamNangArticle,
  getCamNangCategory,
  getRelatedCamNang,
  listCamNangSummaries,
  practiceLinksForArticle,
  type PracticeLink,
} from "@/lib/cam-nang";
import { templatesForCamNangArticle } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return listCamNangSummaries().map((a) => ({ slug: a.id }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const article = getCamNangArticle(slug);
  if (!article) return { title: "Không tìm thấy bài cẩm nang", robots: { index: false, follow: false } };

  const category = getCamNangCategory(article.category);
  const updatedIso = `${article.updated}T00:00:00+01:00`;
  const ogImage = {
    url: `/og/cam-nang/${article.id}`,
    width: 1200,
    height: 630,
    alt: `${article.title} – HalloVN`,
  };
  const base = pageMeta({
    title: article.seoTitle,
    description: article.seoDescription,
    path: `/cam-nang/${article.id}`,
    image: ogImage,
    type: "article",
  });

  return {
    ...base,
    keywords: article.keywords,
    openGraph: {
      ...base.openGraph,
      type: "article",
      publishedTime: updatedIso,
      modifiedTime: updatedIso,
      section: category?.title,
      tags: article.keywords.slice(0, 8),
    },
  };
}

function PracticeIcon({ kind }: { kind: PracticeLink["kind"] }) {
  if (kind === "laixe") return <Car className="size-4" aria-hidden />;
  if (kind === "lid") return <Landmark className="size-4" aria-hidden />;
  if (kind === "ngu-phap") return <GraduationCap className="size-4" aria-hidden />;
  if (kind === "vocab") return <BookOpen className="size-4" aria-hidden />;
  return <Languages className="size-4" aria-hidden />;
}

async function CamNangContent({ params }: PageProps) {
  const { slug } = await params;
  const article = getCamNangArticle(slug);
  if (!article) notFound();

  const category = getCamNangCategory(article.category);
  const related = getRelatedCamNang(article.id, article.category, 3);
  const { prev, next } = getAdjacentCamNang(article.id);
  const practiceLinks = practiceLinksForArticle(article.id, article.category);
  const relatedTemplates = templatesForCamNangArticle(article.id);
  const officialLinks = article.sources.filter((s) => s.tier !== "law" && !s.url.includes("gesetze-im-internet.de"));
  const url = `${SITE_URL}/cam-nang/${article.id}`;
  const categoryUrl = category ? `${SITE_URL}${camNangCategoryPath(category.id)}` : null;
  const [y, m] = article.updated.split("-");
  const checkedLabel = y && m ? `${m}/${y}` : article.updated;

  const breadcrumbItems = [
    { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
    ...(category && categoryUrl
      ? [{ "@type": "ListItem", position: 3, name: category.title, item: categoryUrl }]
      : []),
    { "@type": "ListItem", position: category ? 4 : 3, name: article.title, item: url },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: article.seoDescription,
        url,
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        image: `${SITE_URL}/og/cam-nang/${article.id}`,
        inLanguage: ["vi", "de"],
        datePublished: `${article.updated}T00:00:00+01:00`,
        dateModified: `${article.updated}T00:00:00+01:00`,
        wordCount: article.wordCount,
        ...(category ? { articleSection: category.title } : {}),
        ...(article.keywords.length > 0 ? { keywords: article.keywords.join(", ") } : {}),
        isAccessibleForFree: true,
        isPartOf: { "@id": WEBSITE_ID },
        author: { "@id": ORGANIZATION_ID },
        publisher: { "@id": ORGANIZATION_ID },
        ...(article.sources.length > 0 ? { citation: article.sources.map((s) => s.url) } : {}),
      },
      ...(article.steps.length > 0
        ? [
            {
              "@type": "HowTo",
              name: article.title,
              step: article.steps.map((s, i) => ({
                "@type": "HowToStep",
                position: i + 1,
                name: s.title,
                text: s.law ? `${s.detail} (${s.law})` : s.detail || s.title,
              })),
            },
          ]
        : []),
      ...(article.faq.length > 0
        ? [
            {
              "@type": "FAQPage",
              mainEntity: article.faq.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: { "@type": "Answer", text: item.a },
              })),
            },
          ]
        : []),
      {
        "@type": "BreadcrumbList",
        itemListElement: breadcrumbItems,
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      {/* Đường dẫn phân cấp */}
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href="/cam-nang" className="font-medium hover:text-foreground hover:underline">
          Cẩm nang tại Đức
        </Link>
        {category && (
          <>
            <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
            <Link href={camNangCategoryPath(category.id)} className="hover:text-foreground hover:underline">
              {category.title}
            </Link>
          </>
        )}
      </nav>

      <PageHeader
        sec="de"
        compact
        icon={Compass}
        title={article.title}
        sub={article.summary}
        meta={
          <>
            {category && (
              <span className="badge border border-line bg-sidebar font-semibold text-foreground">{category.title}</span>
            )}
            <span className="badge border border-line bg-sidebar font-mono text-muted tabular-nums">
              <Clock className="size-3" aria-hidden /> ~{article.readingMinutes} phút
            </span>
            <span className="badge border border-line bg-sidebar font-mono text-muted tabular-nums">
              Kiểm tra lần cuối: {checkedLabel}
            </span>
          </>
        }
      >
        {article.laws.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-semibold text-muted">Căn cứ chính:</span>
            {article.laws.map((law) => (
              <a
                key={law}
                href="#dieu-luat-goc"
                lang="de"
                className="rounded border border-line bg-sidebar px-2 py-0.5 font-mono text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-text"
              >
                {law}
              </a>
            ))}
          </div>
        )}
      </PageHeader>

      {/* Bố cục 2 cột: nội dung chính + mục lục dính bên phải */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_17.5rem] lg:gap-8">
        <article className="flex min-w-0 flex-col gap-6">
          <GuideFacts facts={article.facts} />
          <GuideChecklist articleId={article.id} steps={article.steps} />
          <GuideMarkdown content={article.body} />

          {/* Mẫu thư tiếng Đức & hướng dẫn tờ khai áp dụng trực tiếp cho bài này */}
          {relatedTemplates.length > 0 && (
            <section
              id="mau-thu-ap-dung"
              aria-labelledby="related-templates-title"
              className="card flex scroll-mt-20 flex-col gap-3.5 p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="related-templates-title" className="section-title flex items-center gap-2 text-lg">
                  <FileText className="size-5 text-accent-text" aria-hidden />
                  Mẫu thư &amp; tờ khai áp dụng ngay
                </h2>
                <Link
                  href="/cam-nang/mau-thu"
                  className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                >
                  Tất cả mẫu thư <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Điền thông tin trực tiếp trên trình duyệt (không lưu dữ liệu cá nhân) để tạo thư tiếng Đức chuẩn DIN 5008, sao chép hoặc tải PDF miễn phí.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {relatedTemplates.map((t) => (
                  <Link
                    key={t.id}
                    href={`/cam-nang/mau-thu/${t.id}`}
                    className="group surface card-link flex items-start gap-3 p-3.5"
                  >
                    <span className="icon-bubble tint-accent size-9 shrink-0">
                      <FileText className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold text-foreground group-hover:text-accent-text">
                        {t.title}
                      </span>
                      <span lang="de" className="mt-0.5 block text-[11px] font-medium text-muted">
                        {t.germanTitle}
                      </span>
                      <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-accent-text">
                        {t.format === "form-guide" ? "Xem hướng dẫn điền" : "Điền & xuất PDF"}
                        <ArrowRight className="size-3" aria-hidden />
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Hộp từ vựng hành chính Đức–Việt có nút nghe phát âm */}
          <GuideVocabBox vocab={article.vocab} />

          {/* Câu hỏi thường gặp (FAQ + FAQPage schema) */}
          {article.faq.length > 0 && (
            <section
              id="cau-hoi-thuong-gap"
              aria-labelledby="faq-title"
              className="card flex scroll-mt-20 flex-col gap-3.5 p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="faq-title" className="section-title flex items-center gap-2 text-lg">
                  <HelpCircle className="size-5 text-accent-text" aria-hidden />
                  Câu hỏi thường gặp
                </h2>
                <span className="badge badge-muted font-mono tabular-nums">{article.faq.length} câu hỏi</span>
              </div>
              <div className="flex flex-col gap-2.5">
                {article.faq.map((item, idx) => (
                  <details key={item.q} open={idx === 0} className="quiz-faq group">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                      <span className="leading-snug">{item.q}</span>
                      <ChevronDown
                        className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                        aria-hidden
                      />
                    </summary>
                    <p className="mt-2.5 border-t border-line/70 pt-2.5 text-sm leading-relaxed text-muted">{item.a}</p>
                  </details>
                ))}
              </div>
            </section>
          )}

          {/* Trích dẫn nguyên văn điều luật gốc tiếng Đức (§ 5 UrhG) & nguồn chính thức */}
          {(article.lawExcerpts.length > 0 || officialLinks.length > 0) && (
            <section id="dieu-luat-goc" aria-labelledby="laws-title" className="card flex scroll-mt-20 flex-col gap-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="laws-title" className="section-title flex items-center gap-2 text-lg">
                  <Scale className="size-5 text-accent-text" aria-hidden />
                  Trích dẫn điều luật gốc &amp; nguồn chính thức
                </h2>
                {article.lawExcerpts.length > 0 && (
                  <span className="badge badge-muted font-mono tabular-nums">§ 5 UrhG · {article.lawExcerpts.length} điều luật</span>
                )}
              </div>

              {article.lawExcerpts.length > 0 && (
                <div className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line">
                  {article.lawExcerpts.map((law, idx) => (
                    <details key={law.url} open={idx === 0} className="group bg-card">
                      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-card-2/60 [&::-webkit-details-marker]:hidden">
                        <span lang="de" className="min-w-0 flex-1 leading-snug">
                          {law.title}
                        </span>
                        <ChevronDown
                          className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                          aria-hidden
                        />
                      </summary>
                      <div className="flex flex-col gap-3 border-t border-line bg-background/60 px-4 py-3.5">
                        <p lang="de" className="whitespace-pre-line text-xs leading-relaxed text-muted sm:text-[13px]">
                          {law.excerpt}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          {law.fetched && <span className="text-muted">Đối chiếu bản luật ngày {law.fetched}</span>}
                          <a
                            href={law.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-link hover:underline"
                          >
                            {law.truncated ? "Xem toàn văn trên gesetze-im-internet.de" : "Mở trên gesetze-im-internet.de"}
                            <ExternalLink className="size-3.5" aria-hidden />
                          </a>
                        </div>
                      </div>
                    </details>
                  ))}
                </div>
              )}

              {officialLinks.length > 0 && (
                <div className="flex flex-col gap-2 pt-1">
                  <h3 className="text-xs font-bold tracking-wide text-muted uppercase">Cổng thông tin cơ quan nhà nước Đức</h3>
                  <ul className="flex flex-col gap-1.5 text-sm">
                    {officialLinks.map((s) => (
                      <li key={s.url}>
                        <a
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-link hover:underline"
                        >
                          <span className="break-words">{s.title}</span>
                          <ExternalLink className="size-3.5 shrink-0" aria-hidden />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Miễn trừ trách nhiệm pháp lý */}
          <p className="alert alert-info text-xs leading-relaxed sm:text-sm">
            <span>
              <b>Lưu ý:</b> Bài viết tổng hợp quy định chung từ văn bản luật và cổng thông tin chính thức của CHLB Đức nhằm hỗ trợ cộng đồng người Việt, không thay thế tư vấn pháp lý cho từng trường hợp cụ thể (<i>Rechtsdienstleistungsgesetz</i>). Khi có vướng mắc hồ sơ cá nhân, hãy liên hệ trực tiếp cơ quan có thẩm quyền tại địa phương hoặc trung tâm tư vấn nhập cư (<i>Migrationsberatung – MBE / JMD</i>). HalloVN là dịch vụ tư nhân, không thuộc và không đại diện cho cơ quan nhà nước nào; thông tin của cơ quan nhà nước mới là căn cứ.
            </span>
          </p>

          {/* Minh bạch biên tập + báo lỗi */}
          <div className="flex flex-col gap-3 border-t border-line pt-4">
            <p className="text-xs leading-relaxed text-muted">
              Kiểm tra lần cuối: <b className="text-foreground tabular-nums">{checkedLabel}</b> · Soạn với sự hỗ trợ của AI, có người biên tập và đối chiếu với văn bản luật gốc.
            </p>
            <ReportIssue path={`/cam-nang/${article.id}`} title={article.title} />
          </div>

          {/* Thực hành liên quan trên HalloVN */}
          <section aria-labelledby="practice-links-title" className="card flex flex-col gap-3 p-4 sm:p-5">
            <h2 id="practice-links-title" className="section-title text-base">
              Thực hành liên quan trên HalloVN
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {practiceLinks.map((item) => (
                <Link key={item.href} href={item.href} className="surface card-link flex items-center gap-3 p-3.5">
                  <span className="icon-bubble tint-accent size-9 shrink-0">
                    <PracticeIcon kind={item.kind} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-foreground">{item.title}</span>
                    <span className="block text-xs text-muted">{item.subtitle}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              ))}
            </div>
          </section>

          {/* Nhà cung cấp nói tiếng Việt liên quan (đọc DB → render động riêng phần này) */}
          <Suspense fallback={null}>
            <RelatedProviders camNangCategory={article.category} />
          </Suspense>

          {/* Điều hướng bài trước / bài tiếp theo */}
          {(prev || next) && (
            <nav aria-label="Bài cẩm nang kế tiếp" className="grid gap-3 sm:grid-cols-2">
              {prev ? (
                <Link href={`/cam-nang/${prev.id}`} className="group card card-link flex flex-col gap-1 p-4">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                    <ArrowLeft className="size-3.5" aria-hidden /> Bài trước
                  </span>
                  <span className="text-sm leading-snug font-bold text-foreground group-hover:text-accent-text">
                    {prev.title}
                  </span>
                </Link>
              ) : (
                <div className="hidden sm:block" />
              )}
              {next && (
                <Link href={`/cam-nang/${next.id}`} className="group card card-link flex flex-col gap-1 p-4 sm:items-end sm:text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                    Bài tiếp theo <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                  <span className="text-sm leading-snug font-bold text-foreground group-hover:text-accent-text">
                    {next.title}
                  </span>
                </Link>
              )}
            </nav>
          )}

          {/* Bài cẩm nang liên quan */}
          {related.length > 0 && (
            <section aria-labelledby="related-guides-title" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="related-guides-title" className="section-title text-base sm:text-lg">
                  Bài cẩm nang liên quan
                </h2>
                <Link href="/cam-nang" className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline">
                  Tất cả bài cẩm nang <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
              <ul className="grid gap-3 sm:grid-cols-3">
                {related.map((r) => (
                  <li key={r.id} className="flex">
                    <Link href={`/cam-nang/${r.id}`} className="group card card-link flex w-full flex-col gap-2 p-4">
                      <h3 className="text-sm leading-snug font-bold text-foreground group-hover:text-accent-text">{r.title}</h3>
                      <p className="line-clamp-2 text-xs leading-relaxed text-muted">{r.summary}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>

        {/* Cột phụ dính: Mục lục trong bài */}
        <aside className="hidden lg:sticky lg:top-20 lg:flex lg:flex-col lg:gap-4">
          <nav aria-label="Mục lục trong bài" className="card flex flex-col gap-2 p-4">
            <div className="text-xs font-bold tracking-wide text-muted uppercase">Trong bài này</div>
            <ul className="flex flex-col gap-1 text-xs">
              {article.steps.length > 0 && (
                <li>
                  <a
                    href="#cac-buoc"
                    className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-card-2 hover:text-foreground"
                  >
                    <span className="font-mono font-bold text-ok-text">✓</span>
                    <span>Các bước cần làm ({article.steps.length})</span>
                  </a>
                </li>
              )}
              {article.headings.map((h, idx) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-card-2 hover:text-foreground"
                  >
                    <span className="font-mono font-bold text-accent-text">{idx + 1}.</span>
                    <span className="leading-snug">{h.text}</span>
                  </a>
                </li>
              ))}
              {relatedTemplates.length > 0 && (
                <li>
                  <a
                    href="#mau-thu-ap-dung"
                    className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-card-2 hover:text-foreground"
                  >
                    <span className="font-mono font-bold text-accent-text">✉</span>
                    <span>Mẫu thư áp dụng ({relatedTemplates.length})</span>
                  </a>
                </li>
              )}
              {article.vocab.length > 0 && (
                <li>
                  <a
                    href="#tu-vung-hanh-chinh"
                    className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-card-2 hover:text-foreground"
                  >
                    <span className="font-mono font-bold text-link">Aa</span>
                    <span>Từ vựng hành chính ({article.vocab.length})</span>
                  </a>
                </li>
              )}
              {article.faq.length > 0 && (
                <li>
                  <a
                    href="#cau-hoi-thuong-gap"
                    className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-card-2 hover:text-foreground"
                  >
                    <span className="font-mono font-bold text-accent-text">?</span>
                    <span>Câu hỏi thường gặp ({article.faq.length})</span>
                  </a>
                </li>
              )}
              {(article.lawExcerpts.length > 0 || officialLinks.length > 0) && (
                <li>
                  <a
                    href="#dieu-luat-goc"
                    className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-card-2 hover:text-foreground"
                  >
                    <span className="font-mono font-bold text-ok-text">§</span>
                    <span>Điều luật gốc &amp; nguồn</span>
                  </a>
                </li>
              )}
            </ul>
          </nav>

          <Link href="/cam-nang" className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-muted hover:text-foreground">
            <ArrowLeft className="size-3.5" aria-hidden /> Tất cả bài cẩm nang
          </Link>
        </aside>
      </div>
    </>
  );
}

export default function CamNangArticlePage(props: PageProps) {
  return (
    <main className="page gap-6" data-sec="de">
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <CamNangContent {...props} />
      </Suspense>
    </main>
  );
}
