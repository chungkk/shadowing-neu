import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, ChevronRight, GraduationCap, Languages } from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import GrammarLessonView from "@/components/grammar/GrammarLessonView";
import {
  ALL_GRAMMAR_LESSONS,
  getAdjacentLessons,
  getGrammarCategory,
  getGrammarLesson,
  stripGrammarMarkup,
} from "@/lib/grammar";
import { grammarExercises, grammarMistakes } from "@/lib/grammar-exercises";
import { deckForLevel, levelCatalogPath, parseCefrLevel } from "@/lib/lesson-seo";
import { clip, pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

type PageProps = {
  params: Promise<{ slug: string }>;
};

const LESSON_TITLES = Object.fromEntries(ALL_GRAMMAR_LESSONS.map((l) => [l.slug, l.title]));

export function generateStaticParams() {
  return ALL_GRAMMAR_LESSONS.map((lesson) => ({ slug: lesson.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const lesson = getGrammarLesson(slug);
  if (!lesson) return { title: "Không tìm thấy bài ngữ pháp", robots: { index: false, follow: false } };

  return pageMeta({
    // Tên bài thường đã có thuật ngữ tiếng Đức trong ngoặc → không lặp lại germanTitle (title dài, lặp từ)
    title: `${lesson.title.includes("(") ? lesson.title : `${lesson.title} (${lesson.germanTitle})`} – Ngữ pháp tiếng Đức ${lesson.level}`,
    description: clip(stripGrammarMarkup(lesson.summary)),
    path: `/ngu-phap/${lesson.slug}`,
    type: "article",
  });
}

async function GrammarLessonContent({ params }: PageProps) {
  const { slug } = await params;
  const lesson = getGrammarLesson(slug);
  if (!lesson) notFound();

  const category = getGrammarCategory(lesson.categoryId);
  const { prev, next } = getAdjacentLessons(lesson.slug);
  const lv = parseCefrLevel(lesson.level);
  const deck = deckForLevel(lesson.level);
  const url = `${SITE_URL}/ngu-phap/${lesson.slug}`;
  const description = clip(stripGrammarMarkup(lesson.summary));

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LearningResource",
        name: lesson.title,
        alternateName: lesson.germanTitle,
        description,
        url,
        inLanguage: ["vi", "de"],
        educationalLevel: lesson.level,
        learningResourceType: "Grammar lesson",
        isAccessibleForFree: true,
        isPartOf: { "@id": WEBSITE_ID },
        provider: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Ngữ pháp tiếng Đức", item: `${SITE_URL}/ngu-phap` },
          { "@type": "ListItem", position: 3, name: lesson.title, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      {/* Đường dẫn phân cấp */}
      <nav
        aria-label="Đường dẫn"
        className="flex flex-wrap items-center gap-1.5 text-xs text-muted"
      >
        <Link href="/ngu-phap" className="font-medium hover:text-foreground hover:underline">
          Ngữ pháp
        </Link>
        {category && (
          <>
            <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
            <Link
              href={`/ngu-phap#chuong-${category.id}`}
              className="hover:text-foreground hover:underline"
            >
              Chương {category.order}: {category.title}
            </Link>
          </>
        )}
        <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
        <span className="font-mono font-semibold text-foreground">{lesson.code}</span>
      </nav>

      <PageHeader
        sec="de"
        compact
        icon={GraduationCap}
        title={lesson.title}
        sub={
          lesson.title.includes("(") ||
          lesson.title.toLowerCase().includes(lesson.germanTitle.toLowerCase()) ? (
            lesson.summary
          ) : (
            <>
              <span lang="de" className="font-semibold text-foreground/85">
                {lesson.germanTitle}
              </span>
              <span> — {lesson.summary}</span>
            </>
          )
        }
        meta={
          <>
            <span className="rounded-md border border-line bg-sidebar px-2 py-0.5 font-mono text-xs font-bold text-foreground">
              {lesson.code}
            </span>
            <LevelBadge level={lesson.level} />
          </>
        }
      />

      <GrammarLessonView
        lesson={lesson}
        exercises={grammarExercises(lesson.slug)}
        mistakes={grammarMistakes(lesson.slug)}
        titles={LESSON_TITLES}
        category={category}
        prev={prev}
        next={next}
      />

      {/* Liên kết nội bộ sang video luyện nghe & kho từ vựng cùng trình độ */}
      <section aria-label="Thực hành thêm cùng trình độ" className="card flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="section-title text-base">Thực hành thêm ở trình độ {lesson.level}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Link href={lv ? levelCatalogPath(lv) : "/tieng-duc"} className="surface card-link flex items-center gap-3 p-3.5">
            <span className="icon-bubble tint-accent size-9 shrink-0">
              <Languages className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">
                Luyện nghe nói qua video {lesson.level}
              </span>
              <span className="block text-xs text-muted">
                Áp dụng ngữ pháp vào hội thoại bản xứ với Shadowing &amp; Dictation
              </span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
          </Link>
          {deck && (
            <Link href={`/vocab/decks/${deck.slug}`} className="surface card-link flex items-center gap-3 p-3.5">
              <span className="icon-bubble tint-sec size-9 shrink-0">
                <BookOpen className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">
                  Từ vựng {deck.title}
                </span>
                <span className="block text-xs text-muted">
                  {deck.wordCount.toLocaleString("vi-VN")} từ kèm nghĩa tiếng Việt, der/die/das và ôn SRS
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          )}
        </div>
      </section>
    </>
  );
}

/* params đọc trong Suspense: khung trang + skeleton prerender được, nội dung bài stream vào sau */
export default function GrammarLessonPage(props: PageProps) {
  return (
    <main className="page gap-6" data-sec="de">
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <GrammarLessonContent {...props} />
      </Suspense>
    </main>
  );
}
