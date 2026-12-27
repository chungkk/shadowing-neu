import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import BlogBacklinks from "@/components/blog/BlogBacklinks";
import { ListSkeleton } from "@/components/Skeleton";
import GrammarLessonView from "@/components/grammar/GrammarLessonView";
import {
  ALL_GRAMMAR_LESSONS,
  GRAMMAR_UPDATED,
  getAdjacentLessons,
  getGrammarLesson,
  getRelatedLessons,
  stripGrammarMarkup,
} from "@/lib/grammar";
import { GRAMMAR_SEO_TITLES } from "@/content/grammar/seo-titles";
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
    title: GRAMMAR_SEO_TITLES[lesson.slug] ?? lesson.title,
    description: clip(stripGrammarMarkup(lesson.summary)),
    path: `/ngu-phap/${lesson.slug}`,
    type: "article",
  });
}

async function GrammarLessonContent({ params }: PageProps) {
  const { slug } = await params;
  const lesson = getGrammarLesson(slug);
  if (!lesson) notFound();

  const { prev, next } = getAdjacentLessons(lesson.slug);
  const related = getRelatedLessons(lesson.slug);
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
        dateModified: GRAMMAR_UPDATED,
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

      <div className="flex flex-col gap-4">
        <Link
          href={`/ngu-phap#${lesson.level.toLowerCase()}`}
          className="inline-flex min-h-10 w-fit items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> Ngữ pháp tiếng Đức {lesson.level}
        </Link>
        <PageHeader
          sec="de"
          compact
          title={lesson.title}
          sub={
            <>
              {/* Tên bài chưa có thuật ngữ tiếng Đức trong ngoặc thì ghi thêm ở đây */}
              {!lesson.title.includes("(") && (
                <span lang="de" className="mb-1 block font-semibold text-foreground">
                  {lesson.germanTitle}
                </span>
              )}
              {lesson.summary}
            </>
          }
        />
      </div>

      <GrammarLessonView
        lesson={lesson}
        exercises={grammarExercises(lesson.slug)}
        mistakes={grammarMistakes(lesson.slug)}
        titles={LESSON_TITLES}
        prev={prev}
        next={next}
      />

      {related.length > 0 && (
        <section aria-labelledby="bai-lien-quan" className="flex max-w-3xl flex-col gap-3">
          <h2 id="bai-lien-quan" className="text-base font-bold text-foreground">
            Bài cùng chương
          </h2>
          <ul className="flex flex-col gap-1 text-[0.9375rem]">
            {related.map((l) => (
              <li key={l.slug}>
                <Link href={`/ngu-phap/${l.slug}`} className="inline-block py-1 leading-snug text-accent-text underline-offset-4 hover:underline">
                  {l.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Suspense fallback={null}>
        <BlogBacklinks path={`/ngu-phap/${lesson.slug}`} />
      </Suspense>

      {/* Liên kết nội bộ sang video luyện nghe & kho từ vựng cùng trình độ */}
      <p className="max-w-3xl text-sm leading-relaxed text-muted">
        Luyện thêm ở trình độ {lesson.level}:{" "}
        <Link href={lv ? levelCatalogPath(lv) : "/tieng-duc"} className="font-semibold text-accent-text underline-offset-4 hover:underline">
          nghe nói qua video
        </Link>
        {deck && (
          <>
            {" "}
            hoặc{" "}
            <Link href={`/vocab/decks/${deck.slug}`} className="font-semibold text-accent-text underline-offset-4 hover:underline">
              bộ {deck.title}
            </Link>{" "}
            ({deck.wordCount.toLocaleString("vi-VN")} từ)
          </>
        )}
        .
      </p>
    </>
  );
}

/* params đọc trong Suspense: khung trang + skeleton prerender được, nội dung bài stream vào sau */
export default function GrammarLessonPage(props: PageProps) {
  return (
    <main className="page gap-8" data-sec="de">
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <GrammarLessonContent {...props} />
      </Suspense>
    </main>
  );
}
