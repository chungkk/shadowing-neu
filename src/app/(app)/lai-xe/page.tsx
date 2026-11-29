import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasCarIcon as Car,
  ChristmasFileStackIcon as FileStack,
  ChristmasFlagIcon as Flag,
  ChristmasSettingsIcon as Settings,
  ChristmasStarIcon as Star,
  ChristmasWrongIcon as RotateCcw,
} from "@/components/FestiveIcons";
import { getCurrentUser } from "@/lib/auth";
import { quizBookmarks, quizStats } from "@/lib/db";
import { BOGEN_COUNT, CLASS_ORDER, DEFAULT_CLASS, WEB_BOGEN_LIMIT, classInfo, classQuestionIds, prefs, totalQuestions } from "@/lib/laixe";
import { JsonLd, breadcrumbLd, faqLd, fmtNum, quizPageMeta } from "@/lib/laixe/seo";
import { summarize } from "@/lib/quiz/types";
import { ActionCard, BigCard, QuizProgress } from "@/components/quiz/QuizParts";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";

const TOTAL = totalQuestions();
const B = classInfo(DEFAULT_CLASS).exam;
const B_COUNT = classQuestionIds(DEFAULT_CLASS).length;

export const metadata: Metadata = quizPageMeta({
  path: "/lai-xe",
  title: `Thi lý thuyết lái xe Đức bằng tiếng Việt – ${fmtNum(Math.floor(TOTAL / 100) * 100)}+ câu hỏi`,
  description: `Ôn thi lý thuyết bằng lái xe Đức (Führerschein) bằng tiếng Việt: ${fmtNum(TOTAL)} câu hỏi chính thức cho ${CLASS_ORDER.length} hạng B, A, C, D…, giải thích, đề mẫu, thi thử.`,
});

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
    q: "Trên trang có bao nhiêu câu hỏi?",
    a: `${fmtNum(TOTAL)} câu của bộ câu hỏi chính thức (amtlicher Fragenkatalog) cho ${CLASS_ORDER.length} hạng bằng; riêng hạng B có ${fmtNum(B_COUNT)} câu. Bạn chọn hạng đang học, trang chỉ hiện các câu của hạng đó.`,
  },
  {
    q: "Có bản dịch tiếng Việt không?",
    a: "Có — mọi câu hỏi và phương án đều có bản dịch tiếng Việt, phần lớn câu có giải thích tiếng Việt vì sao đáp án đúng. Câu gốc tiếng Đức luôn hiện; bản dịch bật / tắt bằng nút „Hiện bản dịch\", màn thi thử mặc định ẩn bản dịch.",
  },
  {
    q: "Có đề mẫu chính thức để luyện không?",
    a: `Có ${BOGEN_COUNT} đề mẫu chính thức hạng B (Musterbögen), mỗi đề ${B.questions} câu. Trên web làm thử được ${WEB_BOGEN_LIMIT} đề đầu (trọn bộ ${BOGEN_COUNT} đề trên ứng dụng di động đang hoàn thiện). Ngoài ra có thi thử với đề ngẫu nhiên cho mọi hạng.`,
  },
];

