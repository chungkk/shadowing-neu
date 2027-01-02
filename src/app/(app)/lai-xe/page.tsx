import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import { SHOW_CAM_NANG } from "@/lib/site";
import type { Metadata } from "next";
import { withFileOgImage } from "@/lib/company/productSeo";
import { ChevronDown } from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasChartIcon as BarChart,
  ChristmasSettingsIcon as SettingsIcon,
  ChristmasFileStackIcon as FileStack,
  ChristmasFlagIcon as Flag,
  ChristmasStarIcon as Star,
  ChristmasWrongIcon as RotateCcw,
} from "@/components/FestiveIcons";
import { getCurrentUser } from "@/lib/auth";
import { quizBookmarks, quizStats } from "@/lib/db";
import { BOGEN_COUNT, CLASS_ORDER, DEFAULT_CLASS, WEB_BOGEN_LIMIT, classInfo, classQuestionIds, prefs, totalQuestions } from "@/lib/laixe";
import { JsonLd, breadcrumbLd, faqLd, fmtNum, quizPageMeta } from "@/lib/laixe/seo";
import { summarize } from "@/lib/quiz/types";
import { ActionCard, BigCard, QuizProgress, ResumeCard } from "@/components/quiz/QuizParts";
import { resumeQuiz } from "@/lib/reminders";
import InfoList from "@/components/InfoList";
import PageHeader from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { QuizHomeSkeleton } from "@/components/Skeleton";

const TOTAL = totalQuestions();
const B = classInfo(DEFAULT_CLASS).exam;

// Ảnh OG: opengraph-image.tsx cùng thư mục (bỏ ảnh mặc định của helper để ảnh file được dùng)
export const metadata: Metadata = withFileOgImage(quizPageMeta({
  path: "/lai-xe",
  title: `Thi lý thuyết lái xe Đức bằng tiếng Việt – ${fmtNum(Math.floor(TOTAL / 100) * 100)}+ câu hỏi`,
  description: `Ôn thi lý thuyết bằng lái xe Đức (Führerschein) bằng tiếng Việt: ${fmtNum(TOTAL)} câu hỏi chính thức cho ${CLASS_ORDER.length} hạng B, A, C, D…, giải thích, đề mẫu, thi thử.`,
}));

const FAQ = [
  {
    q: "Bài thi lý thuyết lái xe hạng B có bao nhiêu câu?",
    a: `${B.questions} câu trắc nghiệm, làm trong ${B.minutes} phút: ${B.grundstoff} câu phần cơ bản (Grundstoff) chung cho mọi hạng và ${B.questions - B.grundstoff} câu phần riêng của hạng B (Zusatzstoff). Mỗi câu có thể có nhiều đáp án đúng.`,
  },
  {
    q: "Sai bao nhiêu thì trượt?",
    a: `Mỗi câu mang 2–5 điểm lỗi. Hạng B được sai tối đa ${B.maxErrorPoints} điểm lỗi; sai từ 2 câu 5 điểm là trượt dù tổng điểm lỗi chưa vượt mức. Chọn thiếu hoặc thừa một đáp án cũng tính là sai cả câu.`,
  },
  {
    q: "Có bản dịch tiếng Việt không?",
    a: "Có. Mọi câu hỏi và phương án đều có bản dịch, phần lớn có giải thích. Bản dịch bật / tắt được, màn thi thử mặc định ẩn để giống thi thật.",
  },
  {
    q: "Có đề mẫu chính thức để luyện không?",
    a: `Có ${BOGEN_COUNT} đề mẫu hạng B (Musterbögen), mỗi đề ${B.questions} câu. Trên web làm thử được ${WEB_BOGEN_LIMIT} đề, trọn bộ có trên app iPhone HalloVN.`,
  },
];

/** Phần giải thích có liên kết (không đưa vào FAQ JSON-LD vì là JSX) */
const GUIDE: { q: string; a: ReactNode }[] = [
  {
    q: "Câu hỏi có video (Videofragen) thi thế nào?",
    a: "Bạn được xem video tối đa 5 lần trước khi mở câu hỏi. Khi đã chuyển sang phần chọn đáp án thì không xem lại được.",
  },
  {
    q: "Có bằng lái Việt Nam thì có phải thi lại không?",
    a: (
      <>
        Có, cả lý thuyết lẫn thực hành, nhưng được miễn số buổi học bắt buộc ở Fahrschule. Kỳ thi chính thức không có tiếng Việt.
        {SHOW_CAM_NANG && (
          <>
            {" "}
            Xem{" "}
            <Link href="/cam-nang/fuehrerschein-umschreiben" className="font-semibold text-accent-text underline-offset-4 hover:underline">
              cách đổi bằng lái Việt Nam sang Đức
            </Link>
            .
          </>
        )}
      </>
    ),
  },
  {
    q: "Nên ôn theo thứ tự nào?",
    a: "Đọc lướt từng chủ đề có bật tiếng Việt, rồi chuyển sang Luyện. Làm lại hết Câu sai, ưu tiên câu 4–5 điểm. Cuối cùng thi thử và ẩn bản dịch.",
  },
];

