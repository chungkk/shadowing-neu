import { Suspense } from "react";
import Link from "next/link";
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
import PageHeader from "@/components/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { StatePicker } from "@/components/lid/StatePicker";
import { Wappen } from "@/components/lid/LidParts";
import { ListSkeleton } from "@/components/Skeleton";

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
    a: `Cần đúng ít nhất ${EXAM.pass}/${EXAM_TOTAL} câu — đây là mức cần cho nhập tịch (Einbürgerung). Khi thi trong khoá định hướng (Orientierungskurs) của khoá hội nhập, đúng 15 câu là qua khoá học, nhưng vẫn phải đủ ${EXAM.pass} câu mới được tính là đạt chứng nhận „Leben in Deutschland".`,
  },
  {
    q: "Câu hỏi trên trang lấy từ đâu?",
    a: "Từ danh mục câu hỏi chính thức của BAMF (Gesamtfragenkatalog, bản ngày 07.05.2025): 300 câu chung và 10 câu cho mỗi bang trong 16 bang. Số câu trên trang trùng với số câu (Aufgabe) trong danh mục.",
  },
  {
    q: "Có bản dịch tiếng Việt không?",
    a: "Có — mỗi câu hỏi và mỗi phương án đều có bản dịch tiếng Việt, bật / tắt bằng nút „Bản dịch\". Khi thi thật đề chỉ có tiếng Đức, nên màn thi thử cũng ẩn bản dịch.",
  },
  {
    q: "Đăng ký thi thật ở đâu?",
    a: "Tại các cơ sở được BAMF cho phép tổ chức thi, thường là trường dạy tiếng hoặc Volkshochschule gần nơi bạn ở. Lệ phí bài thi Einbürgerungstest là 25 €.",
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
        sec="lid"
        icon={Landmark}
        mascot
        title="Leben in Deutschland"
        sub={`Ôn thi nhập tịch (BAMF 2025) · ${EXAM_TOTAL} câu (${EXAM.minutes} phút) · đậu từ ${EXAM.pass} câu`}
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
        <QuizProgress {...all} />
      </PageHeader>

      {!chosen && <StatePicker states={STATES} current={state.code} chosen={false} />}

      {!user && (
        <p className="alert alert-info">
          <span>
            <Link href={`/login?next=${encodeURIComponent("/leben-in-deutschland")}`} className="font-semibold underline underline-offset-2">
              Đăng nhập
            </Link>{" "}
            để lưu tiến độ, gom câu hay sai và làm đề thi thử 33 câu có chấm điểm.
          </span>
        </p>
      )}

      {resume && <ResumeCard href={resume.href} title={resume.title} detail={resume.detail} percent={resume.percent} />}

      {/* 2 lối vào chính */}
      <div className="grid gap-4 sm:grid-cols-2">
        <BigCard
          href="/leben-in-deutschland/chu-de"
          icon={BookOpen}
          title="Học theo chủ đề & bộ 30 câu"
          text={`${generalCount()} câu chung và 10 câu của bang ${state.name}, có bản dịch tiếng Việt.`}
          badge="310 câu"
          cta="Chọn bộ câu hỏi"
        />
        <BigCard
          href="/leben-in-deutschland/thi-thu"
          icon={Flag}
          title="Thi thử Einbürgerungstest"
          text={`${EXAM_TOTAL} câu (${EXAM.general} chung + ${EXAM.state} bang ${state.name}), đề tiếng Đức thuần, đạt ≥ ${EXAM.pass} câu đậu.`}
          badge={`${EXAM_TOTAL} câu · ${EXAM.minutes}p`}
          cta="Vào thi thử"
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
          text={!user ? "Đăng nhập để lưu câu sai" : all.wrong ? `${all.wrong} câu cần làm lại` : "Chưa có câu sai nào"}
        />
        <ActionCard
          href="/leben-in-deutschland/danh-dau"
          icon={Star}
          title="Câu đánh dấu"
          locked={!user}
          disabled={!!user && !marked}
          text={!user ? "Đăng nhập để đánh dấu câu" : marked ? `${marked} câu đã lưu` : "Bấm ngôi sao ở câu hỏi để lưu"}
        />
        <ActionCard
          href={`/leben-in-deutschland/${state.code}`}
          icon={Landmark}
          title={`10 câu bang ${state.name}`}
          text={user ? `${stStat.done}/${stStat.total} câu đã làm` : "Luyện câu hỏi riêng của bang"}
        />
      </div>

      {/* Cẩm nang kỳ thi Leben in Deutschland & Einbürgerungstest */}
      <article aria-labelledby="lid-guide" className="card flex flex-col gap-5 border-t border-line p-5 sm:p-6">
        <div className="flex flex-col gap-1.5">
          <h2 id="lid-guide" className="section-title">
            Cẩm nang kỳ thi Leben in Deutschland &amp; Einbürgerungstest (BAMF)
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Chứng nhận vượt qua bài thi kiến thức xã hội – pháp luật Đức là điều kiện quan trọng trong hồ sơ xin thẻ định cư vĩnh viễn (<i>Niederlassungserlaubnis</i>) và xin nhập quốc tịch Đức (<i>Einbürgerung</i>). Dưới đây là những điểm người Việt tại Đức cần nắm rõ trước khi đăng ký thi:
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <section className="surface flex flex-col gap-2 p-4">
            <h3 className="text-sm font-bold text-foreground sm:text-base">
              1. Phân biệt mốc 15/33 và 17/33 câu đúng
            </h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Cả hai kỳ thi <i>Test „Leben in Deutschland“</i> (cuối khoá định hướng <i>Orientierungskurs</i> của khoá hội nhập) và <i>Einbürgerungstest</i> (đăng ký tự do) đều dùng chung ngân hàng câu hỏi BAMF và cùng cấu trúc <b>{EXAM_TOTAL} câu trắc nghiệm trong {EXAM.minutes} phút</b> ({EXAM.general} câu chung + {EXAM.state} câu riêng của bang cư trú). Nếu thi cuối khoá hội nhập, đúng <b>15/33 câu</b> là hoàn thành khoá học, nhưng để dùng làm giấy chứng nhận cho hồ sơ nhập tịch hoặc vĩnh trú, bạn bắt buộc đạt từ <b>{EXAM.pass}/{EXAM_TOTAL} câu</b> trở lên. Xem chi tiết điều kiện tại{" "}
              <Link href="/cam-nang/einbuergerung" className="font-semibold text-link hover:underline">
                Cẩm nang nhập quốc tịch Đức (§ 10 StAG)
              </Link>{" "}
              và{" "}
              <Link href="/cam-nang/niederlassungserlaubnis" className="font-semibold text-link hover:underline">
                Xin thẻ định cư vĩnh viễn (§ 9, § 18c AufenthG)
              </Link>
              .
            </p>
          </section>

          <section className="surface flex flex-col gap-2 p-4">
            <h3 className="text-sm font-bold text-foreground sm:text-base">
              2. 3 mảng kiến thức chính trong 300 câu chung
            </h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Danh mục chính thức của BAMF chia 300 câu chung thành 3 trụ: <b>Chính trị trong nền dân chủ</b> (<i>Politik in der Demokratie</i> — Hiến pháp <i>Grundgesetz</i>, Quốc hội <i>Bundestag</i>, bầu cử, tam quyền phân lập), <b>Lịch sử &amp; Trách nhiệm</b> (<i>Geschichte und Verantwortung</i> — Thế chiến II, chia cắt Đông–Tây Đức, Bức tường Berlin 1989, tái thống nhất 03.10.1990) và <b>Con người &amp; Xã hội</b> (<i>Mensch und Gesellschaft</i> — quyền tự do tôn giáo, bình đẳng, giáo dục và đời sống cộng đồng).
            </p>
          </section>

          <section className="surface flex flex-col gap-2 p-4">
            <h3 className="text-sm font-bold text-foreground sm:text-base">
              3. 10 câu hỏi riêng của bang nơi bạn đăng ký hộ khẩu
            </h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Ngoài 300 câu chung, mỗi bang trong 16 bang của Đức có 10 câu riêng xoay quanh huy hiệu bang (<i>Landeswappen</i>), vị trí trên bản đồ, thủ phủ (<i>Landeshauptstadt</i>), tên gọi cơ quan hành pháp bang và tên gọi chính quyền địa phương. Khi luyện trên HalloVN, hãy chọn đúng bang bạn đang đăng ký <i>Anmeldung</i> để phần thi thử luôn ghép đúng 3 câu bang của mình.
            </p>
          </section>

          <section className="surface flex flex-col gap-2 p-4">
            <h3 className="text-sm font-bold text-foreground sm:text-base">
              4. Cách ôn nhanh 310 câu &amp; thủ tục đăng ký thi
            </h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Bạn có thể chia 300 câu chung thành 10 bộ (mỗi bộ 30 câu) trong mục <Link href="/leben-in-deutschland/chu-de" className="font-semibold text-link hover:underline">Học theo chủ đề</Link>, mỗi ngày đọc và luyện 1–2 bộ kèm bản dịch tiếng Việt, rồi dành 2–3 ngày cuối ôn lại <b>Câu sai</b> và làm đề <b>Thi thử 33 câu</b> ở chế độ tiếng Đức thuần. Khi đã sẵn sàng, bạn đăng ký trực tiếp tại <i>Volkshochschule (VHS)</i> hoặc trung tâm được BAMF công nhận gần nhà (lệ phí 25 €, nên đăng ký sớm vì lịch thi thường kín trước 1–2 tháng).
            </p>
          </section>
        </div>
      </article>

      {/* FAQ tối giản */}
      <section className="flex flex-col gap-1 border-t border-line pt-6" aria-labelledby="lid-faq">
        <h2 id="lid-faq" className="section-title mb-1">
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
    <main className="page" data-sec="lid">
      <JsonLd data={[faqLd(FAQ), breadcrumbLd([["Leben in Deutschland", "/leben-in-deutschland"]])]} />
      <Suspense fallback={<ListSkeleton rows={6} />}>
        <Home />
      </Suspense>
    </main>
  );
}
