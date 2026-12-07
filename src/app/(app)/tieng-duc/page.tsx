import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, ChevronDown, Languages } from "lucide-react";
import { connection } from "next/server";
import { ChristmasReviewIcon as Layers } from "@/components/FestiveIcons";
import { ButtonLink } from "@/components/ui/Button";
import { getCurrentUser } from "@/lib/auth";
import { dueCount } from "@/lib/db";
import { lessonGridItems } from "@/lib/lesson-items";
import { getDictationBlockersSnapshot } from "@/lib/progress";
import { fillLessonChannels } from "@/lib/channels";
import { JsonLd, breadcrumbLd, faqLd } from "@/lib/laixe/seo";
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

const DEUTSCH_FAQ = [
  {
    q: "Phương pháp Shadowing và Dictation khác gì cách học nghe thông thường?",
    a: "Khi nghe thụ động, não thường bỏ qua các tiểu từ, giới từ và đuôi chia động từ tiếng Đức. Dictation (chép chính tả từng câu) buộc bạn nghe rõ từng chữ; còn Shadowing (nhại theo ngay sau người bản xứ) giúp cơ miệng quen nhịp điệu, trọng âm và nối âm tự nhiên.",
  },
  {
    q: "Người mới bắt đầu trình độ A1 có học qua video bản xứ được không?",
    a: "Được. Bạn nên chọn các bài gắn nhãn A1 có tốc độ nói chậm, bật bản dịch tiếng Việt ở lượt nghe đầu, giảm tốc độ xuống 0,75× khi cần và kết hợp học song song chương Danh từ, Mạo từ và Thì hiện tại trong mục Ngữ pháp A1–B2.",
  },
  {
    q: "Mỗi ngày nên luyện bao nhiêu phút để thấy tiến bộ?",
    a: "Chỉ cần 15–20 phút đều đặn mỗi ngày cho khoảng 15–20 câu ngắn (nghe hiểu → chép chính tả → nói nhại và lưu 5–10 từ mới vào sổ từ SRS). Luyện ngắn nhưng lặp lại hằng ngày hiệu quả hơn học dồn vài tiếng cuối tuần.",
  },
  {
    q: "Gặp từ mới trong phụ đề thì lưu ôn lại như thế nào?",
    a: "Trong màn hình học video, bạn chỉ cần chạm trực tiếp vào bất kỳ từ tiếng Đức nào trong phụ đề để xem nghĩa tiếng Việt, giống danh từ (der/die/das) và bấm lưu vào Sổ từ cá nhân để hệ thống tự lên lịch nhắc ôn SRS.",
  },
];

