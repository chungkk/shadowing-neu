import { cache, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  Check,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  HeartPulse,
  Languages,
  MessageSquareQuote,
  Sparkles,
} from "lucide-react";
import {
  ChristmasBookIcon as BookOpen,
  ChristmasReviewIcon as Layers,
  ChristmasVocabIcon as Library,
} from "@/components/FestiveIcons";
import { getCurrentUser } from "@/lib/auth";
import { listStarred, vocabCounts } from "@/lib/db";
import { deckLearned, getDeck, listDecks, type Deck, type DeckSummary, type DeckWord } from "@/lib/decks";
import { DAILY_DUE_LIMIT, DAILY_FRESH_LIMIT } from "@/lib/srs";
import LevelBadge from "@/components/LevelBadge";
import { LoginLink } from "@/components/auth/LoginDialog";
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
    q: "Vì sao phải luôn học danh từ tiếng Đức kèm mạo từ der / die / das?",
    a: "Trong tiếng Đức, giống danh từ quyết định cách biến đổi mạo từ và đuôi tính từ ở cả 4 Cách (Nominativ, Akkusativ, Dativ, Genitiv). Nếu chỉ nhớ từ gốc mà quên giống, bạn sẽ rất khó nói và viết đúng ngữ pháp. Trên HalloVN, 3 giống được tô màu riêng biệt (der xanh lam · die cam · das xanh lá) để tạo phản xạ thị giác ngay khi nhìn từ.",
  },
  {
    q: "Bộ từ Goethe A1, A2, B1 trên HalloVN có đủ để ôn thi chứng chỉ Goethe-Zertifikat không?",
    a: "Có. Ba bộ Goethe A1 (684 từ), Goethe A2 (1.447 từ) và Goethe B1 (3.102 từ) bám sát danh mục Wortliste chính thức của Goethe-Institut, chia thành 20–21 chủ đề đời sống quen thuộc để bạn ôn trọn vẹn trước kỳ thi chứng chỉ hoặc hồ sơ định cư, học nghề tại Đức.",
  },
  {
    q: "Ôn tập lặp lại ngắt quãng (SRS) hoạt động như thế nào?",
    a: "Khi bạn đánh dấu đã thuộc hoặc trả lời đúng trong bài kiểm tra (Trắc nghiệm, Điền câu, Gõ chính tả), hệ thống tự giãn dần khoảng cách nhắc ôn (ví dụ 1 ngày → 3 ngày → 7 ngày → 14 ngày). Từ nào trả lời sai sẽ quay lại sớm hơn, giúp bạn chỉ tập trung thời gian vào những từ thực sự hay quên.",
  },
  {
    q: "Nên học Aspekte neu B2 & C1, Werkstatt C1 và Nomen-Verb-Verbindungen vào giai đoạn nào?",
    a: "Khi bạn đã có nền B1 và muốn thi B2–C1 hoặc học đại học, làm việc chuyên môn tại Đức. Aspekte neu B2 và Aspekte neu C1 cung cấp vốn từ theo 10 chương học thuật – xã hội, Werkstatt C1 luyện từ vựng đọc hiểu theo 10 đề Goethe C1, còn Nomen-Verb-Verbindungen (2.491 cụm như eine Entscheidung treffen, in Frage kommen) giúp câu nói và bài viết tiếng Đức tự nhiên như người bản xứ.",
  },
  {
    q: "Người học nghề hoặc làm ngành điều dưỡng (Pflege) nên bắt đầu từ đâu?",
    a: "Bên cạnh bộ Goethe A2–B1 nền tảng, bạn nên luyện song song bộ Wortschatz Deutsch Pflege (1.208 từ chuyên ngành cơ thể, bệnh lý, thuốc men, giao tiếp với bệnh nhân) và thực hành nghe hội thoại thực tế tại mục Tiếng Đức.",
  },
  {
    q: "Có thể lưu từ mới khi xem video tiếng Đức vào chung sổ từ không?",
    a: "Có. Mọi từ bạn chạm lưu từ phụ đề video ở mục Tiếng Đức đều nằm chung trong Sổ từ vựng cá nhân và được nhắc ôn theo cùng lịch SRS với các bộ từ vựng này.",
  },
];

