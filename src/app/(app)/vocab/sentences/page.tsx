import { Suspense } from "react";
import type { Metadata } from "next";
import { ChevronLeft, MessageSquareQuote } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { listSentenceWritings, listStarred } from "@/lib/db";
import SentencePractice from "@/components/SentencePractice";
import PageHeader from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";

// Trang cá nhân (phải đăng nhập) → không cho index
export const metadata: Metadata = { title: "Câu đã lưu · Luyện đặt câu", robots: { index: false, follow: false } };

async function Sentences({ searchParams }: { searchParams: PageProps<"/vocab/sentences">["searchParams"] }) {
  const { star } = await searchParams;
  const openId = Number(star) || undefined;
  const user = await requireUser(openId ? `/vocab/sentences?star=${openId}` : "/vocab/sentences");
  const stars = listStarred(user.id);
  const writings = listSentenceWritings(user.id);
  return (
    <>
      <PageHeader
        sec="de"
        icon={MessageSquareQuote}
        compact
        title="Câu đã lưu"
        sub="Tự đặt câu theo mẫu của các câu ⭐ trong bài học, AI chấm và sửa lỗi cho bạn."
        meta={
          <span className="tabular-nums">
            {stars.length.toLocaleString("vi-VN")} câu ⭐ · {writings.length.toLocaleString("vi-VN")} câu đã viết
          </span>
        }
      />
      <SentencePractice stars={stars} writings={writings} openId={openId} />
    </>
  );
}

export default function SentencesPage({ searchParams }: PageProps<"/vocab/sentences">) {
  return (
    <main className="page page-narrow" data-sec="de">
      <ButtonLink href="/vocab" variant="ghost" size="sm" className="-mb-2 self-start text-muted">
        <ChevronLeft className="size-4" /> Từ vựng
      </ButtonLink>
      <Suspense fallback={<div className="skeleton min-h-40 rounded-panel" />}>
        <Sentences searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
