import { SearchIntroSkeleton } from "@/components/Skeleton";
import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { listLessons } from "@/lib/db";
import { corpusTotals } from "@/lib/corpus-db";
import { searchReady, searchSentences } from "@/lib/lesson-search";
import { clientIp, contentAllowed } from "@/lib/rate-limit";
import SentenceSearch, { SearchTitle } from "@/components/SentenceSearch";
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

/** Mở link có sẵn ?q= → tìm luôn trên server, kết quả nằm sẵn trong trang. Tính chung hạn mức với API tìm câu; hết lượt, hoặc server vừa bật chưa dựng xong chỉ mục, thì để client gọi API */
async function Search({ searchParams }: { searchParams: PageProps<"/tra-cau">["searchParams"] }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : (raw ?? "")).trim().slice(0, 80);
  const ok = q.length >= 2 && searchReady() && contentAllowed("search", await getCurrentUser(), await clientIp());
  return (
    <SentenceSearch
      initial={ok ? { q, data: await searchSentences(q) } : undefined}
      totals={
        <Suspense fallback={null}>
          <Totals />
        </Suspense>
      }
    />
  );
}

export default function TraCauPage({ searchParams }: PageProps<"/tra-cau">) {
  return (
    // Cùng khung với màn Shadowing (ShadowPlayer): rộng hết cỡ, tên trang một hàng, ba cột
    <main className="share-wide mx-auto flex w-full max-w-[1800px] flex-col p-3 sm:p-4 md:p-6" data-sec="de">
      <Suspense
        fallback={
          <div className="skeleton-stage">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
              <SearchTitle />
              <div className="skeleton h-11 min-w-[min(100%,18rem)] flex-1 rounded-[var(--radius)]" />
            </div>
            <SearchIntroSkeleton />
          </div>
        }
      >
        <Search searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
