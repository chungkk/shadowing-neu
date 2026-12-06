import { Suspense } from "react";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { ChristmasVocabIcon as BookOpen } from "@/components/FestiveIcons";
import { requireUser } from "@/lib/auth";
import { listVocab } from "@/lib/db";
import VocabList from "@/components/VocabList";
import { VocabSkeleton } from "@/components/Skeleton";
import PageHeader from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";

// Sổ từ cá nhân (phải đăng nhập) → không cho index
export const metadata: Metadata = { title: "Sổ từ vựng", robots: { index: false, follow: false } };

function loadNotebook(userId: number) {
  return { items: listVocab(userId), now: Date.now() };
}

async function Vocab({ searchParams }: { searchParams: PageProps<"/vocab/notebook">["searchParams"] }) {
  const { review } = await searchParams;
  const autoReview = review === "due" ? "due" : review === "1" ? "today" : null;
  const user = await requireUser(autoReview ? `/vocab/notebook?review=${review}` : "/vocab/notebook");
  const { items, now } = loadNotebook(user.id);
  const masteredCount = items.filter((v) => v.mastery === "mastered").length;
  return (
    <>
      <PageHeader
        sec="de"
        icon={BookOpen}
        compact
        title="Sổ từ vựng"
        sub={<span title="Ôn đúng hẹn mỗi ngày để nhớ lâu">Ôn đúng hẹn mỗi ngày để nhớ lâu.</span>}
        meta={
          <span className="tabular-nums">
            {items.length.toLocaleString("vi-VN")} từ đã lưu · {masteredCount.toLocaleString("vi-VN")} từ thuộc lâu
          </span>
        }
      />
      {/* ?review=due (nút "Ôn N từ ngay" ở banner) · ?review=1 (ôn buổi hôm nay) */}
      <VocabList items={items} initialNow={now} autoReview={autoReview} />
    </>
  );
}

export default function NotebookPage({ searchParams }: PageProps<"/vocab/notebook">) {
  return (
    <main className="page" data-sec="de">
      <ButtonLink href="/vocab" variant="ghost" size="sm" className="-mb-2 self-start text-muted">
        <ChevronLeft className="size-4" /> Từ vựng
      </ButtonLink>
      <Suspense fallback={<VocabSkeleton />}>
        <Vocab searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
