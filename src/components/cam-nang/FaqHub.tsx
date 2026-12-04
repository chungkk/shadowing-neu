"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Search } from "lucide-react";

export type FaqHubGroup = {
  id: string;
  title: string;
  items: { q: string; a: string; articleId: string; articleTitle: string }[];
};

/** Bỏ dấu tiếng Việt / umlaut để tìm "gia han" khớp "gia hạn" */
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d");

export default function FaqHub({ groups }: { groups: FaqHubGroup[] }) {
  const [query, setQuery] = useState("");
  const terms = fold(query).split(/\s+/).filter(Boolean);

  const filtered =
    terms.length === 0
      ? groups
      : groups
      .map((g) => ({
        ...g,
        items: g.items.filter((it) => {
          const hay = fold(`${it.q} ${it.a} ${it.articleTitle}`);
          return terms.every((t) => hay.includes(t));
        }),
      }))
          .filter((g) => g.items.length > 0);

  const total = filtered.reduce((n, g) => n + g.items.length, 0);

  return (
    <div className="flex flex-col gap-6">
      <label className="relative block">
        <span className="sr-only">Tìm câu hỏi</span>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Tìm câu hỏi: gia hạn thẻ, Kindergeld, báo ốm…"
          className="input w-full pl-10"
        />
      </label>
      <p className="-mt-3 text-xs text-muted" aria-live="polite">
        {total} câu hỏi{terms.length > 0 ? " khớp" : ""}
      </p>

      {filtered.map((g) => (
        <section key={g.id} aria-labelledby={`faq-${g.id}`} className="flex flex-col gap-3">
          <h2 id={`faq-${g.id}`} className="section-title text-lg">
            {g.title}
          </h2>
          <div className="card flex flex-col px-4 py-1 sm:px-5">
            {g.items.map((it) => (
              <details key={`${it.articleId}-${it.q}`} className="quiz-faq group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                  <span className="leading-snug">{it.q}</span>
                  <ChevronDown
                    className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none"
                    aria-hidden
                  />
                </summary>
                <div className="mt-2.5 flex flex-col gap-2 border-t border-line/70 pt-2.5">
                  <p className="text-sm leading-relaxed text-muted">{it.a}</p>
                  <Link
                    href={`/cam-nang/${it.articleId}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                  >
                    Đọc bài: {it.articleTitle} <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}

      {total === 0 && (
        <p className="card p-5 text-sm text-muted">
          Không tìm thấy câu hỏi phù hợp. Thử từ khoá khác hoặc{" "}
          <Link href="/cam-nang/tro-ly" className="font-semibold text-link hover:underline">
            hỏi Trợ lý AI
          </Link>
          .
        </p>
      )}
    </div>
  );
}
