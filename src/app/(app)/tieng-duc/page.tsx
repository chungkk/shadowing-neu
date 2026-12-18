import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { lessonGridItems } from "@/lib/lesson-items";
import { getDictationBlockersSnapshot } from "@/lib/progress";
import { fillLessonChannels } from "@/lib/channels";
import { JsonLd, breadcrumbLd, faqLd } from "@/lib/laixe/seo";
import LessonGrid from "@/components/LessonGrid";
import ContinueLearning from "@/components/ContinueLearning";
import InfoList from "@/components/InfoList";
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

const DEUTSCH_FAQ = [
  {
    q: "Shadowing và Dictation là gì?",
    a: "Dictation là chép chính tả từng câu, buộc bạn nghe rõ giới từ và đuôi chia từ. Shadowing là nói nhại ngay theo người bản xứ để quen nhịp điệu và trọng âm.",
  },
  {
    q: "Mới bắt đầu A1 có học qua video được không?",
    a: "Được. Chọn bài nhãn A1, bật bản dịch ở lượt nghe đầu và giảm tốc độ xuống 0,75× khi cần.",
  },
  {
    q: "Mỗi ngày nên luyện bao lâu?",
    a: "15–20 phút mỗi ngày, khoảng 15–20 câu ngắn. Luyện ngắn mà đều hiệu quả hơn học dồn cuối tuần.",
  },
  {
    q: "Gặp từ mới trong phụ đề thì làm sao?",
    a: "Chạm vào từ để xem nghĩa và giống der/die/das, rồi lưu vào Sổ từ. Sổ từ tự nhắc bạn ôn lại đúng lịch.",
  },
];

/** Phần giải thích có liên kết (không đưa vào FAQ JSON-LD vì là JSX) */
const METHOD: { q: string; a: ReactNode }[] = [
  {
    q: "Luyện một video như thế nào?",
    a: (
      <>
        Nghe từng câu 1–2 lượt và tra từ chưa biết. Gõ lại câu vừa nghe để biết mình nghe sót chỗ nào. Cuối cùng nói nhại theo, ghi âm và
        nghe lại các âm khó như <i>r, ch, ü, ö</i>.
      </>
    ),
  },
  {
    q: "Nên học kèm ngữ pháp và từ vựng nào?",
    a: (
      <>
        A1–A2: <Link href="/ngu-phap/danh-tu-va-giong-der-die-das" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          der/die/das
        </Link>, <Link href="/ngu-phap/thi-qua-khu-perfekt" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          thì Perfekt
        </Link>
        , bộ từ <Link href="/vocab/decks/goethe-a1" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          Goethe A1
        </Link>{" "}
        và <Link href="/vocab/decks/goethe-a2" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          A2
        </Link>
        . B1–B2: <Link href="/ngu-phap/menh-de-phu-nebensaetze-va-dass-ob" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          mệnh đề phụ
        </Link>, <Link href="/ngu-phap/the-bi-dong-passiv" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          thể bị động
        </Link>
        , bộ từ <Link href="/vocab/decks/aspekte-neu-b2" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          Aspekte neu B2
        </Link>
        . Cần khoá học được nhà nước hỗ trợ học phí thì xem <Link href="/cam-nang/deutschkurs-foerderung" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          Integrationskurs
        </Link>
        .
      </>
    ),
  },
];

async function DeutschContent() {
  await connection();
  const user = await getCurrentUser();
  const admin = user?.role === "admin";
  fillLessonChannels();
  const allLessons = lessonGridItems(user);
  const { blockers: dictationBlockers, at: renderedAt } = getDictationBlockersSnapshot(user?.id ?? null);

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
      <LessonGrid
        lessons={allLessons}
        admin={admin}
        userId={user?.id ?? null}
        dictationBlockers={dictationBlockers}
        renderedAt={renderedAt}
        hideDictationNotice
      />
    </>
  );
}

export default function DeutschPage() {
  return (
    <main className="page gap-8 md:gap-10" data-sec="de">
      <JsonLd data={[faqLd(DEUTSCH_FAQ), breadcrumbLd([["Tiếng Đức", "/tieng-duc"]])]} />

      <PageHeader
        mascot
        sec="de"
        title="Học tiếng Đức qua video & podcast"
        sub="Nghe từng câu, nói theo và chép chính tả, từ A1 đến C2."
      />

      <Suspense fallback={<LessonGridSkeleton />}>
        <DeutschContent />
      </Suspense>

      <InfoList id="de-faq" items={[...METHOD, ...DEUTSCH_FAQ]} />
    </main>
  );
}