const DECK_META: Record<
  string,
  {
    badge: string;
    goal: string;
    targetAudience: string;
    icon: "goethe" | "aspekte" | "c1" | "nv" | "pflege";
  }
> = {
  "goethe-a1": {
    badge: "Wortliste Goethe",
    goal: "Thi Start Deutsch 1 · Đoàn tụ gia đình",
    targetAudience: "Người mới bắt đầu, cần nền tảng chào hỏi, mua sắm, đặt lịch hẹn",
    icon: "goethe",
  },
  "goethe-a2": {
    badge: "Wortliste Goethe",
    goal: "Giao tiếp sinh hoạt · Đời sống tại Đức",
    targetAudience: "Người đã qua A1, mở rộng hội thoại nhà ở, công việc, đi khám bệnh",
    icon: "goethe",
  },
  "goethe-b1": {
    badge: "Wortliste Goethe",
    goal: "Thi chứng chỉ B1 · Định cư & Học nghề",
    targetAudience: "Mốc tiếng Đức bắt buộc cho Ausbildung, vĩnh trú và nhập tịch Đức",
    icon: "goethe",
  },
  "aspekte-neu-b2": {
    badge: "Giáo trình Klett",
    goal: "Thi B2 · Đại học & Công việc chuyên môn",
    targetAudience: "Người học lên B2 theo 10 chương chủ đề xã hội, kinh tế, công việc",
    icon: "aspekte",
  },
  "aspekte-neu-c1": {
    badge: "Giáo trình Klett",
    goal: "Học thuật C1 · Đại học & Viết luận",
    targetAudience: "Từ vựng nâng cao theo 10 chương giáo trình Aspekte neu C1 kèm cụm mẫu trong sách",
    icon: "aspekte",
  },
  "werkstatt-c1": {
    badge: "Luyện thi Goethe C1",
    goal: "Thi Goethe-Zertifikat C1 · Đại học & Học thuật",
    targetAudience: "Từ vựng học thuật, báo chí, khoa học theo 10 đề đọc hiểu Werkstatt C1",
    icon: "c1",
  },
  "nomen-verb-verbindungen": {
    badge: "Cụm danh – động từ",
    goal: "Diễn đạt tự nhiên B2–C1 · Viết & Nói hay",
    targetAudience: "Luyện cụm cố định chuẩn Đức như eine Entscheidung treffen, Bescheid geben",
    icon: "nv",
  },
  "wortschatz-pflege": {
    badge: "Chuyên ngành Y – Điều dưỡng",
    goal: "Học nghề & làm Pflegefachkraft tại Đức",
    targetAudience: "Từ vựng cơ thể, bệnh lý, thuốc, chăm sóc và giao tiếp viện dưỡng lão/bệnh viện",
    icon: "pflege",
  },
};

const GENDER_TEXT: Record<"der" | "die" | "das", string> = {
  der: "text-link",
  die: "text-coral-text",
  das: "text-ok-text",
};

const GOETHE_SLUGS = ["goethe-a1", "goethe-a2", "goethe-b1"] as const;
const ACADEMIC_SLUGS = ["aspekte-neu-b2", "aspekte-neu-c1", "werkstatt-c1"] as const;
const PRACTICAL_SLUGS = ["nomen-verb-verbindungen", "wortschatz-pflege"] as const;

