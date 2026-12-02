import { Suspense } from "react";
import type { Metadata } from "next";
import { Languages } from "lucide-react";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { lessonGridItems } from "@/lib/lesson-items";
import { fillLessonChannels } from "@/lib/channels";
import LessonGrid from "@/components/LessonGrid";
import ContinueLearning from "@/components/ContinueLearning";
import PageHeader from "@/components/PageHeader";
import { pageMeta } from "@/lib/page-meta";
import { LessonGridSkeleton } from "@/components/Skeleton";
import OwnLessons from "@/components/OwnLessons";

export const metadata: Metadata = pageMeta({
  title: "Học tiếng Đức qua video YouTube – Luyện nghe nói A1–C2",
  description:
    "Luyện nghe nói tiếng Đức theo phương pháp shadowing với video YouTube thật: phụ đề từng câu, dịch tiếng Việt, ghi âm, chép chính tả. Bài theo trình độ A1–C2.",
  path: "/tieng-duc",
});

async function DeutschContent() {
  await connection();
  const user = await getCurrentUser();
  const admin = user?.role === "admin";
  fillLessonChannels();
  const allLessons = lessonGridItems(user);

  return (
    <>
      {/* ── Continue Learning / Own Lessons ── */}
      {user && (
        <>
          <ContinueLearning userId={user.id} />
          <OwnLessons userId={user.id} />
        </>
      )}

      {/* ── Video Library ── */}
      <LessonGrid lessons={allLessons} admin={admin} />
    </>
  );
}

export default function DeutschPage() {
  return (
    <main className="page gap-8 md:gap-10" data-sec="de">
      <PageHeader
        sec="de"
        compact
        icon={Languages}
        mascot
        title="Học tiếng Đức qua video"
        sub="Luyện nghe nói từng câu với phụ đề Đức–Việt, ghi âm Shadowing và chép chính tả từ A1 đến C2."
      />

      <Suspense fallback={<LessonGridSkeleton />}>
        <DeutschContent />
      </Suspense>
    </main>
  );
}
