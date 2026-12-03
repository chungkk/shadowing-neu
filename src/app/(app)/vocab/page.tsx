import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Check, ChevronDown, ChevronRight, ArrowRight, GraduationCap } from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasReviewIcon as Layers,
  ChristmasVocabIcon as Library,
} from "@/components/FestiveIcons";
import { getCurrentUser } from "@/lib/auth";
import { vocabOverview } from "@/lib/db";
import { deckCounts, deckMarks, getDeck, listDecks, type DeckSummary } from "@/lib/decks";
import DeckCover from "@/components/DeckCover";
import { LoginLink } from "@/components/auth/LoginDialog";
import Mascot from "@/components/Mascot";
import PageHeader from "@/components/PageHeader";
import { DecksSkeleton } from "@/components/Skeleton";
import { pageMeta } from "@/lib/page-meta";
import { JsonLd, breadcrumbLd, faqLd } from "@/lib/laixe/seo";
import { ButtonLink } from "@/components/ui/Button";

const VOCAB_FAQ = [
  {
    q: "Vì sao phải luôn học danh từ tiếng Đức kèm mạo từ der / die / das?",
    a: "Trong tiếng Đức, giống danh từ quyết định cách biến đổi mạo từ và đuôi tính từ ở cả 4 Cách (Nominativ, Akkusativ, Dativ, Genitiv). Nếu chỉ nhớ từ gốc mà quên giống, bạn sẽ rất khó nói và viết đúng ngữ pháp. Trên HalloVN, 3 giống được tô màu riêng biệt để tạo phản xạ thị giác ngay khi nhìn từ.",
  },
  {
    q: "Ôn tập lặp lại ngắt quãng (SRS) hoạt động như thế nào?",
    a: "Khi bạn đánh dấu đã thuộc hoặc trả lời đúng trong bài kiểm tra, hệ thống sẽ tự giãn dần khoảng cách nhắc ôn (ví dụ 1 ngày → 3 ngày → 7 ngày → 21 ngày). Từ nào trả lời sai sẽ quay lại sớm hơn, giúp bạn chỉ tập trung thời gian vào những từ thực sự hay quên.",
  },
  {
    q: "Nên bắt đầu từ bộ từ nào nếu mục tiêu là thi chứng chỉ hoặc đi làm ở Đức?",
    a: "Nếu mới bắt đầu hoặc ôn thi định cư, hãy học lần lượt Goethe A1 → A2 → B1. Nếu đang học lên B2 hoặc muốn diễn đạt tự nhiên hơn trong công việc, kết hợp Aspekte neu B2 và Nomen-Verb-Verbindungen. Người làm hoặc học nghề điều dưỡng nên học thêm bộ Wortschatz Pflege.",
  },
  {
    q: "Có thể lưu từ mới khi xem video tiếng Đức vào chung sổ từ không?",
    a: "Có. Mọi từ bạn chạm lưu từ phụ đề video ở mục Tiếng Đức đều nằm chung trong Sổ từ vựng cá nhân và được nhắc ôn theo cùng lịch SRS.",
  },
];

export const metadata: Metadata = pageMeta({
  title: "Từ vựng tiếng Đức Goethe A1, A2, B1 và B2 kèm nghĩa tiếng Việt",
  description:
    "Học từ vựng tiếng Đức theo bộ từ Goethe A1–B1, Aspekte neu B2, Nomen-Verb-Verbindungen và điều dưỡng: nghĩa tiếng Việt, phát âm, câu ví dụ, ôn ngắt quãng.",
  path: "/vocab",
});

function byCategory(decks: DeckSummary[]) {
  const groups = new Map<string, DeckSummary[]>();
  for (const d of decks) (groups.get(d.category) ?? groups.set(d.category, []).get(d.category)!).push(d);
  return [...groups];
}

async function DueBadgeMeta() {
  const user = await getCurrentUser();
  const due = user ? vocabOverview(user.id).due : 0;
  return due ? <span className="badge badge-coral tabular-nums">{due} từ đến hạn ôn</span> : null;
}

function VocabHero() {
  return (
    <PageHeader
      sec="de"
      icon={Library}
      mascot
      title="Kho từ vựng"
      sub="Học theo bộ từ chuẩn Goethe A1–B1, Aspekte neu B2 & chuyên ngành, lưu từ vào sổ cá nhân và ôn tập theo lịch lặp lại ngắt quãng (SRS)."
      meta={
        <Suspense>
          <DueBadgeMeta />
        </Suspense>
      }
    />
  );
}