/** Trích 3 từ mẫu tiêu biểu cố định trên server (ưu tiên danh từ có der/die/das đẹp hoặc cụm ngắn rõ nghĩa) */
function pickSampleWords(deck: Deck): DeckWord[] {
  const withArticle = deck.words.filter(
    (w) => (w.gender === "der" || w.gender === "die" || w.gender === "das") && w.word.length >= 4 && w.word.length <= 18 && w.meaning.length <= 36,
  );
  const pool = withArticle.length >= 3 ? withArticle : deck.words.filter((w) => w.word.length <= 28 && w.meaning.length <= 42);
  if (pool.length <= 3) return pool;
  // Chọn 3 vị trí trải đều (đầu · giữa · cuối) để tránh lặp chữ cái A liên tục
  const step = Math.floor(pool.length / 3);
  return [pool[0], pool[step], pool[step * 2]];
}

function DeckIcon({ kind }: { kind: "goethe" | "aspekte" | "c1" | "nv" | "pflege" }) {
  if (kind === "pflege") return <HeartPulse className="size-4" aria-hidden />;
  if (kind === "nv") return <MessageSquareQuote className="size-4" aria-hidden />;
  if (kind === "c1") return <GraduationCap className="size-4" aria-hidden />;
  if (kind === "aspekte") return <Sparkles className="size-4" aria-hidden />;
  return <Award className="size-4" aria-hidden />;
}

const getVocabCounts = cache((userId: number) => vocabCounts(userId));
const getDeckLearned = cache((userId: number) => deckLearned(userId));

