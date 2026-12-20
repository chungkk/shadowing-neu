import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { listLessons } from "@/lib/db";
import { corpusTotals } from "@/lib/corpus-db";
import PageHeader from "@/components/PageHeader";
import SentenceSearch from "@/components/SentenceSearch";
import { pageMeta } from "@/lib/page-meta";

export const metadata: Metadata = pageMeta({
  title: "Tra câu tiếng Đức – Từ vựng trong câu thật, nghe ngay",
  description:
    "Gõ một từ hoặc cụm từ tiếng Đức để xem nó được người bản xứ dùng trong câu thật từ video và podcast. Bấm câu để nghe đúng đoạn đó. Tìm cả dạng chia và động từ tách.",
  path: "/tra-cau",
});

/** Quy mô kho: bài học + video / tập trong kho câu */
async function Totals() {
  await connection();
  const lessons = listLessons();
  const corpus = corpusTotals();
  const sentences = lessons.reduce((n, l) => n + (l.sentenceCount ?? 0), 0) + corpus.sentences;
  return (
    <span className="tabular-nums">
      {sentences.toLocaleString("vi-VN")} câu từ {(lessons.length + corpus.sources).toLocaleString("vi-VN")} bài học, video & podcast
    </span>
  );
}

export default function TraCauPage() {
  return (
    <main className="page page-narrow" data-sec="de">
      <PageHeader
        sec="de"
        title="Tra câu"
        sub="Xem một từ tiếng Đức được nói trong câu thật, bấm câu để nghe đúng đoạn đó."
        meta={
          <Suspense fallback={null}>
            <Totals />
          </Suspense>
        }
      />
      <Suspense fallback={<div className="skeleton h-11 rounded-[var(--radius)]" />}>
        <SentenceSearch />
      </Suspense>
    </main>
  );
}
