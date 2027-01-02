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
  ChristmasFlagIcon as Flag,
  ChristmasLidIcon as Landmark,
  ChristmasStarIcon as Star,
  ChristmasWrongIcon as RotateCcw,
} from "@/components/FestiveIcons";
import { getCurrentUser } from "@/lib/auth";
import { quizBookmarks, quizStats } from "@/lib/db";
import { EXAM, EXAM_TOTAL, STATES, generalCount, generalIds, prefs, stateIds } from "@/lib/lid";
import { JsonLd, breadcrumbLd, faqLd, quizPageMeta } from "@/lib/laixe/seo";
import { summarize } from "@/lib/quiz/types";
import { ActionCard, BigCard, QuizProgress, ResumeCard } from "@/components/quiz/QuizParts";
import { resumeQuiz } from "@/lib/reminders";
import InfoList from "@/components/InfoList";
import PageHeader from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { StatePicker } from "@/components/lid/StatePicker";
import { Wappen } from "@/components/lid/LidParts";
import { QuizHomeSkeleton } from "@/components/Skeleton";

// Ảnh OG: opengraph-image.tsx cùng thư mục (bỏ ảnh mặc định của helper để ảnh file được dùng)
export const metadata: Metadata = withFileOgImage(quizPageMeta({
  path: "/leben-in-deutschland",
  title: `Leben in Deutschland: ${generalCount() + stateIds(STATES[0].code).length} câu hỏi thi + dịch tiếng Việt`,
  description: `Ôn thi Leben in Deutschland / Einbürgerungstest bằng tiếng Việt: ${generalCount()} câu chung + 10 câu riêng của ${STATES.length} bang (danh mục BAMF 2025), thi thử ${EXAM_TOTAL} câu ${EXAM.minutes} phút.`,
}));

const FAQ = [
  {
    q: "Bài thi Leben in Deutschland có bao nhiêu câu?",
    a: `${EXAM_TOTAL} câu trắc nghiệm, làm trong ${EXAM.minutes} phút: ${EXAM.general} câu lấy từ 300 câu chung và ${EXAM.state} câu riêng của bang bạn đang sống. Mỗi câu có 4 phương án, chỉ 1 phương án đúng.`,
  },
  {
    q: "Cần đúng bao nhiêu câu để đậu?",
    a: `Ít nhất ${EXAM.pass}/${EXAM_TOTAL} câu. Thi cuối khoá hội nhập (Orientierungskurs) thì đúng 15 câu là qua khoá, nhưng hồ sơ nhập tịch vẫn cần đủ ${EXAM.pass} câu.`,
  },
  {
    q: "Câu hỏi trên trang lấy từ đâu?",
    a: "Từ danh mục chính thức của BAMF (bản 07.05.2025): 300 câu chung và 10 câu cho mỗi bang. Số câu trên trang trùng với số câu trong danh mục.",
  },
  {
    q: "Có bản dịch tiếng Việt không?",
    a: "Có, cho cả câu hỏi lẫn phương án, bật / tắt được. Màn thi thử ẩn bản dịch vì đề thật chỉ có tiếng Đức.",
  },
  {
    q: "Đăng ký thi thật ở đâu?",
    a: "Tại Volkshochschule hoặc trung tâm được BAMF công nhận gần nơi bạn ở. Lệ phí 25 €. Nên đăng ký sớm vì lịch thi hay kín trước 1–2 tháng.",
  },
];