async function Home() {
  const { cls } = await prefs();
  const user = await getCurrentUser();
  const stats = user ? quizStats(user.id, "fuehrerschein") : {};
  const info = classInfo(cls);
  const ids = classQuestionIds(cls);
  const all = summarize(ids, stats);
  const marked = user ? quizBookmarks(user.id, "fuehrerschein").length : 0;
  const settingsHref = user ? "/settings#hoc-tap" : "/lai-xe/hang";

  return (
    <>
      <PageHeader
        sec="laixe"
        icon={Car}
        mascot
        title="Lý thuyết lái xe Đức"
        sub={`Ôn thi Führerschein hạng ${cls} (${info.vi}) · ${info.exam.questions} câu · ${info.exam.minutes} phút · tối đa ${info.exam.maxErrorPoints} điểm lỗi`}
        meta={<span className="badge badge-gold font-mono tabular-nums">Hạng {cls}</span>}
        actions={
          <ButtonLink href={settingsHref} size="sm">
            <Settings className="size-3.5" /> {user ? "Đổi hạng" : "Chọn hạng"}
          </ButtonLink>
        }
      >
        <QuizProgress {...all} />
      </PageHeader>

      {!user && (
        <p className="alert alert-info">
          <span>
            <Link href="/login?next=/lai-xe" className="font-semibold underline underline-offset-2">
              Đăng nhập
            </Link>{" "}
            để lưu tiến độ học, gom câu sai và làm bài thi thử có chấm điểm.
          </span>
        </p>
      )}

      {/* 2 lối vào chính */}
      <div className="grid gap-4 sm:grid-cols-2">
        <BigCard
          href="/lai-xe/hoc"
          icon={BookOpen}
          title="Học theo chương & chủ đề"
          text={`Luyện ${fmtNum(ids.length)} câu có bản dịch tiếng Việt và giải thích đáp án.`}
          badge={`${fmtNum(ids.length)} câu`}
          cta="Mở danh sách chương"
        />
        <BigCard
          href="/lai-xe/thi-thu"
          icon={Flag}
          title="Thi thử chuẩn phần mềm Đức"
          text={`${info.exam.questions} câu (${info.exam.grundstoff} cơ bản + ${info.exam.questions - info.exam.grundstoff} riêng hạng ${cls}), chấm điểm lỗi thật.`}
          badge={`${info.exam.minutes} phút`}
          cta="Vào phòng thi"
          primary
        />
      </div>

      {/* 3 lối tắt gọn: Câu sai · Đánh dấu · Đề mẫu / Đổi hạng */}
      <div className="grid gap-3 sm:grid-cols-3">
        <ActionCard
          href="/lai-xe/cau-sai"
          icon={RotateCcw}
          title="Ôn câu sai"
          locked={!user}
          disabled={!!user && !all.wrong}
          text={!user ? "Đăng nhập để lưu câu sai" : all.wrong ? `${all.wrong} câu cần làm lại` : "Chưa có câu sai nào"}
        />
        <ActionCard
          href="/lai-xe/danh-dau"
          icon={Star}
          title="Câu đánh dấu"
          locked={!user}
          disabled={!!user && !marked}
          text={!user ? "Đăng nhập để đánh dấu câu" : marked ? `${marked} câu đã lưu` : "Bấm ngôi sao ở câu hỏi để lưu"}
        />
        {cls === "B" ? (
          <ActionCard
            href="/lai-xe/de-mau"
            icon={FileStack}
            title="Đề mẫu hạng B"
            text={`${WEB_BOGEN_LIMIT} đề chuẩn Musterbögen`}
          />
        ) : (
          <ActionCard
            href="/lai-xe/hang"
            icon={Settings}
            title="Đổi hạng bằng"
            text={`${CLASS_ORDER.length} hạng bằng chính thức`}
          />
        )}
      </div>

      {/* FAQ tối giản */}
      <section className="flex flex-col gap-1 border-t border-line pt-6" aria-labelledby="lx-faq">
        <h2 id="lx-faq" className="section-title mb-1">
          Câu hỏi thường gặp
        </h2>
        <div className="flex flex-col">
          {FAQ.map((f) => (
            <details key={f.q} className="quiz-faq group">
              <summary className="text-sm sm:text-[0.9375rem]">
                <span className="min-w-0 flex-1">{f.q}</span>
                <ChevronDown className="size-4 shrink-0 text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <p className="text-sm leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}

export default function Page() {
  return (
    <main className="page" data-sec="laixe">
      <JsonLd data={[faqLd(FAQ), breadcrumbLd([["Lý thuyết lái xe", "/lai-xe"]])]} />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Home />
      </Suspense>
    </main>
  );
}
