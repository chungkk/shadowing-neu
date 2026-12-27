"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Square, Volume2, X } from "lucide-react";
import { CaseLegend, GrammarText } from "@/components/grammar/GrammarText";
import { stripGrammarMarkup } from "@/lib/grammar-markup";
import type { GrammarBlock, GrammarExercise, GrammarLesson, GrammarMistake } from "@/content/grammar/types";
import GrammarExercises from "@/components/grammar/GrammarExercises";
import { useGrammarDone } from "@/lib/grammar-progress";
import { speakGerman, stopSpeaking } from "@/lib/speak";
import { Button } from "@/components/ui/Button";

type Speech = { playingKey: string | null; onSpeak: (key: string, text: string, slow?: boolean) => void };

// Biến --prose-*: trang bài blog đặt cỡ chữ riêng (styles/pages/blog.css); mặc định = text-base, leading-relaxed
const BODY = "text-[length:var(--prose-size,1rem)] leading-[var(--prose-leading,1.625)] text-foreground";

function BlockTitle({ text }: { text?: string }) {
  return text ? (
    <h3 className="text-[length:var(--prose-h3,1rem)] leading-snug font-bold text-foreground">
      <GrammarText text={text} />
    </h3>
  ) : null;
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className={`flex flex-col gap-2.5 ${BODY}`}>
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-3">
          <span className="mt-[0.65em] size-1.5 shrink-0 rounded-full bg-accent" aria-hidden />
          <span className="min-w-0">
            <GrammarText text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Câu tiếng Đức kèm nút nghe và nút nghe chậm */
function Spoken({ id, de, children, playingKey, onSpeak }: Speech & { id: string; de: string; children?: ReactNode }) {
  const clean = stripGrammarMarkup(de).replace(/\s*·\s*/g, ". ");
  const playing = playingKey === id;
  const slow = playingKey === `${id}-slow`;
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        onClick={() => onSpeak(id, clean)}
        aria-label={playing ? "Dừng phát âm" : `Nghe: ${clean}`}
        className={`hit-44 inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors ${
          playing ? "bg-accent-dark text-on-accent" : "bg-accent-soft text-accent-text hover:bg-accent-dark hover:text-on-accent"
        }`}
      >
        {playing ? <Square className="size-3 fill-current" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-1">
        <p lang="de" className={`${BODY} font-medium`}>
          <GrammarText text={de} />
        </p>
        {children}
      </div>
      <button
        type="button"
        onClick={() => onSpeak(`${id}-slow`, clean, true)}
        aria-label={slow ? "Dừng đọc chậm" : `Nghe chậm: ${clean}`}
        className={`hit-44 min-h-9 shrink-0 cursor-pointer rounded-full px-2 text-[13px] font-semibold transition-colors ${slow ? "text-accent-text" : "text-muted hover:text-foreground"}`}
      >
        Chậm
      </button>
    </div>
  );
}

/** Một khối nội dung (đoạn chữ, bảng, ví dụ có nút nghe…) — bài Ngữ pháp và bài Góc tiếng Đức dùng chung */
export function GrammarBlockRenderer({ block, blockKey, ...speech }: Speech & { block: GrammarBlock; blockKey: string }) {
  switch (block.type) {
    case "text":
      return (
        <p className={BODY}>
          <GrammarText text={block.content} />
        </p>
      );

    case "rule":
      return (
        <div className="flex flex-col gap-1.5 rounded-2xl bg-accent-soft px-5 py-4">
          <h3 className="text-sm font-semibold text-accent-text">{block.title}</h3>
          <p className="text-lg leading-relaxed font-bold text-foreground">
            <GrammarText text={block.formula} />
          </p>
          {block.note && (
            <p className="text-sm leading-relaxed text-muted">
              <GrammarText text={block.note} />
            </p>
          )}
        </div>
      );

    case "table":
      return (
        <figure className="flex flex-col gap-2.5">
          {block.caption && (
            <figcaption>
              <BlockTitle text={block.caption} />
            </figcaption>
          )}
          <div className="overflow-x-auto rounded-2xl border border-line bg-card" tabIndex={0} role="group" aria-label={block.caption ? stripGrammarMarkup(block.caption) : "Bảng ngữ pháp"}>
            <table className={`w-full border-collapse text-left text-[0.9375rem] ${block.headers.length > 2 && block.rows.some((r) => r.some((c) => c.length > 24)) ? "min-w-[440px]" : ""}`}>
              <thead className="bg-[var(--prose-thead,transparent)]">
                <tr>
                  {block.headers.map((header, i) => (
                    <th key={i} scope="col" className="px-4 pt-3.5 pb-2 text-[13px] font-semibold whitespace-nowrap text-muted">
                      <GrammarText text={header} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {block.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, c) => (
                      <td key={c} className={`px-4 py-3 align-top leading-relaxed text-foreground ${c === 0 ? "font-semibold" : ""}`}>
                        <GrammarText text={cell} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </figure>
      );

    case "examples":
      return (
        <div className="flex flex-col gap-4">
          <BlockTitle text={block.title} />
          <ul className="flex flex-col gap-5">
            {block.items.map((item, i) => (
              <li key={i}>
                <Spoken id={`${blockKey}-${i}`} de={item.de} {...speech}>
                  <p className="text-[0.9375rem] leading-relaxed text-muted">
                    <GrammarText text={item.vi} />
                  </p>
                  {item.note && (
                    <p className="text-sm leading-relaxed text-accent-text">
                      <GrammarText text={item.note} />
                    </p>
                  )}
                </Spoken>
              </li>
            ))}
          </ul>
        </div>
      );

    case "steps":
      return (
        <div className="flex flex-col gap-4">
          <BlockTitle text={block.title} />
          <ol className="flex flex-col gap-6">
            {block.items.map((item, i) => (
              <li key={i} className="flex items-start gap-4">
                <span className="w-5 shrink-0 font-display text-lg leading-relaxed font-extrabold text-accent-text tabular-nums">{i + 1}</span>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <p className={`${BODY} font-bold`}>
                    <GrammarText text={item.step} />
                  </p>
                  <p className={BODY}>
                    <GrammarText text={item.detail} />
                  </p>
                  {item.example && <Spoken id={`${blockKey}-step-${i}`} de={item.example} {...speech} />}
                </div>
              </li>
            ))}
          </ol>
        </div>
      );

    case "tip":
      return (
        <aside className={`flex flex-col gap-1 rounded-2xl px-5 py-4 ${block.variant === "warning" ? "bg-gold-soft" : "bg-card-2"}`}>
          <h3 className={`text-base font-bold ${block.variant === "warning" ? "text-amber" : "text-foreground"}`}>{block.title}</h3>
          <p className="text-[0.9375rem] leading-relaxed text-foreground">
            <GrammarText text={block.content} />
          </p>
        </aside>
      );

    case "compare":
      return (
        <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          {[
            { title: block.leftTitle, items: block.leftItems },
            { title: block.rightTitle, items: block.rightItems },
          ].map((side, i) => (
            <div key={i} className="flex min-w-0 flex-col gap-3">
              <BlockTitle text={side.title} />
              <Bullets items={side.items} />
            </div>
          ))}
        </div>
      );

    case "list":
      return (
        <div className="flex flex-col gap-3">
          <BlockTitle text={block.title} />
          <Bullets items={block.items} />
        </div>
      );
  }
}

const H2 = "font-display text-xl leading-snug font-bold tracking-[-0.025em] text-foreground sm:text-2xl";

export default function GrammarLessonView({
  lesson,
  exercises,
  mistakes,
  titles,
  prev,
  next,
}: {
  lesson: GrammarLesson;
  exercises: GrammarExercise[];
  mistakes: GrammarMistake[];
  titles: Record<string, string>; // slug → tên bài, để gợi ý bài tiếp theo trong lộ trình
  prev: GrammarLesson | null;
  next: GrammarLesson | null;
}) {
  const { isDone, toggleDone } = useGrammarDone();
  const done = isDone(lesson.slug);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  useEffect(() => () => stopSpeaking(), []);

  const onSpeak = (key: string, text: string, slow = false) => {
    if (playingKey === key) {
      stopSpeaking();
      setPlayingKey(null);
      return;
    }
    setPlayingKey(key);
    void speakGerman(text, { slow, onEnd: () => setPlayingKey((cur) => (cur === key ? null : cur)) });
  };

  const usesCaseColors = /\{(?:nom|akk|dat|gen):/.test(JSON.stringify(lesson.sections));
  const toc = [
    ...lesson.sections.map((s) => ({ id: s.id, label: s.heading.replace(/^\d+\.\s*/, "") })),
    ...(lesson.keyPoints.length ? [{ id: "tom-tat-nhanh", label: "Cần nhớ" }] : []),
    ...(mistakes.length ? [{ id: "loi-hay-mac", label: "Lỗi hay mắc" }] : []),
    ...(exercises.length ? [{ id: "bai-tap-nhanh", label: `Bài tập, ${exercises.length} câu` }] : []),
  ];

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,46rem)_minmax(0,1fr)] lg:items-start">
      <article className="flex min-w-0 flex-col gap-12 sm:gap-14">
        {lesson.sections.map((section, i) => (
          <section key={section.id} id={section.id} className="flex scroll-mt-20 flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h2 className={H2}>{section.heading}</h2>
              {i === 0 && usesCaseColors && <CaseLegend />}
            </div>
            {section.blocks.map((block, b) => (
              <GrammarBlockRenderer key={b} block={block} blockKey={`${section.id}-${b}`} playingKey={playingKey} onSpeak={onSpeak} />
            ))}
          </section>
        ))}

        {lesson.keyPoints.length > 0 && (
          <section id="tom-tat-nhanh" className="flex scroll-mt-20 flex-col gap-4 rounded-[var(--radius-lg)] bg-accent-soft p-5 sm:p-7">
            <h2 className={H2}>Cần nhớ</h2>
            <ul className={`flex flex-col gap-3 ${BODY}`}>
              {lesson.keyPoints.map((point, i) => (
                <li key={i} className="flex items-start gap-3">
                  <Check className="mt-1 size-4.5 shrink-0 text-accent-text" strokeWidth={3} aria-hidden />
                  <span className="min-w-0">
                    <GrammarText text={point} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {mistakes.length > 0 && (
          <section id="loi-hay-mac" className="flex scroll-mt-20 flex-col gap-2">
            <h2 className={H2}>Lỗi người Việt hay mắc</h2>
            <ul className="divide-y divide-line">
              {mistakes.map((item) => (
                <li key={item.wrong} className="flex flex-col gap-1 py-4">
                  <p className="flex items-start gap-3 text-base leading-relaxed text-muted">
                    <X className="mt-1 size-4.5 shrink-0 text-red-400" strokeWidth={2.5} aria-label="Sai" />
                    <span lang="de">{item.wrong}</span>
                  </p>
                  <p className={`flex items-start gap-3 ${BODY} font-semibold`}>
                    <Check className="mt-1 size-4.5 shrink-0 text-ok-text" strokeWidth={3} aria-label="Đúng" />
                    <span lang="de">{item.right}</span>
                  </p>
                  <p className="pl-7.5 text-[0.9375rem] leading-relaxed text-muted">
                    <GrammarText text={item.why} />
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <GrammarExercises key={lesson.slug} slug={lesson.slug} exercises={exercises} titles={titles} />

        <footer className="flex flex-col gap-6">
          <Button
            onClick={() => toggleDone(lesson.slug)}
            aria-pressed={done}
            title={done ? "Bấm để bỏ đánh dấu" : undefined}
            variant={done ? "soft" : "default"}
            className="self-start"
          >
            <CheckCircle2 className="size-4" aria-hidden />
            {done ? "Đã học xong" : "Đánh dấu đã học xong"}
          </Button>
          <nav aria-label="Bài trước và bài tiếp theo" className="grid grid-cols-1 gap-5 border-t border-line pt-6 sm:grid-cols-2 sm:gap-10">
            {[
              { lesson: prev, label: "Bài trước", back: true },
              { lesson: next, label: "Bài tiếp theo", back: false },
            ].map((side) =>
              side.lesson ? (
                <Link
                  key={side.label}
                  href={`/ngu-phap/${side.lesson.slug}`}
                  className={`group flex min-w-0 flex-col gap-1 ${side.back ? "" : "sm:items-end sm:text-right"}`}
                >
                  <span className="inline-flex items-center gap-1.5 text-sm text-muted">
                    {side.back && <ArrowLeft className="size-4" aria-hidden />}
                    {side.label}
                    {!side.back && <ArrowRight className="size-4" aria-hidden />}
                  </span>
                  <span className="text-base leading-snug font-bold text-foreground group-hover:text-accent-text">{side.lesson.title}</span>
                </Link>
              ) : (
                <span key={side.label} className="max-sm:hidden" />
              ),
            )}
          </nav>
        </footer>
      </article>

      {/* Mục lục: chỉ chữ, dính bên phải trên máy tính */}
      <nav aria-label="Trong bài này" className="hidden lg:sticky lg:top-24 lg:block lg:justify-self-end">
        <ul className="flex w-60 flex-col gap-0.5 border-l border-line text-sm">
          {toc.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`} className="block py-1.5 pl-4 leading-snug text-muted transition-colors hover:text-foreground">
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