/** Link sang Cẩm nang; khi Cẩm nang đang ẩn thì chỉ còn chữ */
function GuideLink({ href, children }: { href: string; children: ReactNode }) {
  if (!SHOW_CAM_NANG) return <>{children}</>;
  return (
    <Link href={href} className="font-semibold text-accent-text underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}

/** Phần giải thích có liên kết (không đưa vào FAQ JSON-LD vì là JSX) */
const GUIDE: { q: string; a: ReactNode }[] = [
  {
    q: "Kết quả thi dùng để làm gì?",
    a: (
      <>
        Nộp trong hồ sơ <GuideLink href="/cam-nang/einbuergerung">nhập quốc tịch Đức</GuideLink> và{" "}
        <GuideLink href="/cam-nang/niederlassungserlaubnis">thẻ định cư vĩnh viễn</GuideLink>.
      </>
    ),
  },
  {
    q: "Ôn 310 câu thế nào cho nhanh?",
    a: "Chia 300 câu chung thành 10 bộ, mỗi ngày luyện 1–2 bộ có bật tiếng Việt. 2–3 ngày cuối làm lại Câu sai và thi thử bằng tiếng Đức.",
  },
];

async function Home() {
  const { state, chosen } = await prefs();
  const user = await getCurrentUser();
  const stats = user ? quizStats(user.id, "lid") : {};
  const gen = generalIds();
  const st = stateIds(state.code);
  const mine = [...gen, ...st];
  const inScope = new Set(mine);
  const resume = user ? resumeQuiz(user.id, "lid", state) : null;
  const all = summarize(mine, stats);
  const stStat = summarize(st, stats);
  const marked = user ? quizBookmarks(user.id, "lid").filter((id) => inScope.has(id)).length : 0;

  return (
    <>
      <PageHeader
        mascot
        sec="lid"
        title="Leben in Deutschland"
        sub={`${EXAM_TOTAL} câu · ${EXAM.minutes} phút · đậu từ ${EXAM.pass} câu`}
        meta={
          <Link href="/leben-in-deutschland/cai-dat" className="badge badge-coral gap-1.5 hover:brightness-95" title="Đổi bang">
            <Wappen code={state.code} className="h-4 w-3.5" />
            {state.name}
            <ChevronDown className="size-3" aria-hidden />
          </Link>
        }
        actions={
          <>
            {user && (
              <ButtonLink href="/leben-in-deutschland/thong-ke" variant="ghost" size="sm">
                <BarChart className="size-4" aria-hidden /> Thống kê
              </ButtonLink>
            )}
            <ButtonLink href="/leben-in-deutschland/cai-dat" variant="ghost" size="sm">
              <SettingsIcon className="size-4" aria-hidden /> Cài đặt
            </ButtonLink>
          </>
        }
      >
        {user && <QuizProgress {...all} />}
      </PageHeader>

      {!chosen && <StatePicker states={STATES} current={state.code} chosen={false} />}

      {!user && (
        <p className="alert alert-info">
          <span>
            <Link href={`/login?next=${encodeURIComponent("/leben-in-deutschland")}`} className="font-semibold underline underline-offset-2">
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
          href="/leben-in-deutschland/chu-de"
          icon={BookOpen}
          title="Học theo chủ đề"
          text={`${generalCount()} câu chung và 10 câu của ${state.name}, có tiếng Việt.`}
        />
        <BigCard
          href="/leben-in-deutschland/thi-thu"
          icon={Flag}
          title="Thi thử"
          text={`${EXAM_TOTAL} câu trong ${EXAM.minutes} phút, đề tiếng Đức như thi thật.`}
          primary
        />
      </div>

      {/* 3 lối tắt gọn: Câu sai · Đánh dấu · 10 câu riêng của bang */}
      <div className="grid gap-3 sm:grid-cols-3">
        <ActionCard
          href="/leben-in-deutschland/cau-sai"
          icon={RotateCcw}
          title="Ôn câu sai"
          locked={!user}
          disabled={!!user && !all.wrong}
          text={!user ? undefined : all.wrong ? `${all.wrong} câu cần làm lại` : "Chưa có câu sai nào"}
        />
        <ActionCard
          href="/leben-in-deutschland/danh-dau"
          icon={Star}
          title="Câu đánh dấu"
          locked={!user}
          disabled={!!user && !marked}
          text={!user ? undefined : marked ? `${marked} câu đã lưu` : "Bấm ngôi sao ở câu hỏi để lưu"}
        />
        <ActionCard
          href={`/leben-in-deutschland/${state.code}`}
          icon={Landmark}
          title={`10 câu bang ${state.name}`}
          text={user ? `${stStat.done}/${stStat.total} câu đã làm` : undefined}
        />
      </div>

      <InfoList id="lid-faq" items={[...FAQ, ...GUIDE]} />
    </>
  );
}

export default function Page() {
  return (
    <main className="page" data-sec="lid">
      <JsonLd data={[faqLd(FAQ), breadcrumbLd([["Leben in Deutschland", "/leben-in-deutschland"]])]} />
      <Suspense fallback={<QuizHomeSkeleton sec="lid" />}>
        <Home />
      </Suspense>
    </main>
  );
}