async function Home() {
  const { cls } = await prefs();
  const user = await getCurrentUser();
  const stats = user ? quizStats(user.id, "fuehrerschein") : {};
  const info = classInfo(cls);
  const ids = classQuestionIds(cls);
  const all = summarize(ids, stats);
  const inClass = new Set(ids);
  const resume = user ? resumeQuiz(user.id, "laixe", cls) : null;
  // Câu đánh dấu: chỉ đếm câu thuộc hạng đang học — khớp trang Học, Thống kê, Câu đánh dấu
  const marked = user ? quizBookmarks(user.id, "fuehrerschein").filter((id) => inClass.has(id)).length : 0;

  return (
    <>
      <PageHeader
        mascot
        sec="laixe"
        title="Lý thuyết lái xe Đức"
        sub={`${info.vi} · ${info.exam.questions} câu · ${info.exam.minutes} phút · tối đa ${info.exam.maxErrorPoints} điểm lỗi`}
        meta={
          <Link href="/lai-xe/hang" className="badge badge-gold gap-1 font-mono tabular-nums hover:brightness-95" title="Đổi hạng bằng">
            Hạng {cls}
            <ChevronDown className="size-3" aria-hidden />
          </Link>
        }
        actions={
          <>
            {user && (
              <ButtonLink href="/lai-xe/thong-ke" variant="ghost" size="sm">
                <BarChart className="size-4" aria-hidden /> Thống kê
              </ButtonLink>
            )}
            <ButtonLink href="/lai-xe/cai-dat" variant="ghost" size="sm">
              <SettingsIcon className="size-4" aria-hidden /> Cài đặt
            </ButtonLink>
          </>
        }
      >
        {user && <QuizProgress {...all} />}
      </PageHeader>

      {!user && (
        <p className="alert alert-info">
          <span>
            <Link href="/login?next=/lai-xe" className="font-semibold underline underline-offset-2">
              Đăng nhập
            </Link>{" "}
            để thi thử, lưu tiến độ và câu sai.
          </span>
        </p>
      )}

      {resume && <ResumeCard href={resume.href} title={resume.title} detail={resume.detail} percent={resume.percent} />}

      {/* 2 lối vào chính */}
      <div className="grid gap-4 sm:grid-cols-2">
        <BigCard
          href="/lai-xe/hoc"
          icon={BookOpen}
          title="Học theo chủ đề"
          text={`${fmtNum(ids.length)} câu, có tiếng Việt và giải thích.`}
        />
        <BigCard
          href="/lai-xe/thi-thu"
          icon={Flag}
          title="Thi thử"
          text={`${info.exam.questions} câu trong ${info.exam.minutes} phút, chấm như thi thật.`}
          primary
        />
      </div>

      {/* Lối tắt gọn: Câu sai · Đánh dấu · Đề mẫu (hạng B) */}
      <div className={`grid gap-3 ${cls === "B" ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        <ActionCard
          href="/lai-xe/cau-sai"
          icon={RotateCcw}
          title="Ôn câu sai"
          locked={!user}
          disabled={!!user && !all.wrong}
          text={!user ? undefined : all.wrong ? `${all.wrong} câu cần làm lại` : "Chưa có câu sai nào"}
        />
        <ActionCard
          href="/lai-xe/danh-dau"
          icon={Star}
          title="Câu đánh dấu"
          locked={!user}
          disabled={!!user && !marked}
          text={!user ? undefined : marked ? `${marked} câu đã lưu` : "Bấm ngôi sao ở câu hỏi để lưu"}
        />
        {cls === "B" && (
          <ActionCard
            href="/lai-xe/de-mau"
            icon={FileStack}
            title="Đề mẫu chính thức"
            text={`${BOGEN_COUNT} đề, thử ${WEB_BOGEN_LIMIT} đề trên web`}
          />
        )}
      </div>

      <InfoList id="lx-faq" items={[...FAQ, ...GUIDE]} />
    </>
  );
}

export default function Page() {
  return (
    <main className="page" data-sec="laixe">
      <JsonLd data={[faqLd(FAQ), breadcrumbLd([["Lý thuyết lái xe", "/lai-xe"]])]} />
      <Suspense fallback={<QuizHomeSkeleton sec="laixe" />}>
        <Home />
      </Suspense>
    </main>
  );
}
