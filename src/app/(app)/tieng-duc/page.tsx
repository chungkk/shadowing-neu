import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { SHOW_CAM_NANG } from "@/lib/site";
import type { Metadata } from "next";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { lockInfo } from "@/lib/access";
import { lessonGridItems, libraryAndStore } from "@/lib/lesson-items";
import { FREE_PICKS, LIBRARY_PREVIEW } from "@/lib/lesson-lock";
import { fillLessonChannels } from "@/lib/channels";
import { JsonLd, breadcrumbLd, faqLd } from "@/lib/laixe/seo";
import LessonGrid, { SectionHeader } from "@/components/LessonGrid";
import LibraryPicker from "@/components/LibraryPicker";
import MyLibrary from "@/components/MyLibrary";
import { ownPending } from "@/lib/own-lesson";
import BlogTeaser from "@/components/blog/BlogTeaser";
import ContinueLearning from "@/components/ContinueLearning";
import InfoList from "@/components/InfoList";
import PageHeader from "@/components/PageHeader";
import { pageMeta } from "@/lib/page-meta";
import { LessonGridSkeleton } from "@/components/Skeleton";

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
        .
        {SHOW_CAM_NANG && (
          <>
            {" "}
            Cần khoá học được nhà nước hỗ trợ học phí thì xem{" "}
            <Link href="/cam-nang/deutschkurs-foerderung" className="font-semibold text-accent-text underline-offset-4 hover:underline">
              Integrationskurs
            </Link>
            .
          </>
        )}
      </>
    ),
  },
];

async function DeutschContent() {
  await connection();
  const user = await getCurrentUser();
  fillLessonChannels();
  if (!user)
    return (
      <section className="flex flex-col gap-4" aria-labelledby="sec-store">
        <SectionHeader id="sec-store" title="Kho bài" sub={`Vài bài mở sẵn để học thử. Đăng ký miễn phí thì được chọn ${FREE_PICKS} bài vào thư viện của bạn.`} />
        <LessonGrid lessons={lessonGridItems(null)} userId={null} />
      </section>
    );

  const { picksLeft } = lockInfo(user);
  const { mine, store } = libraryAndStore(user);
  // Tài khoản mới, thư viện còn trống: vào thẳng màn chọn bài miễn phí
  if (picksLeft > 0 && !mine.length) return <LibraryPicker lessons={store.filter((l) => l.locked)} left={picksLeft} />;

  return (
    <>
      {/* Thư viện nhỏ thì thẻ bài đã hiện sẵn bài đang dở và % → không cần thêm hàng "Học tiếp" */}
      {mine.length > LIBRARY_PREVIEW && <ContinueLearning userId={user.id} />}
      <MyLibrary lessons={mine} picksLeft={picksLeft} making={ownPending(user.id).filter((p) => p.state !== "error").length} />
    </>
  );
}

/** Phần giải thích cách học: chỉ cho khách, người đã có thư viện thì trang chỉ còn bài của họ */
async function GuestFaq() {
  return (await getCurrentUser()) ? null : <InfoList id="de-faq" items={[...METHOD, ...DEUTSCH_FAQ]} />;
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

      <BlogTeaser />

      <Suspense fallback={null}>
        <GuestFaq />
      </Suspense>
    </main>
  );
}
