"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, ExternalLink, Search, Sparkles } from "lucide-react";
import type { FaqHubGroup, MergedFaqItem } from "@/lib/cam-nang-faq";

export type { FaqHubGroup, MergedFaqItem };

type FaqLang = "vi" | "en" | "de";

/** Bỏ dấu tiếng Việt / umlaut để tìm "gia han" khớp "gia hạn" */
const fold = (s: string) =>
  s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");

const UI = {
  vi: {
    all: "Tất cả",
    placeholder: "Tìm câu hỏi: gia hạn thẻ, mất hộ chiếu, Kindergeld, Deutschlandticket…",
    count: (n: number, filtered: boolean) => `${n} câu hỏi${filtered ? " khớp" : ""}`,
    readGuide: "Đọc bài:",
    askAi: "Hỏi AI thêm",
    sources: "Nguồn đối chiếu",
    checked: "Kiểm tra:",
    empty: "Không tìm thấy câu hỏi phù hợp. Thử từ khoá khác hoặc",
    askLink: "hỏi Trợ lý AI",
    tierLaw: "Luật",
    tierOfficial: "Chính thức",
    tierTrusted: "Uy tín",
  },
  en: {
    all: "All",
    placeholder: "Search questions: Anmeldung, residence permit, Kindergeld, tax…",
    count: (n: number, filtered: boolean) => `${n} questions${filtered ? " matched" : ""}`,
    readGuide: "Full guide:",
    askAi: "Ask AI",
    sources: "Sources",
    checked: "Checked:",
    empty: "No matching questions found. Try another keyword or",
    askLink: "ask the AI assistant",
    tierLaw: "Law",
    tierOfficial: "Official",
    tierTrusted: "Trusted",
  },
  de: {
    all: "Alle",
    placeholder: "Fragen suchen: Anmeldung, Aufenthaltstitel, Kindergeld, Steuer…",
    count: (n: number, filtered: boolean) => `${n} Fragen${filtered ? " gefunden" : ""}`,
    readGuide: "Anleitung:",
    askAi: "KI fragen",
    sources: "Quellen",
    checked: "Geprüft:",
    empty: "Keine passenden Fragen gefunden. Versuchen Sie andere Begriffe oder",
    askLink: "fragen Sie die KI",
    tierLaw: "Gesetz",
    tierOfficial: "Offiziell",
    tierTrusted: "Vertrauenswürdig",
  },
} as const;

function AnswerBody({ text }: { text: string }) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const bulletLines = lines.filter((l) => l.startsWith("- "));
  if (bulletLines.length >= 2 && bulletLines.length === lines.length) {
    return (
      <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-foreground/90">
        {bulletLines.map((l, i) => (
          <li key={i}>{l.slice(2)}</li>
        ))}
      </ul>
    );
  }
  return (
    <div className="flex flex-col gap-2 text-sm leading-relaxed text-foreground/90">
      {lines.map((l, i) => (
        <p key={i}>{l.startsWith("- ") ? l.slice(2) : l}</p>
      ))}
    </div>
  );
}

