"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Search, Square, Volume2, X } from "lucide-react";
import LessonMatchList from "@/components/LessonMatchList";
import { useLessonSearch } from "@/hooks/useLessonSearch";
import { speakGerman, stopSpeaking } from "@/lib/speak";

type SearchResult = {
  word: string;
  gender: string;
  plural: string;
  meaning: string;
  example: string;
  deckSlug: string;
  deckTitle: string;
  deckLevel: string;
};

const QUICK_SAMPLES = ["Termin", "Wohnung", "Bewerbung", "Vertrag", "Krankenhaus", "Entscheidung"];

const GENDER_STYLE: Record<"der" | "die" | "das", string> = {
  der: "text-link",
  die: "text-coral-text",
  das: "text-ok-text",
};

export default function VocabQuickSearch() {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ q: string; items: SearchResult[] } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const trimmed = query.trim();
  const active = trimmed.length >= 2;
  const matched = active && result?.q === trimmed;
  const items = matched ? result.items : [];
  const loading = active && !matched;
  const searched = matched;
  const { data: inLessons, error: lessonsError } = useLessonSearch(active ? trimmed : "", { delay: 250 });
  const lessonsDone = !!inLessons || !!lessonsError;

  useEffect(() => {
    if (!active) return;

    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/v1/vocab/search?q=${encodeURIComponent(trimmed)}`, { signal: ctrl.signal });
        if (!res.ok) return;
        const data = (await res.json()) as { items?: SearchResult[] };
        if (!ctrl.signal.aborted) {
          setResult({ q: trimmed, items: data.items ?? [] });
        }
      } catch {
        // Bỏ qua khi abort request cũ
      }
    }, 160);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [active, trimmed]);

  const toggleSpeak = (r: SearchResult) => {
    const art = r.gender === "der" || r.gender === "die" || r.gender === "das" ? `${r.gender} ` : "";
    const phrase = `${art}${r.word}`;
    if (playing === phrase) {
      stopSpeaking();
      setPlaying(null);
      return;
    }
    setPlaying(phrase);
    void speakGerman(phrase).finally(() => setPlaying((cur) => (cur === phrase ? null : cur)));
  };

  return (
    <section aria-labelledby="vocab-search-title" className="flex flex-col gap-3">
      <h2 id="vocab-search-title" className="sr-only">
        Tra nghĩa và giống der / die / das
      </h2>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tra từ tiếng Đức hoặc tiếng Việt"
          aria-label="Tra nhanh từ vựng tiếng Đức và tiếng Việt"
          className="input w-full pl-10 pr-10 text-sm"
        />
        {loading ? (
          <Loader2 className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" aria-hidden />
        ) : query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Xoá từ khoá tra cứu"
            className="hit-44 absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      {/* Kết quả tra cứu */}
      <div aria-live="polite">
        {searched && items.length === 0 && !loading && lessonsDone && !inLessons?.items.length && (
          <div className="surface flex flex-col gap-2 p-4 text-sm">
            <p className="font-semibold text-foreground">
              Không tìm thấy mục nào khớp “{query.trim()}”.
            </p>
            <p className="text-xs text-muted">
              Thử gõ dạng nguyên mẫu (bỏ đuôi chia) hoặc chọn một từ mẫu bên dưới:
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_SAMPLES.slice(0, 4).map((s) => (
                <button key={s} type="button" onClick={() => setQuery(s)} className="chip cursor-pointer px-2.5 py-1 text-xs">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {items.length > 0 && <h3 className="label mb-2">Trong bộ từ vựng</h3>}
        {items.length > 0 && (
          <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-background/60">
            {items.map((r, idx) => {
              const art = r.gender === "der" || r.gender === "die" || r.gender === "das" ? r.gender : null;
              const phrase = art ? `${art} ${r.word}` : r.word;
              const isPlaying = playing === phrase;
              return (
                <li key={`${r.deckSlug}-${r.word}-${idx}`} className="flex items-start gap-3 px-3.5 py-3 transition-colors hover:bg-card-2/60">
                  <button
                    type="button"
                    onClick={() => toggleSpeak(r)}
                    aria-label={isPlaying ? `Dừng phát âm ${phrase}` : `Nghe phát âm ${phrase}`}
                    title="Nghe phát âm tiếng Đức"
                    className={`mt-0.5 inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors ${
                      isPlaying
                        ? "border-accent bg-accent-soft text-accent-text"
                        : "border-line bg-card text-muted hover:border-line-strong hover:text-foreground"
                    }`}
                  >
                    {isPlaying ? <Square className="size-3.5 fill-current" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span lang="de" className="text-sm font-bold text-foreground sm:text-[0.9375rem]">
                        {art && <span className={`mr-1 ${GENDER_STYLE[art]}`}>{art}</span>}
                        {r.word}
                      </span>
                      {r.plural && r.plural !== r.word && (
                        <span lang="de" className="text-xs text-muted">
                          (Pl. die {r.plural})
                        </span>
                      )}
                      <span className="text-sm text-foreground/85">— {r.meaning}</span>
                    </div>
                    {r.example && (
                      <p lang="de" className="mt-0.5 text-xs leading-relaxed text-muted italic">
                        {r.example}
                      </p>
                    )}
                  </div>

                  <Link
                    href={`/vocab/decks/${r.deckSlug}`}
                    className="badge badge-muted shrink-0 gap-1 whitespace-nowrap hover:border-accent hover:text-accent-text"
                    title={`Mở bộ ${r.deckTitle}`}
                  >
                    <span>{r.deckLevel || "Bộ từ"}</span>
                    <ArrowRight className="size-3" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}

        {/* Các bài có từ này trong lời thoại (tính cả dạng chia: auftaucht, tauchen … auf) */}
        {!!inLessons?.items.length && (
          <div className="mt-4 flex flex-col gap-2">
            <h3 className="label">
              Trong video · {inLessons.word} · {inLessons.sentences} câu, {inLessons.lessons} bài
            </h3>
            <LessonMatchList key={inLessons.word} matches={inLessons} first={4} />
            <Link href={`/tra-cau?q=${encodeURIComponent(trimmed)}`} className="inline-flex min-h-9 items-center gap-1 self-start text-xs font-bold text-link hover:underline">
              Xem mọi câu, kể cả video & podcast ngoài bài học <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
