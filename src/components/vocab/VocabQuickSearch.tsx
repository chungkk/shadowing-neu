"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Search, Square, Volume2, X } from "lucide-react";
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

export default function VocabQuickSearch({ totalWords }: { totalWords: number }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ q: string; items: SearchResult[] } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const trimmed = query.trim();
  const active = trimmed.length >= 2;
  const matched = active && result?.q === trimmed;
  const items = matched ? result.items : [];
  const loading = active && !matched;
  const searched = matched;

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
    <section aria-labelledby="vocab-search-title" className="card flex flex-col gap-3.5 p-4 sm:p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="vocab-search-title" className="text-sm font-bold text-foreground sm:text-base">
          Tra nhanh nghĩa &amp; giống <span lang="de" className="text-link">der</span> /{" "}
          <span lang="de" className="text-coral-text">die</span> /{" "}
          <span lang="de" className="text-ok-text">das</span>
        </h2>
        <span className="text-xs text-muted tabular-nums">
          Tìm trên {totalWords.toLocaleString("vi-VN")} mục từ · Tiếng Đức hoặc Tiếng Việt
        </span>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          enterKeyHint="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Nhập từ tiếng Đức hoặc nghĩa tiếng Việt (vd: Termin, lịch hẹn, Wohnung, hợp đồng…)"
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

      {/* Gợi ý tra nhanh 1 chạm khi chưa nhập */}
      {query.trim().length < 2 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-muted">Thử tra nhanh:</span>
          {QUICK_SAMPLES.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setQuery(s)}
              className="chip cursor-pointer px-2.5 py-1 text-xs"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Kết quả tra cứu */}
      <div aria-live="polite">
        {searched && items.length === 0 && !loading && (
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
      </div>
    </section>
  );
}