async function DeckProgress({ slug, wordCount }: { slug: string; wordCount: number }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text">
        Bắt đầu học <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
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
        Bắt đầu học <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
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
    "Đăng nhập miễn phí để lưu từ từ video/bộ từ và ôn tự động theo lịch lặp lại ngắt quãng"
  ) : notebook.total === 0 ? (
    "Chưa có từ nào · Lưu từ khi học video hoặc bộ từ để ôn theo lịch SRS"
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
          Sổ từ vựng cá nhân &amp; Ôn tập SRS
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
          Câu đã lưu &amp; Luyện đặt câu
        </span>
        <span className="line-clamp-2 text-xs leading-snug text-muted tabular-nums sm:text-sm">
          {n ? `${n.toLocaleString("vi-VN")} câu ⭐ · tự đặt câu theo mẫu, AI chấm và sửa lỗi` : "Bấm ⭐ cạnh câu hay khi học Shadowing để luyện đặt câu theo mẫu"}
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

function DeckCard({ deck, samples }: { deck: DeckSummary; samples: DeckWord[] }) {
  const meta = DECK_META[deck.slug] ?? {
    badge: deck.category,
    goal: "",
    targetAudience: "",
    icon: "goethe" as const,
  };

  return (
    <Link href={`/vocab/decks/${deck.slug}`} className="group card card-link flex h-full flex-col gap-3.5 p-4 sm:p-5">
      {/* Header: icon + phân loại + nhãn trình độ */}
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-2">
          <span className="icon-bubble tint-sec size-8 shrink-0">
            <DeckIcon kind={meta.icon} />
          </span>
          <span className="truncate text-xs font-semibold text-muted">{meta.badge}</span>
        </span>
        {deck.level && <LevelBadge level={deck.level} />}
      </div>

      {/* Tên bộ & mô tả */}
      <div className="flex flex-col gap-1.5">
        <h3 className="font-display text-lg leading-snug font-bold tracking-[-0.015em] text-foreground transition-colors group-hover:text-accent-text">
          {deck.title}
        </h3>
        <p className="line-clamp-2 text-xs leading-relaxed text-muted sm:text-[13px]">
          {deck.description || meta.targetAudience}
        </p>
      </div>

      {/* 3 từ mẫu thật trích từ bộ (render sẵn trên SSR) */}
      {samples.length > 0 && (
        <ul className="surface flex flex-col divide-y divide-line px-3 py-1 text-xs">
          {samples.map((w) => {
            const art = w.gender === "der" || w.gender === "die" || w.gender === "das" ? w.gender : null;
            return (
              <li key={w.key} className="flex items-baseline justify-between gap-2 py-1.5">
                <span lang="de" className="truncate font-semibold text-foreground">
                  {art && <span className={`mr-1 font-bold ${GENDER_TEXT[art]}`}>{art}</span>}
                  {w.word}
                </span>
                <span className="truncate text-right text-muted">{w.meaning}</span>
              </li>
            );
          })}
        </ul>
      )}

      {/* Chân thẻ: số từ · số chủ đề + tiến độ người học (stream nhẹ không giật khung) */}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
        <span className="flex items-center gap-2 text-xs font-medium text-muted tabular-nums">
          <span className="inline-flex items-center gap-1">
            <Layers className="size-3.5" aria-hidden />
            {deck.wordCount.toLocaleString("vi-VN")} từ
          </span>
          {deck.topicCount > 0 && (
            <>
              <span aria-hidden>·</span>
              <span>{deck.topicCount} chủ đề</span>
            </>
          )}
        </span>
        <Suspense
          fallback={
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent-text">
              Bắt đầu học <ArrowRight className="size-3.5" aria-hidden />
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

  // Thống kê thật từ toàn bộ các bộ từ (tĩnh, tính sẵn lúc render)
  let totalWords = 0;
  let totalTopics = 0;
  let totalNouns = 0;
  const sampleMap = new Map<string, DeckWord[]>();

  for (const s of summaries) {
    totalWords += s.wordCount;
    totalTopics += s.topicCount;
    const full = getDeck(s.slug);
    if (full) {
      sampleMap.set(s.slug, pickSampleWords(full));
      for (const w of full.words) {
        if (w.gender === "der" || w.gender === "die" || w.gender === "das") totalNouns++;
      }
    }
  }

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
          icon={Library}
          mascot
          title="Kho từ vựng tiếng Đức A1–C1"
          sub="Học trọn bộ Wortliste Goethe A1–B1, Aspekte neu B2 & C1, Werkstatt C1, cụm danh–động từ cố định và từ vựng điều dưỡng — có nghĩa tiếng Việt, tô màu der/die/das, phát âm chuẩn và ôn ngắt quãng SRS."
          meta={
            <>
              <span className="badge border border-line bg-sidebar font-semibold text-foreground tabular-nums">
                {totalWords.toLocaleString("vi-VN")} mục từ
              </span>
              <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text">Miễn phí</span>
            </>
          }
        >
          <ul className="grid grid-cols-2 gap-2.5 pt-1 sm:grid-cols-4">
            <li className="surface flex flex-col gap-0.5 px-3.5 py-2.5">
              <span className="font-display text-lg font-bold text-foreground tabular-nums">
                {totalWords.toLocaleString("vi-VN")}
              </span>
              <span className="text-xs text-muted">Mục từ &amp; cụm từ</span>
            </li>
            <li className="surface flex flex-col gap-0.5 px-3.5 py-2.5">
              <span className="font-display text-lg font-bold text-foreground tabular-nums">{summaries.length} bộ</span>
              <span className="text-xs text-muted">Giáo trình chuẩn Đức</span>
            </li>
            <li className="surface flex flex-col gap-0.5 px-3.5 py-2.5">
              <span className="font-display text-lg font-bold text-foreground tabular-nums">{totalTopics}</span>
              <span className="text-xs text-muted">Chủ đề phân nhóm</span>
            </li>
            <li className="surface flex flex-col gap-0.5 px-3.5 py-2.5">
              <span className="font-display text-lg font-bold text-foreground tabular-nums">
                {totalNouns.toLocaleString("vi-VN")}
              </span>
              <span className="text-xs text-muted">Danh từ kèm der/die/das</span>
            </li>
          </ul>
        </PageHeader>

        {/* Sổ từ cá nhân SRS */}
        <Suspense fallback={<div className="skeleton min-h-20 rounded-panel" />}>
          <Notebook />
          <SentencesLink />
        </Suspense>

        {/* Tra cứu tức thì toàn bộ mục từ */}
        <VocabQuickSearch totalWords={totalWords} />
      </div>

      {/* ── Nhóm 1: Lộ trình chuẩn Goethe-Institut (A1 → B1) — 3 cột cân đối ── */}
      {goetheDecks.length > 0 && (
        <section aria-labelledby="sec-goethe" className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="sec-goethe" className="section-title">
                Lộ trình chuẩn Goethe-Institut (A1 – B1)
              </h2>
              <span className="badge badge-muted font-sans tabular-nums">{goetheDecks.length} bộ</span>
            </div>
            <p className="text-sm text-muted">
              Danh mục từ vựng chính thức (<i>Wortliste</i>) cho kỳ thi Start Deutsch 1 (A1), Goethe A2 và Goethe-Zertifikat B1 — nền tảng cho giao tiếp, học nghề và định cư tại Đức.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {goetheDecks.map((d) => (
              <DeckCard key={d.slug} deck={d} samples={sampleMap.get(d.slug) ?? []} />
            ))}
          </div>
        </section>
      )}

      {/* ── Nhóm 2: Giáo trình học thuật & Luyện thi B2–C1 — 3 cột cân đối ── */}
      {academicDecks.length > 0 && (
        <section aria-labelledby="sec-academic" className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="sec-academic" className="section-title">
                Giáo trình học thuật &amp; Luyện thi B2 – C1
              </h2>
              <span className="badge badge-muted font-sans tabular-nums">{academicDecks.length} bộ</span>
            </div>
            <p className="text-sm text-muted">
              Mở rộng vốn từ học thuật, báo chí và khoa học cho kỳ thi B2–C1, học đại học và làm việc chuyên môn tại Đức.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {academicDecks.map((d) => (
              <DeckCard key={d.slug} deck={d} samples={sampleMap.get(d.slug) ?? []} />
            ))}
          </div>
        </section>
      )}

      {/* ── Nhóm 3: Cụm từ cố định & Tiếng Đức chuyên ngành — 2 cột cân đối ── */}
      {(practicalDecks.length > 0 || extraDecks.length > 0) && (
        <section aria-labelledby="sec-practical" className="flex flex-col gap-3.5">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="sec-practical" className="section-title">
                Cụm từ cố định &amp; Tiếng Đức chuyên ngành
              </h2>
              <span className="badge badge-muted font-sans tabular-nums">
                {practicalDecks.length + extraDecks.length} bộ
              </span>
            </div>
            <p className="text-sm text-muted">
              Luyện cụm danh–động từ cố định chuẩn người bản xứ và vốn từ chuyên ngành điều dưỡng (<i>Pflege</i>).
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[...practicalDecks, ...extraDecks].map((d) => (
              <DeckCard key={d.slug} deck={d} samples={sampleMap.get(d.slug) ?? []} />
            ))}
          </div>
        </section>
      )}

      {/* ── Cẩm nang chọn bộ từ, quy tắc der/die/das & phương pháp ôn SRS ── */}
      <article aria-labelledby="vocab-compare-title" className="flex flex-col gap-6 border-t border-line pt-8">
        {/* Bảng so sánh các bộ từ theo mục tiêu tại Đức */}
        <section className="card flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-col gap-1">
            <h2 id="vocab-compare-title" className="section-title">
              Chọn bộ từ vựng tiếng Đức phù hợp với mục tiêu của bạn
            </h2>
            <p className="text-sm text-muted">
              Đối chiếu nhanh trình độ, quy mô và ứng dụng thực tế của từng bộ từ trên HalloVN để sắp xếp thứ tự học hợp lý.
            </p>
          </div>

          <div className="overflow-x-auto rounded-[var(--radius)] border border-line">
            <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-card-2 text-xs font-bold text-foreground">
                  <th className="px-4 py-3">Bộ từ vựng</th>
                  <th className="px-3 py-3">Trình độ</th>
                  <th className="px-3 py-3 text-right">Quy mô</th>
                  <th className="px-4 py-3">Mục tiêu phù hợp tại Đức</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {summaries.map((d) => {
                  const meta = DECK_META[d.slug];
                  return (
                    <tr key={d.slug} className="bg-card transition-colors hover:bg-card-2/40">
                      <td className="px-4 py-3 font-semibold text-foreground">
                        <Link href={`/vocab/decks/${d.slug}`} className="text-link hover:underline">
                          {d.title}
                        </Link>
                      </td>
                      <td className="px-3 py-3">
                        {d.level ? <LevelBadge level={d.level} /> : <span className="text-xs text-muted">—</span>}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs text-muted tabular-nums">
                        {d.wordCount.toLocaleString("vi-VN")} từ
                      </td>
                      <td className="px-4 py-3 text-xs leading-relaxed text-muted sm:text-sm">
                        {meta?.goal ?? d.description}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Quy tắc nhanh nhận biết giống der / die / das + 3 nguyên tắc SRS */}
        <section aria-labelledby="vocab-gender-title" className="card flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-1.5">
            <h2 id="vocab-gender-title" className="section-title">
              Quy tắc màu giống danh từ der / die / das &amp; ôn tập SRS
            </h2>
            <p className="text-sm leading-relaxed text-muted">
              Học danh từ tiếng Đức luôn cần đi kèm mạo từ và số nhiều. HalloVN thống nhất 3 màu nhận diện trực quan trên toàn bộ thẻ từ, sổ từ và bài học video:
            </p>
          </div>

          <div className="grid gap-3.5 md:grid-cols-3">
            <div className="surface flex flex-col gap-1.5 p-4">
              <span lang="de" className="font-mono text-sm font-bold text-link">
                der · Giống đực (Maskulin)
              </span>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Thường gặp ở ngày/tháng/mùa, hướng gió và các hậu tố <b className="text-foreground">-ig, -ling, -ismus, -or, -ant</b> (vd. <i>der Montag, der Vertrag, der Termin</i>).
              </p>
            </div>
            <div className="surface flex flex-col gap-1.5 p-4">
              <span lang="de" className="font-mono text-sm font-bold text-coral-text">
                die · Giống cái (Feminin) &amp; Số nhiều
              </span>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Hầu như chắc chắn 100% với đuôi <b className="text-foreground">-ung, -heit, -keit, -schaft, -tion, -tät, -ik</b> (vd. <i>die Wohnung, die Anmeldung, die Gesundheit</i>).
              </p>
            </div>
            <div className="surface flex flex-col gap-1.5 p-4">
              <span lang="de" className="font-mono text-sm font-bold text-ok-text">
                das · Giống trung (Neutrum)
              </span>
              <p className="text-xs leading-relaxed text-muted sm:text-sm">
                Thường gặp ở danh từ hoá động từ, hậu tố <b className="text-foreground">-chen, -lein, -ment, -um, -ma</b> và tiền tố <b className="text-foreground">Ge-</b> (vd. <i>das Formular, das Krankenhaus</i>).
              </p>
            </div>
          </div>

          <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
            <Link href="/ngu-phap/danh-tu-va-giong-der-die-das" className="surface card-link flex items-center gap-3 p-3.5">
              <span className="icon-bubble tint-accent size-9 shrink-0">
                <GraduationCap className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">Mẹo đoán 75% giống der/die/das &amp; Ngữ pháp</span>
                <span className="block text-xs text-muted">58 bài ngữ pháp A1–B2 giải thích 4 Cách, mạo từ &amp; thành lập số nhiều</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link>
            <Link href="/tieng-duc" className="surface card-link flex items-center gap-3 p-3.5">
              <span className="icon-bubble tint-sec size-9 shrink-0">
                <Languages className="size-4" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">Luyện nghe từ vựng trong video bản xứ</span>
                <span className="block text-xs text-muted">Shadowing &amp; chép chính tả từng câu, chạm từ lưu thẳng vào Sổ từ SRS</span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </div>
        </section>

        {/* FAQ chuẩn SEO */}
        <section aria-labelledby="vocab-faq" className="flex flex-col gap-1">
          <h2 id="vocab-faq" className="section-title mb-1">
            Câu hỏi thường gặp về kho từ vựng tiếng Đức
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
