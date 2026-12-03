"use client";

import { useState } from "react";
import { BookOpen, Square, Volume2 } from "lucide-react";
import type { CamNangVocabItem } from "@/lib/cam-nang-types";
import { speakGerman, stopSpeaking } from "@/lib/speak";

const GENDER_TEXT: Record<"der" | "die" | "das", string> = {
  der: "text-link",
  die: "text-coral-text",
  das: "text-ok-text",
};

export default function GuideVocabBox({ vocab }: { vocab: CamNangVocabItem[] }) {
  const [playing, setPlaying] = useState<string | null>(null);

  if (!vocab.length) return null;

  const toggleSpeak = (item: CamNangVocabItem) => {
    const phrase = item.article ? `${item.article} ${item.term}` : item.term;
    if (playing === phrase) {
      stopSpeaking();
      setPlaying(null);
      return;
    }
    setPlaying(phrase);
    void speakGerman(phrase).finally(() => {
      setPlaying((cur) => (cur === phrase ? null : cur));
    });
  };

  return (
    <section id="tu-vung-hanh-chinh" aria-labelledby="vocab-box-title" className="card flex scroll-mt-20 flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="vocab-box-title" className="section-title flex items-center gap-2 text-lg">
          <BookOpen className="size-5 text-accent-text" aria-hidden />
          Từ vựng hành chính Đức – Việt cần biết
        </h2>
        <span className="badge badge-muted tabular-nums">{vocab.length} thuật ngữ</span>
      </div>

      <p className="text-xs leading-relaxed text-muted sm:text-sm">
        Bấm biểu tượng loa để nghe phát âm tiếng Đức chuẩn trước khi đi làm thủ tục hoặc gọi điện cho cơ quan chức năng.
      </p>

      <ul className="grid gap-2.5 sm:grid-cols-2">
        {vocab.map((item) => {
          const phrase = item.article ? `${item.article} ${item.term}` : item.term;
          const active = playing === phrase;
          return (
            <li key={item.term} className="surface flex items-start gap-3 p-3.5">
              <button
                type="button"
                onClick={() => toggleSpeak(item)}
                aria-label={active ? `Dừng phát âm ${phrase}` : `Nghe phát âm ${phrase}`}
                title="Nghe phát âm tiếng Đức"
                className={`mt-0.5 inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                  active
                    ? "border-accent bg-accent-soft text-accent-text"
                    : "border-line bg-card text-muted hover:border-line-strong hover:text-foreground"
                }`}
              >
                {active ? <Square className="size-3.5 fill-current" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
              </button>
              <div className="min-w-0 flex-1">
                <p lang="de" className="text-sm font-bold text-foreground break-words">
                  {item.article && <span className={`mr-1 ${GENDER_TEXT[item.article]}`}>{item.article}</span>}
                  {item.term}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted sm:text-[13px]">{item.meaning}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
