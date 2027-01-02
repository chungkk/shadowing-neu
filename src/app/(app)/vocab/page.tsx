import { cache, Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { RowCardSkeleton } from "@/components/Skeleton";
import {
  ArrowRight,
  Check,
  ChevronRight,
  MessageSquareQuote,
} from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasReviewIcon as Layers,
} from "@/components/FestiveIcons";
import { getCurrentUser } from "@/lib/auth";
import { listStarred, vocabCounts } from "@/lib/db";
import { deckLearned, getDeck, listDecks, type DeckSummary } from "@/lib/decks";
import { DAILY_DUE_LIMIT, DAILY_FRESH_LIMIT } from "@/lib/srs";
import LevelBadge from "@/components/LevelBadge";
import { LoginLink } from "@/components/auth/LoginDialog";
import InfoList from "@/components/InfoList";
import PageHeader from "@/components/PageHeader";
import VocabQuickSearch from "@/components/vocab/VocabQuickSearch";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = pageMeta({
  title: "Kho từ vựng tiếng Đức A1–C1 (Goethe, B2–C1 & SRS)",
  description:
    "Học 17.000+ từ vựng tiếng Đức A1–C1 kèm nghĩa tiếng Việt, phát âm, der/die/das và ôn SRS: trọn bộ Goethe A1–B1, Aspekte B2–C1, Werkstatt C1 và điều dưỡng.",
  path: "/vocab",
});

const VOCAB_FAQ = [
  {
    q: "Vì sao phải học danh từ kèm der / die / das?",
    a: "Giống danh từ quyết định cách chia mạo từ và đuôi tính từ ở cả 4 Cách. Trên HalloVN mỗi giống có một màu riêng để bạn nhìn là nhớ.",
  },
  {
    q: "Bộ từ Goethe A1, A2, B1 có đủ để ôn thi Goethe-Zertifikat không?",
    a: "Đủ phần từ vựng. Ba bộ bám sát danh mục Wortliste chính thức của Goethe-Institut và chia thành 20–21 chủ đề.",
  },
  {
    q: "Lịch ôn lặp lại ngắt quãng (SRS) hoạt động thế nào?",
    a: "Từ nào bạn trả lời đúng thì lần ôn sau cách xa dần, từ nào sai thì quay lại sớm. Nhờ vậy bạn chỉ dành thời gian cho từ hay quên.",
  },
  {
    q: "Khi nào nên học Aspekte neu, Werkstatt C1 và Nomen-Verb-Verbindungen?",
    a: "Khi đã có nền B1 và muốn thi B2–C1, học đại học hoặc làm việc chuyên môn. Nomen-Verb-Verbindungen là các cụm cố định như eine Entscheidung treffen.",
  },
  {
    q: "Làm ngành điều dưỡng (Pflege) thì bắt đầu từ đâu?",
    a: "Học song song Goethe A2–B1 và bộ Wortschatz Deutsch Pflege: cơ thể, bệnh lý, thuốc, giao tiếp với bệnh nhân.",
  },
];

/** Phần giải thích có liên kết (không đưa vào FAQ JSON-LD vì là JSX) */
const GUIDE: { q: string; a: ReactNode }[] = [
  {
    q: "Nhìn đuôi từ để đoán der / die / das?",
    a: (
      <>
        <b className="text-link">der</b>: -ig, -ling, -ismus, -or, -ant. <b className="text-coral-text">die</b>: -ung, -heit, -keit, -schaft, -tion, -tät, -ik.{" "}
        <b className="text-ok-text">das</b>: -chen, -lein, -ment, -um, -ma. Xem thêm <Link href="/ngu-phap/danh-tu-va-giong-der-die-das" className="font-semibold text-accent-text underline-offset-4 hover:underline">
          mẹo đoán giống danh từ
        </Link>
        .
      </>
    ),
  },
];

/** Bộ từ dùng để làm gì (một dòng trên thẻ) */
const DECK_GOAL: Record<string, string> = {
  "goethe-a1": "Thi Start Deutsch 1, đoàn tụ gia đình",
  "goethe-a2": "Giao tiếp hằng ngày ở Đức",
  "goethe-b1": "Định cư, học nghề",
  "aspekte-neu-b2": "Thi B2, công việc chuyên môn",
  "aspekte-neu-c1": "Học đại học, viết luận",
  "werkstatt-c1": "Thi Goethe-Zertifikat C1",
  "nomen-verb-verbindungen": "Cụm cố định B2–C1",
  "wortschatz-pflege": "Học nghề và làm điều dưỡng",
};

const GOETHE_SLUGS = ["goethe-a1", "goethe-a2", "goethe-b1"] as const;
const ACADEMIC_SLUGS = ["aspekte-neu-b2", "aspekte-neu-c1", "werkstatt-c1"] as const;
const PRACTICAL_SLUGS = ["nomen-verb-verbindungen", "wortschatz-pflege"] as const;

const getVocabCounts = cache((userId: number) => vocabCounts(userId));
const getDeckLearned = cache((userId: number) => deckLearned(userId));

