import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { lockInfo } from "@/lib/access";
import { getCurrentUser } from "@/lib/auth";
import { fillLessonChannels } from "@/lib/channels";
import { libraryAndStore } from "@/lib/lesson-items";
import { LESSON_PRICE } from "@/lib/lesson-lock";
import LessonGrid, { SectionHeader } from "@/components/LessonGrid";
import LessonStore from "@/components/LessonStore";
import LibraryPicker from "@/components/LibraryPicker";
import OwnLessons from "@/components/OwnLessons";
import PageHeader from "@/components/PageHeader";
import { ExpIcon } from "@/components/PointsBadge";
import { LessonGridSkeleton } from "@/components/Skeleton";

export const metadata: Metadata = { title: "Kho bài", robots: { index: false, follow: false } };

const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Kho bài, vào từ nút "Thêm bài" của thư viện: chọn bài miễn phí (còn lượt) hoặc thêm bằng Exp, hoặc dán link YouTube */
async function Store() {
  const user = await getCurrentUser();
  if (!user) redirect("/tieng-duc"); // khách xem kho ngay ở trang Tiếng Đức
  fillLessonChannels();
  const lock = lockInfo(user);
  const { picksLeft, points } = lock;
  const { store } = libraryAndStore(user);
  const pickable = picksLeft > 0 ? store.filter((l) => l.locked) : [];
  if (pickable.some((l) => !l.ownSlug)) return <LibraryPicker lessons={pickable} left={picksLeft} />;

  const admin = user.role === "admin";
  return (
    <>
      <PageHeader
        compact
        title="Kho bài"
        sub={admin ? undefined : `Chọn bài bạn thích để thêm vào thư viện, ${LESSON_PRICE} Exp mỗi bài.`}
        actions={
          !admin && (
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <ExpIcon className="size-4" />
              <span>
                Bạn có <b className="text-foreground tabular-nums">{fmt(points)} Exp</b>
                {points >= LESSON_PRICE ? `, đủ thêm ${fmt(Math.floor(points / LESSON_PRICE))} bài` : `, cần thêm ${fmt(LESSON_PRICE - points)}`}
              </span>
            </p>
          )
        }
      />
      <OwnLessons user={user} />
      <section className="flex flex-col gap-4" aria-labelledby="sec-store">
        <SectionHeader id="sec-store" title="Bài có sẵn" count={store.length} />
        <LessonStore lock={lock}>
          <LessonGrid lessons={store} admin={admin} userId={user.id} />
        </LessonStore>
      </section>
    </>
  );
}

export default function StorePage() {
  return (
    <main className="page gap-8 md:gap-10" data-sec="de">
      <nav aria-label="Đường dẫn" className="-mb-4 text-sm text-muted md:-mb-6">
        <Link href="/tieng-duc" className="hit-44 inline-flex items-center gap-1 font-bold hover:text-foreground">
          <ChevronLeft className="size-4" /> Thư viện của bạn
        </Link>
      </nav>
      <Suspense fallback={<LessonGridSkeleton />}>
        <Store />
      </Suspense>
    </main>
  );
}
