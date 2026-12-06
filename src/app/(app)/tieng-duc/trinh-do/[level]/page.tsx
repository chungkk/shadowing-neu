import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, CheckCircle2, ChevronLeft, GraduationCap, Languages } from "lucide-react";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { lessonGridItems } from "@/lib/lesson-items";
import { getDictationBlockersSnapshot } from "@/lib/progress";
import {
  LEVEL_CATALOG,
  activeLessonLevels,
  deckForLevel,
  levelCatalogPath,
  parseCefrLevel,
} from "@/lib/lesson-seo";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { lessonPath } from "@/lib/slug";
import LessonGrid from "@/components/LessonGrid";
import PageHeader from "@/components/PageHeader";
import { LessonGridSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";

export async function generateMetadata({ params }: PageProps<"/tieng-duc/trinh-do/[level]">): Promise<Metadata> {
  const lv = parseCefrLevel((await params).level);
  if (!lv) return { title: "Không tìm thấy trình độ", robots: { index: false, follow: false } };
  const info = LEVEL_CATALOG[lv];
  const hasLessons = activeLessonLevels().some((x) => x.info.level === lv);
  const meta = pageMeta({
    title: info.title,
    description: info.description,
    path: levelCatalogPath(lv),
  });
  // Chống nội dung mỏng: chỉ cho Google index những trình độ đã có bài học thật
  return hasLessons ? meta : { ...meta, robots: { index: false, follow: true } };
}

async function LevelCatalogView({ params }: PageProps<"/tieng-duc/trinh-do/[level]">) {
  await connection();
  const lv = parseCefrLevel((await params).level);
  if (!lv) notFound();

  const info = LEVEL_CATALOG[lv];
  const user = await getCurrentUser();
  const admin = user?.role === "admin";
  const lessons = lessonGridItems(user, (l) => l.level === lv);
  const { blockers: dictationBlockers, at: renderedAt } = getDictationBlockersSnapshot(user?.id ?? null);
  const active = activeLessonLevels();
  const deck = deckForLevel(lv);
  const first = lessons[0];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: info.heading,
        description: info.description,
        url: `${SITE_URL}${levelCatalogPath(lv)}`,
        inLanguage: ["vi", "de"],
        isPartOf: { "@id": `${SITE_URL}/#website` },
        publisher: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: lessons.length,
          itemListElement: lessons.slice(0, 20).map((l, i) => ({
            "@type": "ListItem",
            position: i + 1,
            url: `${SITE_URL}${lessonPath(l.slug)}`,
            name: l.title,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Tiếng Đức", item: `${SITE_URL}/tieng-duc` },
          { "@type": "ListItem", position: 3, name: `Trình độ ${lv}`, item: `${SITE_URL}${levelCatalogPath(lv)}` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      <div className="flex flex-col gap-4">
        <nav aria-label="Đường dẫn" className="flex items-center gap-1.5 text-sm text-muted">
          <Link href="/tieng-duc" className="inline-flex items-center gap-1 font-bold hover:text-foreground">
            <ChevronLeft className="size-4" /> Tiếng Đức
          </Link>
          <span aria-hidden>/</span>
          <span className="font-semibold text-foreground">Trình độ {lv}</span>
        </nav>

        <PageHeader
          sec="de"
          icon={Languages}
          mascot
          title={info.heading}
          sub={info.intro}
          meta={
            <span className="badge badge-accent tabular-nums">
              {lessons.length} bài video
            </span>
          }
          actions={
            first && (
              <ButtonLink href={lessonPath(first.slug)} variant="primary" className="max-sm:w-full">
                Bắt đầu bài {lv} đầu tiên <ArrowRight className="size-4" />
              </ButtonLink>
            )
          }
        >
          {active.length > 1 && (
            <nav aria-label="Chuyển trình độ" className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-semibold text-muted">Trình độ:</span>
              {active.map(({ info: other, count }) => (
                <Link
                  key={other.level}
                  href={levelCatalogPath(other.level)}
                  aria-current={other.level === lv ? "page" : undefined}
                  className="chip hit-44 text-xs"
                >
                  {other.level}
                  <span className="tabular-nums opacity-75">{count}</span>
                </Link>
              ))}
            </nav>
          )}
        </PageHeader>
      </div>

      {/* Liên kết nội bộ sang kho Từ vựng tương ứng trình độ */}
      {deck && (
        <Link
          href={`/vocab/decks/${deck.slug}`}
          className="card card-link flex items-center gap-3.5 p-4 sm:px-5"
          data-sec="de"
        >
          <span className="icon-bubble tint-sec size-10 shrink-0">
            <BookOpen className="size-5" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-semibold text-foreground sm:text-base">
              Từ vựng tiếng Đức {lv}: {deck.title}
            </span>
            <span className="text-xs text-muted sm:text-sm">
              {deck.wordCount.toLocaleString("vi-VN")} từ kèm nghĩa tiếng Việt, phát âm, giống der/die/das và ôn SRS.
            </span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-sec-text" />
        </Link>
      )}

      <LessonGrid
        lessons={lessons}
        admin={admin}
        flat
        userId={user?.id ?? null}
        dictationBlockers={dictationBlockers}
        renderedAt={renderedAt}
      />

      {/* Hướng dẫn trọng tâm trình độ & liên kết sang các bài ngữ pháp cốt lõi */}
      <section aria-labelledby="level-guide-title" className="card flex flex-col gap-5 p-5 sm:p-6" data-sec="de">
        <div className="flex flex-col gap-1.5">
          <h2 id="level-guide-title" className="section-title">
            Trọng tâm luyện nghe – nói trình độ {lv}
          </h2>
          <p className="text-sm leading-relaxed text-muted">{info.studyTips}</p>
        </div>

        <ul className="grid gap-2.5 text-sm text-foreground sm:grid-cols-3">
          {info.goals.map((goal) => (
            <li key={goal} className="surface flex items-start gap-2.5 p-3.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
              <span className="text-xs leading-relaxed sm:text-sm">{goal}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-2.5 border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground sm:text-base">
              <GraduationCap className="size-4 text-accent-text" aria-hidden /> Chủ điểm ngữ pháp nên học song song ở {lv}
            </h3>
            <Link href="/ngu-phap" className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline">
              Tất cả 58 bài ngữ pháp <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
          <ul className="grid gap-2.5 sm:grid-cols-3">
            {info.grammarLinks.map((g) => (
              <li key={g.href}>
                <Link href={g.href} className="surface card-link flex h-full items-center justify-between gap-2 p-3 text-sm font-semibold text-foreground hover:text-accent-text">
                  <span className="leading-snug">{g.title}</span>
                  <ArrowRight className="size-3.5 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

export default function Page(props: PageProps<"/tieng-duc/trinh-do/[level]">) {
  return (
    <main className="page gap-8 md:gap-10" data-sec="de">
      <Suspense fallback={<LessonGridSkeleton />}>
        <LevelCatalogView {...props} />
      </Suspense>
    </main>
  );
}
