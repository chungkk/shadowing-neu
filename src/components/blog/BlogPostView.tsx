"use client";

import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { SentenceList, useSentenceSearch } from "@/components/SentenceSearch";
import { GrammarText } from "@/components/grammar/GrammarText";
import { GrammarBlockRenderer } from "@/components/grammar/GrammarLessonView";
import type { GrammarMistake, GrammarQuizItem } from "@/content/grammar/types";
import type { BlogPost } from "@/lib/blog-meta";
import { speakGerman, stopSpeaking } from "@/lib/speak";

const H2 = "font-display text-xl leading-snug font-bold tracking-[-0.025em] text-foreground sm:text-2xl";

/** Câu người Đức nói thật, lấy từ kho Tra câu. Tải sau khi mở trang; không có kết quả thì ẩn cả mục */
function RealSentences({ q, intro }: BlogPost["realQuery"]) {
  const { data, loading } = useSentenceSearch(q, 0);
  if (!loading && !data?.items.length) return null;
  return (
    <section id="cau-that" className="flex scroll-mt-20 flex-col gap-4">
      <h2 className={H2}>Nghe trong video thật</h2>
      <p className="text-base leading-relaxed text-foreground">{intro}</p>
      {data ? <SentenceList key={q} q={q} data={data} limit={4} /> : <div className="skeleton h-64 rounded-[var(--radius)]" />}
    </section>
  );
}

function Mistakes({ items }: { items: GrammarMistake[] }) {
  return (
    <section id="loi-hay-mac" className="flex scroll-mt-20 flex-col gap-2">
      <h2 className={H2}>Lỗi người Việt hay mắc</h2>
      <ul className="divide-y divide-line">
        {items.map((m) => (
          <li key={m.wrong} className="flex flex-col gap-1 py-4 text-base leading-relaxed">
            <p className="flex items-start gap-3 text-muted">
              <X className="mt-1 size-4.5 shrink-0 text-red-400" strokeWidth={2.5} aria-label="Sai" />
              <span lang="de">{m.wrong}</span>
            </p>
            <p className="flex items-start gap-3 font-semibold text-foreground">
              <Check className="mt-1 size-4.5 shrink-0 text-ok-text" strokeWidth={3} aria-label="Đúng" />
              <span lang="de">{m.right}</span>
            </p>
            <p className="pl-7.5 text-[0.9375rem] text-muted">
              <GrammarText text={m.why} />
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function QuizItem({ item, n }: { item: GrammarQuizItem; n: number }) {
  const [picked, setPicked] = useState<number | null>(null);
  const done = picked !== null;
  return (
    <li className="flex flex-col gap-3">
      <p className="text-base leading-relaxed font-bold text-foreground">
        {n}. {item.question}
      </p>
      <div className="flex flex-col gap-2">
        {item.options.map((opt, i) => {
          const style = !done
            ? "cursor-pointer border-line bg-card text-foreground hover:border-accent"
            : i === item.answer
              ? "border-ok/50 bg-ok-soft font-semibold text-ok-text"
              : i === picked
                ? "border-red/50 bg-red-soft text-red-400"
                : "border-line bg-card text-muted";
          return (
            <button key={opt} type="button" disabled={done} onClick={() => setPicked(i)} className={`min-h-12 rounded-2xl border px-4 py-2.5 text-left text-base transition-colors ${style}`}>
              {opt}
            </button>
          );
        })}
      </div>
      <div aria-live="polite">
        {done && (
          <p className="text-[0.9375rem] leading-relaxed text-foreground">
            <b className={picked === item.answer ? "text-ok-text" : "text-amber"}>{picked === item.answer ? "Đúng rồi." : "Chưa đúng."}</b>{" "}
            <GrammarText text={item.explanation} />
          </p>
        )}
      </div>
    </li>
  );
}

/** Thân bài: trả lời ngắn → nội dung → câu thật → lỗi hay mắc → tự kiểm tra */
export default function BlogPostView({ post, toc = [] }: { post: BlogPost; toc?: { id: string; label: string }[] }) {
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

  return (
    <article className="flex max-w-[46rem] min-w-0 flex-col gap-12 sm:gap-14">
      <p className="rounded-[var(--radius-lg)] bg-accent-soft p-5 text-base leading-relaxed text-foreground sm:p-6 sm:text-lg sm:leading-relaxed">
        <GrammarText text={post.answer} />
      </p>

      {toc.length > 2 && (
        <nav aria-labelledby="muc-luc" className="flex flex-col gap-2">
          <h2 id="muc-luc" className="text-base font-bold text-foreground">
            Trong bài này
          </h2>
          <ul className="flex flex-col text-[0.9375rem]">
            {toc.map((t) => (
              <li key={t.id}>
                <a href={`#${t.id}`} className="inline-block py-1.5 leading-snug text-accent-text underline-offset-4 hover:underline">
                  {t.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      {post.sections.map((s) => (
        <section key={s.id} id={s.id} className="flex scroll-mt-20 flex-col gap-6">
          <h2 className={H2}>{s.heading}</h2>
          {s.blocks.map((block, b) => (
            <GrammarBlockRenderer key={b} block={block} blockKey={`${s.id}-${b}`} playingKey={playingKey} onSpeak={onSpeak} />
          ))}
        </section>
      ))}

      {post.realQuery.q && <RealSentences {...post.realQuery} />}
      {post.mistakes.length > 0 && <Mistakes items={post.mistakes} />}

      {post.quiz.length > 0 && (
        <section id="tu-kiem-tra" className="flex scroll-mt-20 flex-col gap-6">
          <h2 className={H2}>Tự kiểm tra</h2>
          <ol className="flex flex-col gap-8">
            {post.quiz.map((item, i) => (
              <QuizItem key={item.question} item={item} n={i + 1} />
            ))}
          </ol>
        </section>
      )}
    </article>
  );
}
