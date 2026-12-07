import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { withFileOgImage } from "@/lib/company/productSeo";
import { ChevronDown } from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasChartIcon as BarChart,
  ChristmasSettingsIcon as SettingsIcon,
  ChristmasCarIcon as Car,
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
import PageHeader from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/Skeleton";

const TOTAL = totalQuestions();
const B = classInfo(DEFAULT_CLASS).exam;
const B_COUNT = classQuestionIds(DEFAULT_CLASS).length;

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
    q: "Trên trang có bao nhiêu câu hỏi?",
    a: `${fmtNum(TOTAL)} câu của bộ câu hỏi chính thức (amtlicher Fragenkatalog) cho ${CLASS_ORDER.length} hạng bằng; riêng hạng B có ${fmtNum(B_COUNT)} câu. Bạn chọn hạng đang học, trang chỉ hiện các câu của hạng đó.`,
  },
  {
    q: "Có bản dịch tiếng Việt không?",
    a: "Có — mọi câu hỏi và phương án đều có bản dịch tiếng Việt, phần lớn câu có giải thích tiếng Việt vì sao đáp án đúng. Câu gốc tiếng Đức luôn hiện; bản dịch bật / tắt bằng nút „Hiện bản dịch\", màn thi thử mặc định ẩn bản dịch.",
  },
  {
    q: "Có đề mẫu chính thức để luyện không?",
    a: `Có ${BOGEN_COUNT} đề mẫu chính thức hạng B (Musterbögen), mỗi đề ${B.questions} câu. Trên web làm thử được ${WEB_BOGEN_LIMIT} đề đầu và trọn bộ ${BOGEN_COUNT} đề có trên ứng dụng iOS HalloVN. Ngoài ra có thi thử với đề ngẫu nhiên cho mọi hạng.`,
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
        sec="laixe"
        icon={Car}
        mascot
        title="Lý thuyết lái xe Đức"
        sub={`Ôn thi Führerschein hạng ${cls} (${info.vi}) · ${info.exam.questions} câu · ${info.exam.minutes} phút · tối đa ${info.exam.maxErrorPoints} điểm lỗi`}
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

      {resume && <ResumeCard href={resume.href} title={resume.title} detail={resume.detail} percent={resume.percent} />}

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
          title="Thi thử mô phỏng"
          text={`${info.exam.questions} câu (${info.exam.grundstoff} cơ bản + ${info.exam.questions - info.exam.grundstoff} riêng hạng ${cls}), chấm điểm lỗi như thi thật.`}
          badge={`${info.exam.questions} câu · ${info.exam.minutes}p`}
          cta="Vào phòng thi"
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
        {cls === "B" && (
          <ActionCard
            href="/lai-xe/de-mau"
            icon={FileStack}
            title="Đề mẫu chính thức"
            text={`${BOGEN_COUNT} đề chuẩn hạng B (thử ${WEB_BOGEN_LIMIT} đề trên web)`}
          />
        )}
      </div>

      {/* Cẩm nang thi lý thuyết lái xe Đức cho người Việt */}
      <article aria-labelledby="lx-guide" className="card flex flex-col gap-5 border-t border-line p-5 sm:p-6">
        <div className="flex flex-col gap-1.5">
          <h2 id="lx-guide" className="section-title">
            Cẩm nang ôn và thi lý thuyết bằng lái xe tại Đức (Führerschein)
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Kỳ thi lý thuyết lái xe tại Đức do TÜV hoặc DEKRA tổ chức dựa trên bộ câu hỏi chính thức (<i>amtlicher Fragenkatalog</i>). Nắm rõ luật chấm điểm, dạng câu hỏi tình huống và sự khác biệt khi đổi bằng Việt Nam giúp bạn ôn đúng trọng tâm và tránh trượt oan.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="surface flex flex-col gap-2 p-4">
            <h3 className="text-sm font-bold text-foreground sm:text-base">
              1. Cấu trúc đề thi &amp; bẫy điểm lỗi (Fehlerpunkte)
            </h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Với hạng B, bài thi gồm <b>{B.questions} câu</b> ({B.grundstoff} câu phần cơ bản <i>Grundstoff</i> và {B.questions - B.grundstoff} câu phần riêng <i>Zusatzstoff</i>) làm trong {B.minutes} phút trên máy tính. Mỗi câu mang từ 2 đến 5 điểm lỗi; bạn đậu khi tổng điểm lỗi <b>≤ {B.maxErrorPoints} điểm</b>. Lưu ý đặc biệt: <b>chỉ cần sai 2 câu 5 điểm là trượt ngay</b> (kể cả tổng mới 10 điểm), vì câu 5 điểm thường liên quan trực tiếp đến an toàn tính mạng như nhường đường <i>rechts vor links</i>, trẻ em, xe buýt trường học và tốc độ phanh.
            </p>
          </section>

          <section className="surface flex flex-col gap-2 p-4">
            <h3 className="text-sm font-bold text-foreground sm:text-base">
              2. Câu hỏi video tình huống (Videofragen) &amp; câu biến thể
            </h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Trong đề thi thật có các câu hỏi dùng đoạn video quay góc nhìn người lái. Bạn được xem video tối đa <b>5 lần</b> trước khi bấm mở câu hỏi và phương án trả lời — khi đã chuyển sang màn hình chọn đáp án thì không xem lại được video. Ngoài ra, nhiều câu có phiên bản biến thể (<i>Mutterfrage</i>) đổi bối cảnh hoặc câu chữ nhưng giữ nguyên nguyên tắc giao thông, nên cần hiểu bản chất thay vì học vẹt đáp án A/B/C.
            </p>
          </section>

          <section className="surface flex flex-col gap-2 p-4">
            <h3 className="text-sm font-bold text-foreground sm:text-base">
              3. Thi mới vs Đổi bằng lái Việt Nam sang Đức (Umschreibung)
            </h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Nếu bạn đã có bằng lái hợp lệ của Việt Nam cấp trước khi sang Đức cư trú, bạn có thể làm thủ tục <i>Umschreibung</i> (đổi bằng) tại <i>Führerscheinstelle</i> sau khi khám mắt (<i>Sehtest</i>) và học chứng chỉ sơ cứu (<i>Erste-Hilfe-Kurs</i>). Người đổi bằng được miễn số buổi học lý thuyết bắt buộc trên lớp tại <i>Fahrschule</i>, nhưng vẫn phải thi đỗ cả lý thuyết lẫn thực hành. Lưu ý kỳ thi chính thức tại Đức hỗ trợ 12 ngoại ngữ nhưng <b>không có tiếng Việt</b> — hãy dùng bản dịch tiếng Việt trên HalloVN để hiểu cặn kẽ luật, sau đó tắt dịch khi thi thử để quen mặt chữ tiếng Đức.{" "}
              <Link href="/cam-nang/fuehrerschein-umschreiben" className="font-semibold text-link hover:underline">
                Xem hướng dẫn chi tiết đổi bằng lái Việt Nam sang Đức (kèm điều luật § 29, § 31 FeV) →
              </Link>
            </p>
          </section>

          <section className="surface flex flex-col gap-2 p-4">
            <h3 className="text-sm font-bold text-foreground sm:text-base">
              4. Lộ trình ôn 4 bước hiệu quả trên HalloVN
            </h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Bước 1: Mở <Link href="/lai-xe/hoc" className="font-semibold text-link hover:underline">Học theo chương</Link> ở chế độ <b>Đọc lướt</b> có bật tiếng Việt và giải thích để nắm luật từng chủ đề. Bước 2: Chuyển sang chế độ <b>Luyện</b> chấm từng câu, đánh dấu ngôi sao các câu dễ nhầm. Bước 3: Xử lý sạch danh sách <b>Câu sai</b>, ưu tiên mọi câu 4–5 điểm. Bước 4: Làm <b>Đề mẫu</b> và <b>Thi thử mô phỏng</b> ở chế độ ẩn dịch liên tục đạt ≤ 6 điểm lỗi trước ngày đi thi thật.
            </p>
          </section>
        </div>
      </article>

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