async function DeckProgress({ slug, wordCount }: { slug: string; wordCount: number }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text">
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </span>
    );
  }
  const deck = getDeck(slug);
  if (!deck) return null;
  const learnedKeys = getDeckLearned(user.id).get(slug);
  const learned = learnedKeys ? deck.words.filter((w) => learnedKeys.has(w.key)).length : 0;
  if (!learned) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text">
        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </span>
    );
  }
  const done = learned >= wordCount;
  return done ? (
    <span className="badge badge-ok">
      <Check className="size-3" aria-hidden /> Đã thuộc hết
    </span>
  ) : (
    <span className="badge badge-accent tabular-nums">
      {learned.toLocaleString("vi-VN")}/{wordCount.toLocaleString("vi-VN")}
    </span>
  );
}

type NotebookStats = { total: number; due: number; fresh: number };

function NotebookBanner({ notebook }: { notebook: NotebookStats | null }) {
  const action = notebook
    ? notebook.due > 0
      ? {
          href: "/vocab/notebook?review=due",
          label: `Ôn ${Math.min(notebook.due, DAILY_DUE_LIMIT).toLocaleString("vi-VN")} từ ngay`,
        }
      : notebook.fresh > 0
        ? {
            href: "/vocab/notebook?review=1",
            label: `Ôn ${Math.min(notebook.fresh, DAILY_FRESH_LIMIT).toLocaleString("vi-VN")} từ mới`,
          }
        : null
    : null;

  const subtitle = !notebook ? (
    "Đăng nhập để lưu từ và ôn theo lịch"
  ) : notebook.total === 0 ? (
    "Chưa có từ nào. Lưu từ khi học để ôn theo lịch."
  ) : (
    <>
      <span>{notebook.total.toLocaleString("vi-VN")} từ đã lưu</span>
      <span aria-hidden> · </span>
      {notebook.due > 0 ? (
        <span className="font-medium text-accent-text">{notebook.due.toLocaleString("vi-VN")} từ đến hạn ôn hôm nay</span>
      ) : notebook.fresh > 0 ? (
        <span className="font-medium text-foreground">{notebook.fresh.toLocaleString("vi-VN")} từ mới chưa ôn</span>
      ) : (
        <span>Hôm nay đã ôn xong</span>
      )}
    </>
  );

  const inner = (
    <>
      <span className="icon-bubble tint-sec size-10 sm:size-11">
        <BookOpen className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-foreground transition-colors group-hover:text-accent-text sm:text-base">
          Sổ từ của bạn
        </span>
        <span className="line-clamp-2 text-xs leading-snug text-muted tabular-nums sm:text-sm">{subtitle}</span>
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none"
        aria-hidden
      />
    </>
  );

  const cls = "group card card-link flex items-center gap-3 p-4";
  if (action) {
    return (
      <div className="card flex items-center gap-3 p-4 max-sm:flex-col max-sm:items-stretch">
        <Link
          href="/vocab/notebook"
          className="group -m-1.5 flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1.5 transition-colors hover:bg-card-2/70"
        >
          {inner}
        </Link>
        <ButtonLink href={action.href} variant="primary" className="shrink-0 tabular-nums max-sm:w-full">
          <Layers className="size-4" /> {action.label}
        </ButtonLink>
      </div>
    );
  }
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

/** Câu ⭐ đã lưu từ bài học → luyện tự đặt câu theo mẫu, AI chấm (chỉ hiện khi đã đăng nhập) */
async function SentencesLink() {
  const user = await getCurrentUser();
  if (!user) return null;
  const n = listStarred(user.id).length;
  return (
    <Link href="/vocab/sentences" className="group card card-link flex items-center gap-3 p-4">
      <span className="icon-bubble tint-sec size-10 sm:size-11">
        <MessageSquareQuote className="size-5" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-semibold text-foreground transition-colors group-hover:text-accent-text sm:text-base">
          Câu đã lưu
        </span>
        <span className="line-clamp-2 text-xs leading-snug text-muted tabular-nums sm:text-sm">
          {n ? `${n.toLocaleString("vi-VN")} câu · luyện đặt câu, AI chấm` : "Bấm ⭐ cạnh câu hay khi học để lưu"}
        </span>
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none"
        aria-hidden
      />
    </Link>
  );
}

async function Notebook() {
  const user = await getCurrentUser();
  return <NotebookBanner notebook={user ? getVocabCounts(user.id) : null} />;
}

function DeckCard({ deck }: { deck: DeckSummary }) {
  return (
    <Link href={`/vocab/decks/${deck.slug}`} className="group card card-link flex h-full flex-col gap-3.5 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-display text-lg leading-snug font-bold tracking-[-0.015em] text-foreground transition-colors group-hover:text-accent-text">
          {deck.title}
        </h3>
        {deck.level && <LevelBadge level={deck.level} />}
      </div>
      <p className="text-sm leading-relaxed text-muted">{DECK_GOAL[deck.slug] ?? deck.description}</p>

      {/* Chân thẻ: số từ · số chủ đề + tiến độ người học (stream nhẹ không giật khung) */}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className="flex items-center gap-2 text-xs font-medium text-muted tabular-nums">
          <span>
            {deck.wordCount.toLocaleString("vi-VN")} từ
          </span>
        </span>
        <Suspense
          fallback={
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text">
              <ArrowRight className="size-4" aria-hidden />
            </span>
          }
        >
          <DeckProgress slug={deck.slug} wordCount={deck.wordCount} />
        </Suspense>
      </div>
    </Link>
  );
}

export default function VocabPage() {
  const summaries = listDecks();
  const bySlug = new Map(summaries.map((d) => [d.slug, d]));

  const totalWords = summaries.reduce((n, s) => n + s.wordCount, 0);

  const goetheDecks = GOETHE_SLUGS.map((slug) => bySlug.get(slug)).filter((d): d is DeckSummary => !!d);
  const academicDecks = ACADEMIC_SLUGS.map((slug) => bySlug.get(slug)).filter((d): d is DeckSummary => !!d);
  const practicalDecks = PRACTICAL_SLUGS.map((slug) => bySlug.get(slug)).filter((d): d is DeckSummary => !!d);
  const extraDecks = summaries.filter(
    (d) =>
      !(GOETHE_SLUGS as readonly string[]).includes(d.slug) &&
      !(ACADEMIC_SLUGS as readonly string[]).includes(d.slug) &&
      !(PRACTICAL_SLUGS as readonly string[]).includes(d.slug),
  );

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Kho từ vựng tiếng Đức A1–C1 & Chuyên ngành",
        description: `Hệ thống ${totalWords.toLocaleString("vi-VN")} từ vựng tiếng Đức kèm nghĩa tiếng Việt, phát âm, giống der/die/das và ôn lặp lại ngắt quãng (SRS).`,
        url: `${SITE_URL}/vocab`,
        inLanguage: ["vi", "de"],
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: summaries.length,
          itemListElement: summaries.map((d, i) => ({
            "@type": "ListItem",
            position: i + 1,
            item: {
              "@type": "LearningResource",
              name: d.title,
              description: d.description,
              url: `${SITE_URL}/vocab/decks/${d.slug}`,
              educationalLevel: d.level || undefined,
              inLanguage: ["de", "vi"],
              isAccessibleForFree: true,
              provider: { "@id": ORGANIZATION_ID },
            },
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Kho từ vựng tiếng Đức", item: `${SITE_URL}/vocab` },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: VOCAB_FAQ.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };

  return (
    <main className="page gap-7 md:gap-9" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />

      {/* ── Đầu trang + Dải 4 chỉ số thật ── */}
      <div className="flex flex-col gap-4">
        <PageHeader
          sec="de"
          title="Kho từ vựng tiếng Đức A1–C1"
          sub={`${totalWords.toLocaleString("vi-VN")} từ kèm nghĩa tiếng Việt, phát âm và lịch ôn.`}
        />

        {/* Sổ từ cá nhân SRS */}
        <Suspense fallback={<RowCardSkeleton icon />}>
          <Notebook />
          <SentencesLink />
        </Suspense>

        {/* Tra cứu tức thì toàn bộ mục từ */}
        <VocabQuickSearch />
      </div>

      {/* ── Nhóm 1: Lộ trình chuẩn Goethe-Institut (A1 → B1) — 3 cột cân đối ── */}
      {goetheDecks.length > 0 && (
        <section aria-labelledby="sec-goethe" className="flex flex-col gap-3.5">
          <h2 id="sec-goethe" className="section-title">
            Goethe A1 – B1
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {goetheDecks.map((d) => (
              <DeckCard key={d.slug} deck={d} />
            ))}
          </div>
        </section>
      )}

      {/* ── Nhóm 2: Giáo trình học thuật & Luyện thi B2–C1 — 3 cột cân đối ── */}
      {academicDecks.length > 0 && (
        <section aria-labelledby="sec-academic" className="flex flex-col gap-3.5">
          <h2 id="sec-academic" className="section-title">
            Luyện thi B2 – C1
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {academicDecks.map((d) => (
              <DeckCard key={d.slug} deck={d} />
            ))}
          </div>
        </section>
      )}

      {/* ── Nhóm 3: Cụm từ cố định & Tiếng Đức chuyên ngành — 2 cột cân đối ── */}
      {(practicalDecks.length > 0 || extraDecks.length > 0) && (
        <section aria-labelledby="sec-practical" className="flex flex-col gap-3.5">
          <h2 id="sec-practical" className="section-title">
            Cụm từ &amp; chuyên ngành
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {[...practicalDecks, ...extraDecks].map((d) => (
              <DeckCard key={d.slug} deck={d} />
            ))}
          </div>
        </section>
      )}

      <InfoList id="vocab-faq" items={[...VOCAB_FAQ, ...GUIDE]} />
    </main>
  );
}
