import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import { GRAMMAR_ROADMAP, ROADMAP_ORDER } from "@/content/grammar/roadmap";
import type { GrammarLessonSummary } from "@/lib/grammar";

/** Lộ trình A1 → B2: các bài theo thứ tự nên học, đánh dấu bài tiếp theo. Không khoá bài nào — bấm bài nào cũng vào được. */
export default function GrammarRoadmap({
  lessons,
  doneSet,
  best,
  nextSlug,
}: {
  lessons: GrammarLessonSummary[]; // đã qua bộ lọc
  doneSet: ReadonlySet<string>;
  best: Record<string, { correct: number; total: number }>;
  nextSlug: string | null;
}) {
  const bySlug = new Map(lessons.map((l) => [l.slug, l]));

  return (
    <div className="flex flex-col gap-9">
      {GRAMMAR_ROADMAP.map((stage) => {
        const items = stage.slugs.flatMap((s) => bySlug.get(s) ?? []);
        if (!items.length) return null;
        const done = stage.slugs.filter((s) => doneSet.has(s)).length;
        return (
          <section key={stage.level} aria-labelledby={`lo-trinh-${stage.level}`} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 border-b border-line pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <LevelBadge level={stage.level} />
                  <h2 id={`lo-trinh-${stage.level}`} className="section-title">
                    {stage.title}
                  </h2>
                </div>
                <span className="text-xs font-semibold text-muted tabular-nums">
                  {done}/{stage.slugs.length} bài
                </span>
              </div>
              <p className="max-w-[68ch] text-xs leading-relaxed text-muted sm:text-sm">{stage.goal}</p>
              <div className="progress h-1.5">
                <div className="progress-bar" style={{ width: `${Math.round((done / stage.slugs.length) * 100)}%` }} />
              </div>
            </div>

            <ol className="flex flex-col">
              {items.map((lesson, i) => {
                const isDone = doneSet.has(lesson.slug);
                const isNext = lesson.slug === nextSlug;
                const run = best[lesson.slug];
                return (
                  <li key={lesson.slug} className="relative flex gap-3 pb-3 last:pb-0 sm:gap-4">
                    {i < items.length - 1 && <span className="absolute top-9 bottom-0 left-[17px] w-0.5 bg-line" aria-hidden />}
                    <span
                      className={`relative mt-2.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full border text-xs font-bold tabular-nums ${
                        isDone
                          ? "border-ok/45 bg-ok-soft text-ok-text"
                          : isNext
                            ? "border-accent bg-accent-soft text-accent-text"
                            : "border-line bg-card text-muted"
                      }`}
                    >
                      {isDone ? <Check className="size-4" aria-label="Đã học xong" /> : ROADMAP_ORDER.indexOf(lesson.slug) + 1}
                    </span>
                    <Link
                      href={`/ngu-phap/${lesson.slug}`}
                      className={`card card-link group flex min-w-0 flex-1 items-center gap-3 p-3.5 sm:px-4 ${isNext ? "border-accent/50" : ""}`}
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        {isNext && <span className="text-xs font-semibold text-accent-text">Nên học tiếp</span>}
                        <span className="text-sm leading-snug font-bold text-foreground group-hover:text-accent-text sm:text-[0.9375rem]">
                          {lesson.title}
                        </span>
                        <span className="text-xs text-muted tabular-nums">
                          {lesson.quizCount} câu bài tập{run ? ` · tốt nhất ${run.correct}/${run.total}` : ""}
                        </span>
                      </span>
                      <ArrowRight className="size-4 shrink-0 text-muted group-hover:text-accent-text" aria-hidden />
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}