async function DeutschContent() {
  await connection();
  const user = await getCurrentUser();
  const admin = user?.role === "admin";
  fillLessonChannels();
  const allLessons = lessonGridItems(user);
  const { blockers: dictationBlockers, at: renderedAt } = getDictationBlockersSnapshot(user?.id ?? null);
  const due = user ? dueCount(user.id) : 0;

  return (
    <>
      {/* ── Continue Learning / Own Lessons ── */}
      {user && (
        <>
          {due > 0 && (
            <section
              aria-label="Từ đến hạn ôn"
              className="card flex flex-wrap items-center justify-between gap-3 border-accent/40 bg-accent-soft/55 p-3.5 sm:px-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-text" aria-hidden>
                  <Layers className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm leading-snug font-extrabold text-foreground sm:text-base">
                    Ôn {due.toLocaleString("vi-VN")} từ đến hạn
                  </p>
                  <p className="text-xs text-muted">Ôn đúng hạn để nhớ lâu và giữ chuỗi ngày học</p>
                </div>
              </div>
              <ButtonLink href="/vocab/notebook?review=due" variant="primary" size="sm" className="shrink-0 max-sm:w-full">
                Ôn ngay <ArrowRight className="size-4" />
              </ButtonLink>
            </section>
          )}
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

      {/* Cẩm nang phương pháp tự học tiếng Đức tại Đức */}
      <article aria-labelledby="de-method-title" className="flex flex-col gap-6 border-t border-line pt-8">
        <section className="card flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <h2 id="de-method-title" className="section-title">
              Quy trình 3 bước luyện nghe – nói tiếng Đức qua video thật
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Người Việt mới sang Đức thường gặp tình trạng học thuộc ngữ pháp trên giấy nhưng nghe người bản xứ nói ngoài đời (ở siêu thị, sở ngoại kiều, bệnh viện hay nơi làm việc) vẫn không kịp bắt ý. Kết hợp <b>Dictation</b> và <b>Shadowing</b> theo từng câu giúp rút ngắn khoảng cách này:
            </p>
          </div>

          <ol className="grid gap-4 md:grid-cols-3">
            <li className="surface flex flex-col gap-1.5 p-4">
              <span className="font-mono text-xs font-bold text-accent-text">Bước 1 · Nghe hiểu theo câu</span>
              <h3 className="text-sm font-bold text-foreground">Tách nhỏ hội thoại, không bị ngợp</h3>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Mỗi video trên HalloVN được chia sẵn theo từng câu hoàn chỉnh. Hãy nghe qua 1–2 lượt ở tốc độ 0,75×–1,0×, bấm vào từ chưa biết trong phụ đề để hiểu nghĩa và giống danh từ rồi mới xem bản dịch cả câu.
              </p>
            </li>
            <li className="surface flex flex-col gap-1.5 p-4">
              <span className="font-mono text-xs font-bold text-accent-text">Bước 2 · Chép chính tả (Dictation)</span>
              <h3 className="text-sm font-bold text-foreground">Bắt trọn giới từ &amp; đuôi chia từ</h3>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Gõ lại câu vừa nghe để phát hiện ngay những âm bạn thường nghe sót như <i>ein/einen/einem</i>, hậu tố chia động từ hay tiền tố tách được. Khi tai nghe ra được chi tiết nhỏ, kỹ năng viết và nói cũng chuẩn theo.
              </p>
            </li>
            <li className="surface flex flex-col gap-1.5 p-4">
              <span className="font-mono text-xs font-bold text-accent-text">Bước 3 · Nói nhại (Shadowing)</span>
              <h3 className="text-sm font-bold text-foreground">Luyện ngữ điệu &amp; phản xạ nói</h3>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Bật chế độ tự dừng sau mỗi câu, nói nhại lại đúng tốc độ và nhấn nhá của người bản xứ, ghi âm rồi nghe lại để tự chỉnh các âm khó với người Việt như <i>r, ch, ü, ö</i> và phụ âm cuối câu.
              </p>
            </li>
          </ol>

          <div className="flex flex-col gap-2.5 border-t border-line pt-4">
            <h3 className="text-base font-bold text-foreground">Lộ trình kết hợp Video – Ngữ pháp – Từ vựng theo trình độ</h3>
            <div className="grid gap-3 text-xs leading-relaxed text-muted sm:grid-cols-2 sm:text-sm">
              <p>
                <b className="text-foreground">Trình độ A1 – A2 (nền tảng &amp; sinh hoạt):</b> Tập trung nắm vững{" "}
                <Link href="/ngu-phap/danh-tu-va-giong-der-die-das" className="font-semibold text-link underline-offset-2 hover:underline">
                  giống danh từ der/die/das
                </Link>
                , 4 Cách cơ bản, thì hiện tại và{" "}
                <Link href="/ngu-phap/thi-qua-khu-perfekt" className="font-semibold text-link underline-offset-2 hover:underline">
                  Perfekt
                </Link>
                , song song bộ từ{" "}
                <Link href="/vocab/decks/goethe-a1" className="font-semibold text-link underline-offset-2 hover:underline">
                  Goethe A1
                </Link>{" "}
                –{" "}
                <Link href="/vocab/decks/goethe-a2" className="font-semibold text-link underline-offset-2 hover:underline">
                  A2
                </Link>{" "}
                và các video hội thoại ngắn.
              </p>
              <p>
                <b className="text-foreground">Trình độ B1 – B2 (học nghề, định cư &amp; công việc):</b> Chuyển sang video tốc độ tự nhiên, luyện{" "}
                <Link href="/ngu-phap/menh-de-phu-nebensaetze-va-dass-ob" className="font-semibold text-link underline-offset-2 hover:underline">
                  mệnh đề phụ
                </Link>
                ,{" "}
                <Link href="/ngu-phap/the-bi-dong-passiv" className="font-semibold text-link underline-offset-2 hover:underline">
                  thể bị động Passiv
                </Link>{" "}
                và mở rộng vốn diễn đạt tự nhiên qua bộ{" "}
                <Link href="/vocab/decks/aspekte-neu-b2" className="font-semibold text-link underline-offset-2 hover:underline">
                  Aspekte neu B2
                </Link>{" "}
                cùng{" "}
                <Link href="/vocab/decks/nomen-verb-verbindungen" className="font-semibold text-link underline-offset-2 hover:underline">
                  Nomen-Verb-Verbindungen
                </Link>
                . Nếu đang tìm khoá học có hỗ trợ chi phí từ nhà nước Đức, xem thêm{" "}
                <Link href="/cam-nang/deutschkurs-foerderung" className="font-semibold text-link underline-offset-2 hover:underline">
                  Cẩm nang Integrationskurs &amp; Berufssprachkurs
                </Link>
                .
              </p>
            </div>
          </div>
        </section>

        <section aria-labelledby="de-faq" className="flex flex-col gap-1">
          <h2 id="de-faq" className="section-title mb-1">
            Câu hỏi thường gặp
          </h2>
          <div className="flex flex-col">
            {DEUTSCH_FAQ.map((f) => (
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
      </article>
    </main>
  );
}
