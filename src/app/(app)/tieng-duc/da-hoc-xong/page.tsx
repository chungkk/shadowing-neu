import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { finishedGridItems } from "@/lib/lesson-items";
import { VideoCard } from "@/components/LessonGrid";
import Mascot from "@/components/Mascot";
import PageHeader from "@/components/PageHeader";
import { LessonGridSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Bài đã học xong",
  robots: { index: false, follow: false },
};

async function FinishedLessons() {
  const user = await requireUser("/tieng-duc/da-hoc-xong");
  const lessons = finishedGridItems(user);
  if (!lessons.length)
    return (
      <div className="card empty">
        <Mascot className="size-20 opacity-90" />
        <p className="text-base font-semibold text-foreground">Chưa có bài nào học xong</p>
        <p className="text-sm text-muted">Học hết mọi câu của một bài, bài đó sẽ nằm ở đây để bạn mở lại nhanh.</p>
        <ButtonLink href="/tieng-duc" variant="primary" className="mt-2">
          Chọn bài để học
        </ButtonLink>
      </div>
    );
  return (
    <section className="flex flex-col gap-3.5" aria-label="Bài đã học xong">
      <p className="text-sm text-muted tabular-nums">{lessons.length} bài · học gần đây nhất trước</p>
      <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {lessons.map((l) => (
          <VideoCard key={l.id} l={l} />
        ))}
      </div>
    </section>
  );
}

export default function FinishedPage() {
  return (
    <main className="page gap-6 md:gap-8" data-sec="de">
      <div className="flex flex-col gap-4 max-sm:gap-3">
        <nav aria-label="Đường dẫn" className="text-sm text-muted">
          <Link href="/tieng-duc" className="inline-flex items-center gap-1 font-bold hover:text-foreground">
            <ChevronLeft className="size-4" /> Tiếng Đức
          </Link>
        </nav>
        <PageHeader sec="de" compact title="Bài đã học xong" sub="Mở lại nhanh những bài bạn đã hoàn thành để nghe lại hoặc học thêm lượt nữa." />
      </div>
      <Suspense fallback={<LessonGridSkeleton />}>
        <FinishedLessons />
      </Suspense>
    </main>
  );
}
