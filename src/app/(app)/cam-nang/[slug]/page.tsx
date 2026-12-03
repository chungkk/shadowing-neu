import { Suspense } from "react";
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
  GraduationCap,
  Landmark,
  Languages,
  Scale,
} from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import GuideMarkdown from "@/components/cam-nang/GuideMarkdown";
import GuideVocabBox from "@/components/cam-nang/GuideVocabBox";
import {
  getCamNangArticle,
  getCamNangCategory,
  getRelatedCamNang,
  listCamNangSummaries,
  practiceLinksForArticle,
  type PracticeLink,
} from "@/lib/cam-nang";
import { clip, pageMeta } from "@/lib/page-meta";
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

  return pageMeta({
    title: `${article.title} – Cẩm nang tại Đức`,
    description: clip(article.summary || article.title),
    path: `/cam-nang/${article.id}`,
    type: "article",
  });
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
  const practiceLinks = practiceLinksForArticle(article.id, article.category);
  const officialLinks = article.sources.filter((s) => s.tier !== "law" && !s.url.includes("gesetze-im-internet.de"));
  const url = `${SITE_URL}/cam-nang/${article.id}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: clip(article.summary),
        url,
        inLanguage: ["vi", "de"],
        dateModified: article.updated,
        isAccessibleForFree: true,
        isPartOf: { "@id": WEBSITE_ID },
        author: { "@id": ORGANIZATION_ID },
        publisher: { "@id": ORGANIZATION_ID },
        ...(article.sources.length > 0 ? { citation: article.sources.map((s) => s.url) } : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: article.title, item: url },
        ],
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
            <Link href={`/cam-nang#nhom-${category.id}`} className="hover:text-foreground hover:underline">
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
              Cập nhật {article.updated}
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
          <GuideMarkdown content={article.body} />

          {/* Hộp từ vựng hành chính Đức–Việt có nút nghe phát âm */}
          <GuideVocabBox vocab={article.vocab} />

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
              <b>Lưu ý:</b> Bài viết tổng hợp quy định chung từ văn bản luật và cổng thông tin chính thức của CHLB Đức nhằm hỗ trợ cộng đồng người Việt, không thay thế tư vấn pháp lý cho từng trường hợp cụ thể (<i>Rechtsdienstleistungsgesetz</i>). Khi có vướng mắc hồ sơ cá nhân, hãy liên hệ trực tiếp cơ quan có thẩm quyền tại địa phương hoặc trung tâm tư vấn nhập cư (<i>Migrationsberatung – MBE / JMD</i>).
            </span>
          </p>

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