function NotebookBanner({ notebook }: { notebook: { total: number; due: number } | null }) {
  const inner = (
    <>
      <span className="icon-bubble tint-sec size-10 sm:size-11">
        <BookOpen className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-foreground sm:text-base">Sổ từ vựng cá nhân</span>
        <span className="truncate text-xs text-muted sm:text-sm">
          {notebook
            ? [`${notebook.total} từ đã lưu`, notebook.due ? `${notebook.due} từ đến hạn ôn hôm nay` : "Không có từ quá hạn"].join(" · ")
            : "Đăng nhập để lưu từ khi học video và ôn tập theo lịch SRS"}
        </span>
      </span>
      {!notebook?.due && <ChevronRight className="size-4 shrink-0 text-muted" />}
    </>
  );
  const cls = "card card-link flex items-center gap-3 p-4";
  if (notebook?.due)
    return (
      <div className="card flex items-center gap-3 p-4 max-[440px]:flex-col max-[440px]:items-stretch">
        <Link href="/vocab/notebook" className="flex min-w-0 flex-1 items-center gap-3">
          {inner}
        </Link>
        <ButtonLink href="/vocab/notebook?review=1" variant="primary" className="shrink-0 max-[440px]:w-full">
          <Layers className="size-4" /> Ôn {notebook.due} từ
        </ButtonLink>
      </div>
    );
  return notebook ? (
    <Link href="/vocab/notebook" className={cls}>
      {inner}
    </Link>
  ) : (
    <LoginLink href="/login?next=/vocab" className={cls}>
      {inner}
    </LoginLink>
  );
}

function DeckCard({ deck, learned }: { deck: DeckSummary; learned: number | null }) {
  const done = learned !== null && learned >= deck.wordCount;
  return (
    <Link href={`/vocab/decks/${deck.slug}`} className="group card card-link flex flex-col gap-3 p-3">
      <DeckCover deck={deck} />
      <div className="flex flex-1 flex-col gap-2 px-0.5">
        <h3 className="line-clamp-2 min-h-[2.6em] text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-accent-text sm:text-[0.9375rem]">
          {deck.title}
        </h3>
        <div className="mt-auto flex items-center gap-1.5 text-xs font-medium text-muted">
          <Layers className="size-3.5" />
          <span className="flex-1 tabular-nums">{deck.wordCount} từ</span>
          {!!learned &&
            (done ? (
              <span className="badge badge-ok">
                <Check className="size-3" /> Xong
              </span>
            ) : (
              <span className="badge badge-accent tabular-nums">
                {learned}/{deck.wordCount}
              </span>
            ))}
        </div>
        {!!learned && !done && (
          <div className="progress h-1.5">
            <div className="progress-bar" style={{ width: `${(learned * 100) / deck.wordCount}%` }} />
          </div>
        )}
      </div>
    </Link>
  );
}

async function Notebook() {
  const user = await getCurrentUser();
  const o = user ? vocabOverview(user.id) : null;
  return <NotebookBanner notebook={o && { total: o.total, due: o.due }} />;
}

async function Decks() {
  const user = await getCurrentUser();
  const o = user ? vocabOverview(user.id) : null;
  const decks = listDecks();
  const marks = deckMarks(user?.id ?? null);
  const learnedOf = (d: DeckSummary) => (o ? deckCounts(getDeck(d.slug)!, marks).learned : null);
  return (
    <>
      {byCategory(decks).map(([title, list]) => (
        <section key={title} className="flex flex-col gap-3.5">
          <h2 className="section-title flex items-center gap-2">
            {title}
            <span className="badge badge-muted font-sans tabular-nums">{list.length}</span>
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {list.map((d) => (
              <DeckCard key={d.slug} deck={d} learned={learnedOf(d)} />
            ))}
          </div>
        </section>
      ))}
      {!decks.length && (
        <div className="card empty">
          <Mascot className="size-20 opacity-90" />
          <p className="text-base font-semibold text-foreground">Chưa có bộ từ nào.</p>
          <p className="text-sm text-muted">Bộ từ mới sẽ hiện ở đây ngay khi được đăng.</p>
        </div>
      )}
    </>
  );
}

