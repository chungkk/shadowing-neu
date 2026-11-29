import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ChevronDown, Clock, Play } from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasCarIcon as Car,
  ChristmasFileStackIcon as FileStack,
  ChristmasFlagIcon as Flag,
  ChristmasStarIcon as Star,
  ChristmasWrongIcon as RotateCcw,
} from "@/components/FestiveIcons";
import { getCurrentUser } from "@/lib/auth";
import { listQuizExams, quizBookmarks, quizStats } from "@/lib/db";
import { BOGEN_COUNT, CLASS_ORDER, DEFAULT_CLASS, WEB_BOGEN_LIMIT, classInfo, classQuestionIds, prefs, totalQuestions } from "@/lib/laixe";
import { JsonLd, breadcrumbLd, faqLd, fmtNum, quizPageMeta } from "@/lib/laixe/seo";
import { summarize } from "@/lib/quiz/types";
import { ActionCard, QuizProgress } from "@/components/quiz/QuizParts";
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

function Stat({ value, label, tone = "text-foreground" }: { value: string; label: string; tone?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-ui border border-line bg-card-2 px-2 py-2.5">
      <b className={`font-display text-lg font-bold tabular-nums ${tone}`}>{value}</b>
      <span className="text-[11px] text-muted">{label}</span>
    </div>
  );
}

async function Home() {
  const { cls } = await prefs();
  const user = await getCurrentUser();
  const stats = user ? quizStats(user.id, "fuehrerschein") : {};
  const info = classInfo(cls);
  const ids = classQuestionIds(cls);
  const all = summarize(ids, stats);
  const marked = user ? quizBookmarks(user.id, "fuehrerschein").length : 0;
  // 5 bài thi gần nhất (mới → cũ đảo lại để đọc trái → phải theo thời gian)
  const recent = user ? listQuizExams(user.id, "fuehrerschein", 5).reverse() : [];

  return (
    <>
      <PageHeader
        sec="laixe"
        icon={Car}
        mascot
        title="Lý thuyết lái xe Đức"
        sub={`Ôn thi Führerschein hạng ${cls} (${info.vi}) · ${info.exam.questions} câu · ${info.exam.minutes} phút · tối đa ${info.exam.maxErrorPoints} điểm lỗi`}
        meta={<span className="badge badge-gold font-mono tabular-nums">Hạng {cls}</span>}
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

      {/* 2 nửa: Học (trái) · Thi thử mô phỏng (phải, làm điểm nhấn) */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* — HỌC — */}
        <section className="card flex flex-col gap-5 p-5 sm:p-6" aria-labelledby="lx-learn">
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold tracking-[0.14em] text-sec-text uppercase">Học</span>
              <h2 id="lx-learn" className="font-display text-xl leading-snug font-bold tracking-[-0.015em] sm:text-2xl">
                Học theo chương & chủ đề
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                {fmtNum(ids.length)} câu hạng {cls}, có bản dịch tiếng Việt và giải thích vì sao đáp án đúng.
              </p>
            </div>
            <span className="icon-bubble size-11 shrink-0 border border-line bg-card-2 text-foreground">
              <BookOpen className="size-5" />
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <Stat value={fmtNum(all.done)} label="đã làm" />
            <Stat value={fmtNum(all.ok)} label="đang đúng" tone="text-ok" />
            <Stat value={fmtNum(Math.max(ids.length - all.done, 0))} label="chưa làm" />
          </div>

          <ButtonLink href="/lai-xe/hoc" size="lg" className="w-full sm:w-auto sm:self-start">
            Mở danh sách chương <ArrowRight className="size-4" />
          </ButtonLink>

          <div className="mt-auto flex flex-col gap-2 border-t border-line pt-4">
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
          </div>
        </section>

        {/* — THI THỬ MÔ PHỎNG — */}
        <section
          className="on-band card flex flex-col gap-5 border-transparent bg-[var(--band)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
          aria-labelledby="lx-sim"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold tracking-[0.14em] text-accent-text uppercase">Thi thử mô phỏng</span>
              <h2 id="lx-sim" className="font-display text-xl leading-snug font-bold tracking-[-0.015em] sm:text-2xl">
                Prüfungssimulation hạng {cls}
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                Giống phần mềm thi thật ở Đức: {info.exam.grundstoff} câu cơ bản + {info.exam.questions - info.exam.grundstoff} câu riêng hạng {cls}, chấm điểm lỗi.
              </p>
            </div>
            <span className="icon-bubble size-11 shrink-0 bg-accent text-on-accent">
              <Flag className="size-5" />
            </span>
          </div>

          {/* Khung mô phỏng màn thi */}
          <div className="flex flex-col gap-3 rounded-ui border border-line bg-[var(--background)]/60 p-4" aria-hidden>
            <div className="flex items-center justify-between gap-3 font-mono text-xs tabular-nums">
              <span className="flex items-center gap-1.5 text-muted">
                <Clock className="size-3.5" /> <b className="text-base font-semibold text-foreground">{info.exam.minutes}:00</b>
              </span>
              <span className="text-muted">
                Điểm lỗi <b className="text-foreground">0</b> / {info.exam.maxErrorPoints}
              </span>
            </div>
            <div className="grid grid-cols-10 gap-1">
              {Array.from({ length: info.exam.questions }, (_, i) => (
                <span
                  key={i}
                  className={`aspect-square rounded-[4px] border ${
                    i === 0 ? "border-accent bg-accent/25" : i < info.exam.grundstoff ? "border-line bg-card-2" : "border-line bg-card"
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted">
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-card-2 ring-1 ring-line" /> Cơ bản</span>
              <span className="flex items-center gap-1.5"><span className="size-2 rounded-[2px] bg-card ring-1 ring-line" /> Riêng hạng {cls}</span>
            </div>
          </div>

          {recent.length > 0 && (
            <div className="flex items-center justify-between gap-3 text-xs text-muted">
              <span>{recent.length} lần thi gần nhất</span>
              <span className="flex gap-1.5">
                {recent.map((e) => (
                  <span
                    key={e.id}
                    title={`${e.passed ? "Đậu" : "Trượt"} · ${e.errorPoints} điểm lỗi`}
                    className={`size-2.5 rounded-full ${e.passed ? "bg-ok" : "bg-red"}`}
                  />
                ))}
              </span>
            </div>
          )}

          <div className="mt-auto flex flex-col gap-2 sm:flex-row sm:flex-wrap">
            <ButtonLink href="/lai-xe/thi-thu" variant="primary" size="lg" className="w-full sm:w-auto">
              <Play className="size-4" /> Vào phòng thi · {info.exam.minutes} phút
            </ButtonLink>
            {cls === "B" && (
              <ButtonLink href="/lai-xe/de-mau" size="lg" className="w-full sm:w-auto">
                <FileStack className="size-4" /> Đề mẫu chính thức
              </ButtonLink>
            )}
          </div>
        </section>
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
