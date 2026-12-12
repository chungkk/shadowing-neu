"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Info,
  Lightbulb,
  ListChecks,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { CaseLegend, GrammarText } from "@/components/grammar/GrammarText";
import {
  stripGrammarMarkup,
  type GrammarBlock,
  type GrammarCategory,
  type GrammarLesson,
} from "@/lib/grammar";
import type { GrammarExercise, GrammarMistake } from "@/content/grammar/types";
import GrammarExercises from "@/components/grammar/GrammarExercises";
import { useGrammarDone } from "@/lib/grammar-progress";
import { speakGerman, stopSpeaking } from "@/lib/speak";
import { Button } from "@/components/ui/Button";

function ExampleList({
  title,
  items,
  playingKey,
  onSpeak,
  keyPrefix,
}: {
  title?: string;
  items: Extract<GrammarBlock, { type: "examples" }>["items"];
  playingKey: string | null;
  onSpeak: (key: string, text: string, slow?: boolean) => void;
  keyPrefix: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      {title && <h3 className="text-xs font-bold tracking-wide text-muted uppercase">{title}</h3>}
      <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
        {items.map((item, idx) => {
          const normalKey = `${keyPrefix}-${idx}-n`;
          const slowKey = `${keyPrefix}-${idx}-s`;
          const isNormalPlaying = playingKey === normalKey;
          const isSlowPlaying = playingKey === slowKey;
          const cleanDe = stripGrammarMarkup(item.de);

          return (
            <div key={idx} className="flex items-start gap-3 p-3.5 sm:px-4">
              <div className="mt-0.5 flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => onSpeak(normalKey, cleanDe, false)}
                  aria-label={isNormalPlaying ? "Dừng phát âm" : `Nghe câu tiếng Đức: ${cleanDe}`}
                  title="Nghe phát âm tiếng Đức"
                  className={`inline-flex size-9 items-center justify-center rounded-lg border transition-colors ${
                    isNormalPlaying
                      ? "border-accent bg-accent-soft text-accent-text"
                      : "border-line bg-sidebar text-muted hover:border-line-strong hover:text-foreground"
                  }`}
                >
                  {isNormalPlaying ? (
                    <Square className="size-3.5 fill-current" aria-hidden />
                  ) : (
                    <Volume2 className="size-4" aria-hidden />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => onSpeak(slowKey, cleanDe, true)}
                  aria-label={isSlowPlaying ? "Dừng đọc chậm" : `Nghe chậm: ${cleanDe}`}
                  title="Nghe chậm 0,7×"
                  className={`inline-flex h-9 items-center justify-center rounded-lg border px-2 font-mono text-xs font-semibold transition-colors ${
                    isSlowPlaying
                      ? "border-accent bg-accent-soft text-accent-text"
                      : "border-line bg-sidebar text-muted hover:border-line-strong hover:text-foreground"
                  }`}
                >
                  0.7×
                </button>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p
                  lang="de"
                  className="text-sm leading-relaxed font-medium text-foreground sm:text-[0.9375rem]"
                >
                  <GrammarText text={item.de} />
                </p>
                <p className="text-xs leading-relaxed text-muted sm:text-sm">
                  <GrammarText text={item.vi} />
                </p>
                {item.note && (
                  <p className="mt-0.5 text-xs leading-relaxed text-accent-text/90">
                    → <GrammarText text={item.note} />
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GrammarBlockRenderer({
  block,
  blockKey,
  playingKey,
  onSpeak,
}: {
  block: GrammarBlock;
  blockKey: string;
  playingKey: string | null;
  onSpeak: (key: string, text: string, slow?: boolean) => void;
}) {
  switch (block.type) {
    case "text":
      return (
        <p className="text-sm leading-relaxed text-foreground/90 sm:text-[0.9375rem]">
          <GrammarText text={block.content} />
        </p>
      );

    case "rule":
      return (
        <div className="flex flex-col gap-2 rounded-xl border border-accent/35 bg-accent-soft/35 p-4">
          <div className="text-xs font-bold tracking-wide text-accent-text uppercase">
            {block.title}
          </div>
          <p className="text-sm leading-relaxed font-semibold text-foreground sm:text-[0.95rem]">
            <GrammarText text={block.formula} />
          </p>
          {block.note && (
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              <GrammarText text={block.note} />
            </p>
          )}
        </div>
      );

    case "table":
      return (
        <div className="flex flex-col gap-2">
          {block.caption && (
            <div className="text-xs font-bold tracking-wide text-muted uppercase">
              {block.caption}
            </div>
          )}
          <div className="overflow-x-auto rounded-xl border border-line bg-card">
            <table className="w-full min-w-[440px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-line bg-sidebar">
                  {block.headers.map((header, i) => (
                    <th
                      key={i}
                      scope="col"
                      className="px-3.5 py-2.5 text-xs font-bold text-foreground whitespace-nowrap"
                    >
                      <GrammarText text={header} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line/80">
                {block.rows.map((row, rIdx) => (
                  <tr key={rIdx} className="transition-colors hover:bg-surface/40">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-3.5 py-2.5 align-top leading-relaxed ${
                          cIdx === 0 ? "font-medium text-foreground" : "text-foreground/90"
                        }`}
                      >
                        <GrammarText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );

    case "examples":
      return (
        <ExampleList
          title={block.title}
          items={block.items}
          playingKey={playingKey}
          onSpeak={onSpeak}
          keyPrefix={blockKey}
        />
      );

    case "steps":
      return (
        <div className="flex flex-col gap-2.5">
          {block.title && (
            <h3 className="text-xs font-bold tracking-wide text-muted uppercase">{block.title}</h3>
          )}
          <ol className="flex flex-col gap-2.5">
            {block.items.map((item, idx) => {
              const exKey = `${blockKey}-step-${idx}`;
              const isExPlaying = playingKey === exKey;
              const cleanEx = item.example
                ? stripGrammarMarkup(item.example).replace(/\s*·\s*/g, ". ")
                : "";
              return (
                <li
                  key={idx}
                  className="flex items-start gap-3 rounded-xl border border-line bg-card p-3.5 sm:p-4"
                >
                  <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-accent/40 bg-accent-soft font-mono text-xs font-bold text-accent-text">
                    {idx + 1}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <div className="text-sm font-bold text-foreground">
                      <GrammarText text={item.step} />
                    </div>
                    <p className="text-xs leading-relaxed text-muted sm:text-sm">
                      <GrammarText text={item.detail} />
                    </p>
                    {item.example && (
                      <div className="mt-1 flex items-center gap-2 rounded-lg border border-line/80 bg-sidebar px-3 py-2 text-xs leading-relaxed text-foreground sm:text-sm">
                        <button
                          type="button"
                          onClick={(e) => onSpeak(exKey, cleanEx, e.shiftKey)}
                          aria-label={isExPlaying ? "Dừng phát âm" : `Nghe ví dụ: ${cleanEx}`}
                          title="Nghe phát âm tiếng Đức (Shift + bấm để nghe chậm)"
                          className={`inline-flex size-7 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            isExPlaying
                              ? "border-accent bg-accent-soft text-accent-text"
                              : "border-line bg-card text-muted hover:border-line-strong hover:text-foreground"
                          }`}
                        >
                          {isExPlaying ? (
                            <Square className="size-3 fill-current" aria-hidden />
                          ) : (
                            <Volume2 className="size-3.5" aria-hidden />
                          )}
                        </button>
                        <div lang="de" className="min-w-0 flex-1">
                          <GrammarText text={item.example} />
                        </div>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      );

    case "tip": {
      const styles =
        block.variant === "warning"
          ? {
              box: "border-gold/35 bg-gold-soft/55",
              title: "text-amber",
              Icon: AlertTriangle,
            }
          : block.variant === "note"
            ? {
                box: "border-link/30 bg-link-soft/30",
                title: "text-link",
                Icon: Info,
              }
            : {
                box: "border-ok/30 bg-ok-soft/30",
                title: "text-ok-text",
                Icon: Lightbulb,
              };
      const Icon = styles.Icon;
      return (
        <aside className={`flex items-start gap-3 rounded-xl border p-4 ${styles.box}`}>
          <Icon className={`mt-0.5 size-4 shrink-0 ${styles.title}`} aria-hidden />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className={`text-xs font-bold tracking-wide uppercase ${styles.title}`}>
              {block.title}
            </div>
            <p className="text-xs leading-relaxed text-foreground/90 sm:text-sm">
              <GrammarText text={block.content} />
            </p>
          </div>
        </aside>
      );
    }

    case "compare":
      return (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-card p-4">
            <h3 className="border-b border-line pb-2 text-sm font-bold text-accent-text">
              <GrammarText text={block.leftTitle} />
            </h3>
            <ul className="flex flex-col gap-1.5 text-xs leading-relaxed text-foreground/90 sm:text-sm">
              {block.leftItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                  <span>
                    <GrammarText text={item} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-2 rounded-xl border border-line bg-card p-4">
            <h3 className="border-b border-line pb-2 text-sm font-bold text-link">
              <GrammarText text={block.rightTitle} />
            </h3>
            <ul className="flex flex-col gap-1.5 text-xs leading-relaxed text-foreground/90 sm:text-sm">
              {block.rightItems.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="mt-2 size-1.5 shrink-0 rounded-full bg-link" aria-hidden />
                  <span>
                    <GrammarText text={item} />
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      );

    case "list":
      return (
        <div className="flex flex-col gap-2">
          {block.title && (
            <h3 className="text-xs font-bold tracking-wide text-muted uppercase">{block.title}</h3>
          )}
          <ul className="flex flex-col gap-2 rounded-xl border border-line bg-card p-4 text-xs leading-relaxed text-foreground/90 sm:text-sm">
            {block.items.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
                <span>
                  <GrammarText text={item} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      );
  }
}

export default function GrammarLessonView({
  lesson,
  exercises,
  mistakes,
  titles,
  category,
  prev,
  next,
}: {
  lesson: GrammarLesson;
  exercises: GrammarExercise[];
  mistakes: GrammarMistake[];
  titles: Record<string, string>; // slug → tên bài, để gợi ý bài tiếp theo trong lộ trình
  category: GrammarCategory | undefined;
  prev: GrammarLesson | null;
  next: GrammarLesson | null;
}) {
  const { isDone, toggleDone } = useGrammarDone();
  const done = isDone(lesson.slug);

  const [playingKey, setPlayingKey] = useState<string | null>(null);

  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  const handleSpeak = (key: string, text: string, slow = false) => {
    if (playingKey === key) {
      stopSpeaking();
      setPlayingKey(null);
      return;
    }
    setPlayingKey(key);
    void speakGerman(text, {
      slow,
      onEnd: () => {
        setPlayingKey((cur) => (cur === key ? null : cur));
      },
    });
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
      {/* ── Cột nội dung chính ── */}
      <article className="flex min-w-0 flex-col gap-8">
        {/* Chú giải màu cách + Mục lục rút gọn cho di động */}
        <div className="flex flex-col gap-3">
          <CaseLegend />
          <nav
            aria-label="Mục lục bài học"
            className="flex flex-wrap gap-1.5 lg:hidden"
          >
            {lesson.sections.map((sec, idx) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-sidebar px-3 py-1.5 text-xs font-medium text-muted hover:border-line-strong hover:text-foreground"
              >
                <span className="font-mono text-xs font-bold text-accent-text">{idx + 1}</span>
                <span>{sec.heading}</span>
              </a>
            ))}
            {mistakes.length > 0 && (
              <a
                href="#loi-hay-mac"
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-sidebar px-3 py-1.5 text-xs font-medium text-muted hover:border-line-strong hover:text-foreground"
              >
                Lỗi hay mắc
              </a>
            )}
            {exercises.length > 0 && (
              <a
                href="#bai-tap-nhanh"
                className="inline-flex items-center gap-1.5 rounded-full border border-link/30 bg-link-soft px-3 py-1.5 text-xs font-semibold text-link"
              >
                Bài tập ({exercises.length})
              </a>
            )}
          </nav>
        </div>

        {/* Các phần kiến thức */}
        {lesson.sections.map((section, sIdx) => (
          <section
            key={section.id}
            id={section.id}
            className="scroll-mt-24 flex flex-col gap-4"
          >
            <h2 className="flex items-center gap-2.5 border-b border-line pb-2.5 text-lg font-bold text-foreground sm:text-xl">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-lg border border-line bg-sidebar font-mono text-xs font-bold text-accent-text">
                {sIdx + 1}
              </span>
              <span>{section.heading}</span>
            </h2>

            <div className="flex flex-col gap-4">
              {section.blocks.map((block, bIdx) => (
                <GrammarBlockRenderer
                  key={bIdx}
                  block={block}
                  blockKey={`${section.id}-${bIdx}`}
                  playingKey={playingKey}
                  onSpeak={handleSpeak}
                />
              ))}
            </div>
          </section>
        ))}

        {/* Tóm tắt nhanh */}
        {lesson.keyPoints.length > 0 && (
          <section
            id="tom-tat-nhanh"
            className="scroll-mt-24 flex flex-col gap-3 rounded-xl border border-ok/30 bg-ok-soft/20 p-5"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-ok-text">
              <ListChecks className="size-5" aria-hidden />
              Tóm tắt nhanh cần nhớ
            </h2>
            <ul className="flex flex-col gap-2 text-sm leading-relaxed text-foreground/95">
              {lesson.keyPoints.map((point, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <Check className="mt-1 size-4 shrink-0 text-ok-text" aria-hidden />
                  <span>
                    <GrammarText text={point} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mistakes.length > 0 && (
          <section id="loi-hay-mac" className="scroll-mt-24 flex flex-col gap-4">
            <h2 className="border-b border-line pb-2.5 text-lg font-bold text-foreground sm:text-xl">Lỗi người Việt hay mắc</h2>
            <ul className="flex flex-col gap-3">
              {mistakes.map((item) => (
                <li key={item.wrong} className="card flex flex-col gap-2 p-4">
                  <p className="flex items-start gap-2.5 text-sm leading-relaxed text-muted sm:text-[0.9375rem]">
                    <X className="mt-1 size-4 shrink-0 text-red-400" aria-hidden />
                    <span>
                      <span className="sr-only">Sai: </span>
                      <span lang="de" className="line-through decoration-red-400/70">
                        {item.wrong}
                      </span>
                    </span>
                  </p>
                  <p className="flex items-start gap-2.5 text-sm leading-relaxed font-semibold text-foreground sm:text-[0.9375rem]">
                    <Check className="mt-1 size-4 shrink-0 text-ok-text" aria-hidden />
                    <span>
                      <span className="sr-only">Đúng: </span>
                      <span lang="de">{item.right}</span>
                    </span>
                  </p>
                  <p className="pl-6.5 text-xs leading-relaxed text-muted sm:text-sm">
                    <GrammarText text={item.why} />
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <GrammarExercises key={lesson.slug} slug={lesson.slug} exercises={exercises} titles={titles} />

        {/* Thanh đánh dấu hoàn thành & Chuyển bài trước/sau */}
        <footer className="flex flex-col gap-4 border-t border-line pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-muted">
              {category ? `Chương ${category.order}: ${category.title}` : "Ngữ pháp tiếng Đức"} ·{" "}
              <span className="font-mono font-semibold text-foreground">{lesson.code}</span>
            </div>
            <Button
              type="button"
              onClick={() => toggleDone(lesson.slug)}
              title={done ? "Nhấn để bỏ đánh dấu đã học xong" : "Đánh dấu đã học xong bài này"}
              variant={done ? "soft" : "primary"}
              className={done ? "border-ok/40 text-ok-text" : undefined}
            >
              <CheckCircle2 className="size-4" aria-hidden />
              {done ? "Đã học xong" : "Đánh dấu đã học xong"}
            </Button>
          </div>

          <nav aria-label="Bài trước và bài tiếp theo" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {prev ? (
              <Link
                href={`/ngu-phap/${prev.slug}`}
                className="card card-link flex items-center gap-3 p-4"
              >
                <ArrowLeft className="size-4 shrink-0 text-muted" aria-hidden />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-muted">Bài trước · {prev.code}</div>
                  <div className="truncate text-sm font-bold text-foreground">{prev.title}</div>
                </div>
              </Link>
            ) : (
              <div />
            )}

            {next ? (
              <Link
                href={`/ngu-phap/${next.slug}`}
                className="card card-link flex items-center justify-between gap-3 p-4 text-right sm:justify-end"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-muted">Bài tiếp theo · {next.code}</div>
                  <div className="truncate text-sm font-bold text-foreground">{next.title}</div>
                </div>
                <ArrowRight className="size-4 shrink-0 text-accent-text" aria-hidden />
              </Link>
            ) : (
              <Link
                href="/ngu-phap"
                className="card card-link flex items-center justify-end gap-3 p-4 text-right"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-muted">Hoàn tất lộ trình</div>
                  <div className="truncate text-sm font-bold text-accent-text">
                    Quay lại mục lục 9 chương
                  </div>
                </div>
                <ArrowRight className="size-4 shrink-0 text-accent-text" aria-hidden />
              </Link>
            )}
          </nav>
        </footer>
      </article>

      {/* ── Cột phụ dính (Desktop TOC + trạng thái) ── */}
      <aside className="hidden lg:sticky lg:top-24 lg:flex lg:flex-col lg:gap-4">
        <Button
          type="button"
          onClick={() => toggleDone(lesson.slug)}
          title={done ? "Nhấn để bỏ đánh dấu đã học xong" : "Đánh dấu đã học xong bài này"}
          variant={done ? "soft" : "primary"}
          className={`w-full justify-center text-xs ${done ? "border-ok/40 text-ok-text" : ""}`}
        >
          <CheckCircle2 className="size-4" aria-hidden />
          {done ? "Đã học xong" : "Đánh dấu đã học xong"}
        </Button>

        <nav aria-label="Mục lục trong bài" className="card flex flex-col gap-2 p-4">
          <div className="text-xs font-bold tracking-wide text-muted uppercase">Trong bài này</div>
          <ul className="flex flex-col gap-1 text-xs">
            {lesson.sections.map((sec, idx) => (
              <li key={sec.id}>
                <a
                  href={`#${sec.id}`}
                  className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-surface hover:text-foreground"
                >
                  <span className="font-mono text-xs font-bold text-accent-text">{idx + 1}.</span>
                  <span className="leading-snug">{sec.heading}</span>
                </a>
              </li>
            ))}
            {lesson.keyPoints.length > 0 && (
              <li>
                <a
                  href="#tom-tat-nhanh"
                  className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-surface hover:text-foreground"
                >
                  <span className="font-mono text-xs font-bold text-ok-text">✓</span>
                  <span>Tóm tắt nhanh</span>
                </a>
              </li>
            )}
            {mistakes.length > 0 && (
              <li>
                <a
                  href="#loi-hay-mac"
                  className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-surface hover:text-foreground"
                >
                  <span className="font-mono text-xs font-bold text-red-400">✕</span>
                  <span>Lỗi hay mắc</span>
                </a>
              </li>
            )}
            {exercises.length > 0 && (
              <li>
                <a
                  href="#bai-tap-nhanh"
                  className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-muted transition-colors hover:bg-surface hover:text-foreground"
                >
                  <span className="font-mono text-xs font-bold text-link">?</span>
                  <span>Bài tập ({exercises.length} câu)</span>
                </a>
              </li>
            )}
          </ul>
        </nav>

        <Link
          href="/ngu-phap"
          className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-muted hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden /> Tất cả 9 chương ngữ pháp
        </Link>
      </aside>
    </div>
  );
}