export default function FaqHub({ groups }: { groups: FaqHubGroup[] }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [lang, setLang] = useState<FaqLang>("vi");
  const ui = UI[lang];
  const terms = fold(query).split(/\s+/).filter(Boolean);

  const getQuestion = (it: MergedFaqItem) =>
    lang === "en" ? (it.qEn ?? it.q) : lang === "de" ? (it.qDe ?? it.q) : it.q;
  const getAnswer = (it: MergedFaqItem) =>
    lang === "en" ? (it.aEn ?? it.a) : lang === "de" ? (it.aDe ?? it.a) : it.a;
  const getGroupTitle = (g: FaqHubGroup) => (lang === "en" ? g.titleEn : lang === "de" ? g.titleDe : g.title);

  // Khi chuyển sang EN/DE chỉ hiển thị các câu có bản dịch EN/DE đầy đủ
  const langGroups = groups
    .map((g) => ({
      ...g,
      items: lang === "vi" ? g.items : g.items.filter((it) => (lang === "en" ? !!it.qEn : !!it.qDe)),
    }))
    .filter((g) => g.items.length > 0);

  const totalAll = langGroups.reduce((n, g) => n + g.items.length, 0);

  const filtered = langGroups
    .filter((g) => category === "all" || g.id === category)
    .map((g) => ({
      ...g,
      items:
        terms.length === 0
          ? g.items
          : g.items.filter((it) => {
              const hay = fold(
                `${it.q} ${it.a} ${it.qEn ?? ""} ${it.qDe ?? ""} ${it.articleTitle} ${it.laws.join(" ")} ${it.keywords.join(" ")}`,
              );
              return terms.every((t) => hay.includes(t));
            }),
    }))
    .filter((g) => g.items.length > 0);

  const total = filtered.reduce((n, g) => n + g.items.length, 0);

  const tierLabel = (tier?: string) =>
    tier === "law" ? ui.tierLaw : tier === "trusted" ? ui.tierTrusted : ui.tierOfficial;

  const tierClass = (tier?: string) =>
    tier === "law"
      ? "border-accent/30 bg-accent-soft text-accent-text"
      : tier === "trusted"
        ? "border-gold/30 bg-gold-soft text-gold-text"
        : "border-ok/30 bg-ok-soft text-ok-text";

  return (
    <div className="flex flex-col gap-5">
      {/* Thanh tìm kiếm + nút VI / EN / DE */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative block flex-1">
          <span className="sr-only">Tìm câu hỏi</span>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui.placeholder}
            className="input w-full pl-10"
          />
        </label>

        <div className="inline-flex shrink-0 self-start rounded-lg border border-line bg-sidebar p-0.5 sm:self-auto" role="group" aria-label="Ngôn ngữ câu hỏi">
          {(["vi", "en", "de"] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setLang(code)}
              aria-pressed={lang === code}
              className={`rounded-md px-2.5 py-1.5 text-xs font-bold uppercase transition-colors ${
                lang === code ? "bg-card text-accent-text shadow-xs" : "text-muted hover:text-foreground"
              }`}
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {/* Bộ lọc theo 5 lĩnh vực */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo lĩnh vực">
        <button
          type="button"
          onClick={() => setCategory("all")}
          aria-pressed={category === "all"}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
            category === "all"
              ? "border-accent bg-accent-soft text-accent-text"
              : "border-line bg-card text-muted hover:text-foreground"
          }`}
        >
          <span>{ui.all}</span>
          <span className="font-mono text-[11px] tabular-nums">{totalAll}</span>
        </button>
        {langGroups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setCategory(g.id)}
            aria-pressed={category === g.id}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              category === g.id
                ? "border-accent bg-accent-soft text-accent-text"
                : "border-line bg-card text-muted hover:text-foreground"
            }`}
          >
            <span>{getGroupTitle(g)}</span>
            <span className="font-mono text-[11px] tabular-nums">{g.items.length}</span>
          </button>
        ))}
      </div>

      <p className="-mt-1 text-xs text-muted" aria-live="polite">
        {ui.count(total, terms.length > 0 || category !== "all")}
      </p>

      {filtered.map((g) => (
        <section key={g.id} aria-labelledby={`faq-${g.id}`} className="flex flex-col gap-3">
          <h2 id={`faq-${g.id}`} className="section-title text-lg">
            {getGroupTitle(g)}
          </h2>
          <div className="card flex flex-col px-4 py-1 sm:px-5">
            {g.items.map((it) => {
              const qText = getQuestion(it);
              const aText = getAnswer(it);
              return (
                <details key={it.id} className="quiz-faq group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                    <span className="leading-snug">{qText}</span>
                    <ChevronDown
                      className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                      aria-hidden
                    />
                  </summary>
                  <div className="mt-2.5 flex flex-col gap-3 border-t border-line/70 pt-3">
                    <AnswerBody text={aText} />

                    {it.laws.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {it.laws.map((law) => (
                          <span
                            key={law}
                            lang="de"
                            className="rounded bg-sidebar px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground/85"
                          >
                            {law}
                          </span>
                        ))}
                        {it.checked && (
                          <span className="ml-auto font-mono text-[11px] text-muted">
                            {ui.checked} {it.checked}
                          </span>
                        )}
                      </div>
                    )}

                    {it.sources.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 rounded-lg bg-sidebar/70 p-2.5 text-xs">
                        <span className="font-semibold text-muted">{ui.sources}:</span>
                        {it.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-line bg-card px-2 py-0.5 text-[11px] font-medium text-foreground/90 hover:border-accent hover:text-link"
                          >
                            <span className={`rounded border px-1 text-[9px] font-bold uppercase ${tierClass(src.tier)}`}>
                              {tierLabel(src.tier)}
                            </span>
                            <span className="max-w-56 truncate">{src.title}</span>
                            <ExternalLink className="size-2.5 shrink-0 text-muted" aria-hidden />
                          </a>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-4 pt-0.5">
                      <Link
                        href={`/cam-nang/${it.articleId}`}
                        className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                      >
                        {ui.readGuide} {it.articleTitle} <ArrowRight className="size-3.5" aria-hidden />
                      </Link>
                      <Link
                        href={`/cam-nang/tro-ly?tab=hoi-dap&q=${encodeURIComponent(qText)}`}
                        rel="nofollow"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text hover:underline"
                      >
                        <Sparkles className="size-3.5" aria-hidden />
                        {ui.askAi}
                      </Link>
                    </div>
                  </div>
                </details>
              );
            })}
          </div>
        </section>
      ))}

      {total === 0 && (
        <p className="card p-5 text-sm text-muted">
          {ui.empty}{" "}
          <Link href="/cam-nang/tro-ly?tab=hoi-dap" rel="nofollow" className="font-semibold text-link hover:underline">
            {ui.askLink}
          </Link>
          .
        </p>
      )}
    </div>
  );
}