export default function VocabPage() {
  return (
    <main className="page gap-7" data-sec="de">
      <JsonLd data={[faqLd(VOCAB_FAQ), breadcrumbLd([["Kho từ vựng", "/vocab"]])]} />
      <div className="flex flex-col gap-4">
        <VocabHero />
        <Suspense fallback={<div className="skeleton min-h-20 rounded-panel" />}>
          <Notebook />
        </Suspense>
      </div>
      <Suspense fallback={<DecksSkeleton />}>
        <Decks />
      </Suspense>

      {/* Cẩm nang học từ vựng tiếng Đức hiệu quả */}
      <article aria-labelledby="vocab-guide-title" className="flex flex-col gap-6 border-t border-line pt-8">
        <section className="card flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <h2 id="vocab-guide-title" className="section-title">
              3 nguyên tắc học từ vựng tiếng Đức nhớ lâu, không quên giống
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Học thuộc danh sách từ đơn lẻ dễ rơi vào cảnh nhìn thì quen nhưng lúc nói lại không biết dùng mạo từ hay đặt câu ra sao. Các bộ từ trên HalloVN được thiết kế theo 3 nguyên tắc cốt lõi:
            </p>
          </div>

          <ol className="grid gap-4 md:grid-cols-3">
            <li className="surface flex flex-col gap-1.5 p-4">
              <span className="font-mono text-xs font-bold text-accent-text">01 · Gắn màu der / die / das</span>
              <h3 className="text-sm font-bold text-foreground">Học danh từ kèm giống &amp; số nhiều</h3>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Luôn đọc to trọn cụm gồm mạo từ và danh từ (ví dụ <i>der Termin, die Termine</i>) thay vì chỉ đọc <i>Termin</i>. Kết hợp bài{" "}
                <Link href="/ngu-phap/danh-tu-va-giong-der-die-das" className="font-semibold text-link hover:underline">
                  mẹo đoán 75% giống danh từ
                </Link>{" "}
                để giảm hẳn gánh nặng ghi nhớ.
              </p>
            </li>
            <li className="surface flex flex-col gap-1.5 p-4">
              <span className="font-mono text-xs font-bold text-accent-text">02 · Học theo cụm &amp; câu ví dụ</span>
              <h3 className="text-sm font-bold text-foreground">Biết cách dùng thật trong ngữ cảnh</h3>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Nhiều động từ tiếng Đức đi cố định với một danh từ hoặc giới từ (như trong bộ{" "}
                <Link href="/vocab/decks/nomen-verb-verbindungen" className="font-semibold text-link hover:underline">
                  Nomen-Verb-Verbindungen
                </Link>
                ). Chế độ <b>Điền câu</b> giúp bạn nhớ luôn cấu trúc đi kèm chứ không chỉ nhớ nghĩa rời.
              </p>
            </li>
            <li className="surface flex flex-col gap-1.5 p-4">
              <span className="font-mono text-xs font-bold text-accent-text">03 · Lặp lại ngắt quãng (SRS)</span>
              <h3 className="text-sm font-bold text-foreground">Ôn ít phút mỗi ngày đúng điểm sắp quên</h3>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Mỗi ngày chỉ cần học 10–15 từ mới và xử lý hết các từ đến hạn trong Sổ từ cá nhân. Cách ôn đều giúp chuyển từ vựng sang trí nhớ dài hạn mà không phải cày lại từ đầu.
              </p>
            </li>
          </ol>

          <Link href="/ngu-phap" className="surface card-link flex items-center gap-3 p-3.5">
            <span className="icon-bubble tint-accent size-9 shrink-0">
              <GraduationCap className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Kết hợp học Ngữ pháp tiếng Đức A1–B2</span>
              <span className="block text-xs text-muted">58 bài giải thích 4 Cách, chia động từ, giới từ &amp; trật tự câu bằng tiếng Việt</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
          </Link>
        </section>

        <section aria-labelledby="vocab-faq" className="flex flex-col gap-1">
          <h2 id="vocab-faq" className="section-title mb-1">
            Câu hỏi thường gặp
          </h2>
          <div className="flex flex-col">
            {VOCAB_FAQ.map((f) => (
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
