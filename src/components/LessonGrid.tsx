"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock,
  Headphones,
  Keyboard,
  Lock,
  Play,
  Video,
  X,
} from "lucide-react";
import {
  ChristmasChatIcon as MessageSquare,
  ChristmasCocoaIcon as Coffee,
  ChristmasGrammarIcon as GraduationCap,
  ChristmasMicIcon as Mic,
  ChristmasNewsIcon as Newspaper,
  ChristmasOrnamentIcon as Film,
  ChristmasWorkIcon as Briefcase,
} from "./FestiveIcons";
import type { ComponentType } from "react";
import { channelPath, lessonPath } from "@/lib/slug";
import {
  DICTATION_MAX_CONCURRENT,
  DICTATION_MIN_PERCENT,
  calcDictationPercent,
  isDictationPoolFull,
  isDictationUnlocked,
  lessonsNeededToUnlock,
  pickClosestBlocker,
  remainingToUnlock,
  type DictationBlocker,
  type GuestDictSession,
} from "@/lib/lesson-lock";
import { useActiveDictationBlockers, useGuestDictMap } from "@/hooks/useDictationLock";
import LevelBadge from "./LevelBadge";
import Mascot from "./Mascot";
import { Button, IconButton } from "@/components/ui/Button";
import { isPodcastId, lessonThumb } from "@/lib/media";

const levelCatalogPath = (lv: string) => `/tieng-duc/trinh-do/${lv.toLowerCase()}`;

type Item = {
  id: number;
  title: string;
  slug: string;
  videoId: string;
  coverUrl?: string | null; // ảnh bìa bài podcast
  level: string;
  description: string;
  sentences: number;
  dictSentences?: number;
  duration: number;
  dictation: boolean;
  percent: number; // % đã học (lượt đang học) — 0: chưa học
  dictPercent?: number; // % chính tả đã chép xong
  dictStarted?: boolean;
  completed: number; // số lần đã học xong cả bài (>0: vẫn là "đã hoàn thành" dù đang học lại)
  isNew: boolean;
  channel: string | null; // tên kênh YouTube / chương trình Podcast (null / rỗng = chưa biết)
  channelUrl: string | null;
  channelAvatar: string | null; // ảnh kênh — chỉ có với kênh admin đã lưu
};

type MediaTab = "all" | "video" | "podcast";

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
const PREVIEW_GROUPS = 4;
const PODCAST_ROWS_PER_COL = 3;

const LEVEL_META: Record<(typeof LEVELS)[number], { name: string; desc: string; tone: string; bar: string }> = {
  A1: { name: "Nhập môn", desc: "Câu ngắn, chậm rõ", tone: "text-ok-text", bar: "bg-ok" },
  A2: { name: "Cơ bản", desc: "Sinh hoạt hằng ngày", tone: "text-ok-text", bar: "bg-ok" },
  B1: { name: "Trung cấp", desc: "Giao tiếp tự tin", tone: "text-foreground", bar: "bg-foreground" },
  B2: { name: "Thành thạo", desc: "Công việc & xã hội", tone: "text-foreground", bar: "bg-foreground" },
  C1: { name: "Nâng cao", desc: "Tốc độ bản xứ", tone: "text-grape-text", bar: "bg-grape" },
  C2: { name: "Tinh thông", desc: "Chuyên sâu & học thuật", tone: "text-grape-text", bar: "bg-grape" },
};

type TopicDef = {
  id: string;
  label: string;
  sub: string;
  icon: ComponentType<{ className?: string }>;
  tint: string;
  keywords: RegExp;
};

const TOPICS: TopicDef[] = [
  {
    id: "everyday",
    label: "Đời sống hằng ngày",
    sub: "Siêu thị, nhà ở, cuộc sống ở Đức",
    icon: Coffee,
    tint: "tint-ok",
    keywords: /alltag|supermarkt|kaffee|wohn|einkauf|leben|küche|essen|tofu|markt|morgen|tag|đời sống|hằng ngày|siêu thị|mua sắm/i,
  },
  {
    id: "conversation",
    label: "Hội thoại & Giao tiếp",
    sub: "Đối thoại tự nhiên, phản xạ nhanh",
    icon: MessageSquare,
    tint: "tint-link",
    keywords: /dialog|gespräch|sprechen|redemittel|smalltalk|hội thoại|giao tiếp|interview|phỏng vấn|nói chuyện|easy german/i,
  },
  {
    id: "work",
    label: "Công việc & Sự nghiệp",
    sub: "Bewerbung, văn phòng, nghề nghiệp",
    icon: Briefcase,
    tint: "tint-gold",
    keywords: /arbeit|beruf|job|büro|bewerbung|karriere|gehalt|chef|pflege|công việc|nghề|lương|sự nghiệp|wirtschaft/i,
  },
  {
    id: "news",
    label: "Tin tức Đức",
    sub: "Thời sự, xã hội, kinh tế Đức",
    icon: Newspaper,
    tint: "tint-coral",
    keywords: /nachrichten|tagesschau|ard|zdf|wdr|dw|politik|aktuell|marktcheck|tin tức|thời sự|đức|deutschland/i,
  },
  {
    id: "culture",
    label: "Văn hóa & Giải trí",
    sub: "Phim ảnh, du lịch, phong tục Đức",
    icon: Film,
    tint: "tint-grape",
    keywords: /kultur|film|musik|reise|tradition|fest|geschichte|story|văn hóa|phim|du lịch|giải trí|weihnacht/i,
  },
  {
    id: "education",
    label: "Giáo dục & Học tập",
    sub: "Ngữ pháp, đại học, mẹo học tiếng",
    icon: GraduationCap,
    tint: "tint-link",
    keywords: /lernen|schule|uni|studium|grammatik|wortschatz|prüfung|goethe|telc|kurs|học|kiến thức|khoa học|wissen/i,
  },
];

function matchesTopic(l: Item, topic: TopicDef) {
  const hay = `${l.title} ${l.description} ${l.channel ?? ""}`;
  return topic.keywords.test(hay);
}

/** Tiêu đề mục: chữ đậm, số lượng nhạt bên cạnh, nội dung phụ (vd. nút lọc) bên phải */
export function SectionHeader({
  id,
  title,
  count,
  sub,
  children,
}: {
  id?: string;
  title: string;
  count?: number;
  sub?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      <div className="flex flex-col gap-0.5">
        <h2 id={id} className="section-title flex items-center gap-2">
          {title}
          {count !== undefined && <span className="badge badge-muted font-mono tabular-nums">{count}</span>}
        </h2>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      {children && <div className="min-w-0 max-sm:w-full sm:ml-auto">{children}</div>}
    </div>
  );
}

/** Giây → "04:05" (trên 1 giờ: "1:04:05") */
function formatDuration(total: number) {
  const s = Math.round(total);
  const mmss = `${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mmss}` : mmss;
}

function resolveLessonState(
  l: Item,
  blockers: readonly DictationBlocker[],
  slotInfo: { blocker: DictationBlocker; slot: number } | null,
  guestSession: GuestDictSession | null,
) {
  const guestDone = guestSession ? Math.min(guestSession.total, Object.keys(guestSession.done ?? {}).length) : 0;
  const guestDictPct = guestSession ? calcDictationPercent(guestDone, guestSession.total) : 0;
  const effectiveDictPercent = Math.max(l.dictPercent ?? 0, guestDictPct);
  const effectiveCompleted = Math.max(l.completed, guestSession?.completed ?? 0);
  const effectivePercent = Math.max(l.percent, effectiveDictPercent);
  const isDone = effectivePercent >= 100 || effectiveCompleted > 0;
  const dictLocked =
    l.dictation &&
    !slotInfo &&
    !isDictationUnlocked({
      lessonId: l.id,
      dictPercent: effectiveDictPercent,
      completed: effectiveCompleted,
      blockers,
    });
  return { effectiveDictPercent, effectiveCompleted, effectivePercent, isDone, dictLocked };
}

/** Thẻ 16:9 dành riêng cho khu vực Video YouTube */
function VideoCard({
  l,
  className = "",
  blockers = [],
  slotInfo = null,
  guestSession = null,
}: {
  l: Item;
  className?: string;
  blockers?: readonly DictationBlocker[];
  slotInfo?: { blocker: DictationBlocker; slot: number } | null;
  guestSession?: GuestDictSession | null;
}) {
  const { effectivePercent, isDone, dictLocked } = resolveLessonState(l, blockers, slotInfo, guestSession);

  return (
    <Link
      href={lessonPath(l.slug)}
      className={`group card card-link flex flex-col overflow-hidden p-0 ${slotInfo ? "border-accent/55" : ""} ${className}`}
    >
      <div className="relative aspect-video overflow-hidden bg-sidebar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={lessonThumb(l, "hq")}
          alt=""
          loading="lazy"
          className="size-full object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
        {l.isNew && (
          <div className="absolute top-2 left-2 flex items-center gap-1.5">
            <span className="badge bg-accent px-1.5 py-0.5 text-xs font-bold text-on-accent shadow-xs">Mới</span>
          </div>
        )}
        <LevelBadge level={l.level} className="absolute top-2 right-2 bg-card/95 shadow-xs backdrop-blur-xs" />
        {l.duration > 0 && (
          <span className="pill absolute right-2 bottom-2 border border-white/15 bg-black/80 px-2 py-0.5 font-mono text-xs text-white tabular-nums">
            <Clock className="size-2.5 text-white/75" aria-hidden /> {formatDuration(l.duration)}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <div className="flex flex-col gap-1">
          <h3 className="line-clamp-2 min-h-[2.6em] text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-accent-text">
            {l.title}
          </h3>
          {l.description && <p className="line-clamp-1 text-xs leading-relaxed text-muted">{l.description}</p>}
        </div>

        <div className="mt-auto flex flex-col gap-2 pt-1">
          {(!l.dictation || slotInfo || dictLocked) && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-muted">
              {!l.dictation ? (
                <span className="inline-flex items-center gap-1 rounded-md border border-line bg-sidebar px-1.5 py-0.5 text-foreground/85">
                  <Mic className="size-3 text-accent-text" aria-hidden /> Chỉ Shadowing
                </span>
              ) : slotInfo ? (
                <span
                  className="inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent-soft px-1.5 py-0.5 font-semibold text-accent-text tabular-nums"
                  title={`Bài Chính tả đang học (${slotInfo.slot}/${DICTATION_MAX_CONCURRENT}) — đã chép ${slotInfo.blocker.done}/${slotInfo.blocker.total} câu, cần thêm ${remainingToUnlock(slotInfo.blocker)} câu để đạt ${DICTATION_MIN_PERCENT}%`}
                >
                  <Keyboard className="size-3" aria-hidden /> Chính tả ({slotInfo.slot}/{DICTATION_MAX_CONCURRENT}) · {slotInfo.blocker.percent}%/{DICTATION_MIN_PERCENT}%
                </span>
              ) : (
                <span
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-sidebar px-1.5 py-0.5 text-muted opacity-75"
                  title={`Đã mở tối đa ${DICTATION_MAX_CONCURRENT}/${DICTATION_MAX_CONCURRENT} bài Chính tả cùng lúc. Bạn vẫn xem được Shadowing; hoàn thành ≥ ${DICTATION_MIN_PERCENT}% 1 trong ${DICTATION_MAX_CONCURRENT} bài đang dở để mở Chính tả bài này.`}
                >
                  <Lock className="size-3" aria-hidden /> Chính tả (đầy {DICTATION_MAX_CONCURRENT}/{DICTATION_MAX_CONCURRENT})
                </span>
              )}
            </div>
          )}

          <div className="flex min-h-5 items-center gap-2 text-xs tabular-nums">
            <span className="shrink-0 font-mono text-muted">{l.sentences} câu</span>
            {isDone ? (
              <span className="ml-auto inline-flex min-w-0 items-center gap-1 font-semibold text-ok-text">
                <CircleCheck className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">
                  Đã hoàn thành
                  {effectivePercent > 0 && effectivePercent < 100 && <span className="font-medium text-muted"> · học lại {effectivePercent}%</span>}
                </span>
              </span>
            ) : (
              effectivePercent > 0 && (
                <>
                  <div className="progress h-1.5 flex-1" aria-hidden>
                    <div className="progress-bar" style={{ width: `${effectivePercent}%` }} />
                  </div>
                  <span className="shrink-0 font-semibold text-accent-text">{effectivePercent}%</span>
                </>
              )
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}

/** Tên kênh hiển thị gọn: "Wort der Woche | Audios | DW Deutsch lernen" → "Wort der Woche" */
const shortChannelName = (name: string) => name.split(/\s+[|｜]\s+/)[0]?.trim() || name;

type Group = { key: string; name: string; url: string | null; avatar: string | null; cover: string | null; lessons: Item[] };
const OTHER_VIDEO = "Kênh khác";
const OTHER_PODCAST = "Podcast khác";

function byChannel(lessons: Item[], otherLabel = OTHER_VIDEO): Group[] {
  const map = new Map<string, Group>();
  for (const l of lessons) {
    const name = l.channel?.trim() || otherLabel;
    const isOther = name === otherLabel;
    const g = map.get(name) ?? {
      key: name,
      name,
      url: isOther ? null : l.channelUrl,
      avatar: isOther ? null : l.channelAvatar,
      cover: l.coverUrl ?? null,
      lessons: [],
    };
    if (!g.cover && l.coverUrl) g.cover = l.coverUrl;
    if (!g.avatar && !isOther && l.channelAvatar) g.avatar = l.channelAvatar;
    g.lessons.push(l);
    map.set(name, g);
  }
  return [...map.values()].sort(
    (a, b) => +(a.name === otherLabel) - +(b.name === otherLabel) || b.lessons.length - a.lessons.length || a.name.localeCompare(b.name, "de"),
  );
}

/** Chương trình podcast có ảnh minh hoạ riêng cho từng tập (như "Das sagt man so!") hay dùng chung 1 ảnh bìa cho mọi tập (như "Wort der Woche") */
function hasDistinctEpisodeCovers(g: Group): boolean {
  const covers = new Set(g.lessons.map((l) => l.coverUrl?.trim()).filter(Boolean));
  return covers.size > 1;
}

function chunkItems<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

const anchor = (name: string, suffix = "") => `${channelPath(name).replace("/tieng-duc/kenh/", "kenh-")}${suffix}`;

/** Ảnh đại diện tròn của kênh YouTube */
function ChannelAvatar({ g }: { g: Group }) {
  if (g.avatar)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={g.avatar} alt="" loading="lazy" className="size-7 shrink-0 rounded-full border border-line bg-card-2 object-cover" />;
  return (
    <span className="icon-bubble tint-muted size-7 shrink-0 rounded-full font-display text-xs font-extrabold" aria-hidden>
      {g.name === OTHER_VIDEO ? "?" : g.name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Ảnh bìa vuông bo góc của chương trình Podcast — tách biệt thị giác ngay với avatar tròn của kênh YouTube */
function PodcastShowCover({ g }: { g: Group }) {
  const src = g.avatar || g.cover;
  if (src)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" loading="lazy" className="size-9 shrink-0 rounded-lg border border-line bg-card-2 object-cover" />;
  return (
    <span className="icon-bubble tint-sec size-9 shrink-0 rounded-lg" aria-hidden>
      <Headphones className="size-4" />
    </span>
  );
}

function ChannelTitle({ href, className, title, children }: { href: string | null; className: string; title: string; children: React.ReactNode }) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link href={href} className={className} title={title}>
      {children}
    </Link>
  );
}

/** Dòng 1 tập Podcast: gọn như ứng dụng nghe podcast, không phóng ảnh bìa trùng lặp thành khung video 16:9 */
function PodcastEpisodeRow({
  l,
  showThumb,
  showChannel = false,
  cardSurface = false,
  blockers = [],
  slotInfo = null,
  guestSession = null,
}: {
  l: Item;
  /** Hiện ảnh vuông 1:1 khi từng tập có hình riêng hoặc khi liệt kê trộn nhiều chương trình */
  showThumb: boolean;
  showChannel?: boolean;
  /** Bọc thành thẻ độc lập khi hiển thị ở lưới phẳng 2 cột */
  cardSurface?: boolean;
  blockers?: readonly DictationBlocker[];
  slotInfo?: { blocker: DictationBlocker; slot: number } | null;
  guestSession?: GuestDictSession | null;
}) {
  const { effectivePercent, isDone, dictLocked } = resolveLessonState(l, blockers, slotInfo, guestSession);
  const thumbSrc = showThumb && l.coverUrl ? l.coverUrl : null;

  return (
    <Link
      href={lessonPath(l.slug)}
      className={`group/ep flex min-h-15 items-center gap-3 text-left transition-colors ${
        cardSurface
          ? `card card-link p-3 ${slotInfo ? "border-accent/55" : ""}`
          : `rounded-xl px-2.5 py-2 hover:bg-card-2 ${slotInfo ? "bg-accent-soft/35" : ""}`
      }`}
    >
      {thumbSrc ? (
        <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-line bg-card-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={thumbSrc} alt="" loading="lazy" className="size-full object-cover" />
          {isDone && (
            <span className="absolute right-0.5 bottom-0.5 flex size-4 items-center justify-center rounded-full bg-ok text-white shadow-xs" aria-hidden>
              <CircleCheck className="size-3" />
            </span>
          )}
        </div>
      ) : (
        <span
          className={`flex size-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
            isDone
              ? "border-ok/30 bg-ok-soft text-ok-text"
              : slotInfo
                ? "border-accent/40 bg-accent-soft text-accent-text"
                : "border-line bg-card-2 text-foreground/80 group-hover/ep:border-accent/40 group-hover/ep:bg-accent-soft group-hover/ep:text-accent-text"
          }`}
          aria-hidden
        >
          {isDone ? <CircleCheck className="size-4" /> : <Play className="size-3.5 translate-x-px fill-current" />}
        </span>
      )}

      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-1.5">
          {l.isNew && <span className="size-1.5 shrink-0 rounded-full bg-accent" title="Tập mới" aria-label="Tập mới" />}
          <h4 className="line-clamp-1 min-w-0 flex-1 text-sm leading-snug font-semibold text-foreground transition-colors group-hover/ep:text-accent-text">
            {l.title}
          </h4>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted tabular-nums">
          {showChannel && l.channel && (
            <>
              <span className="max-w-36 truncate font-medium text-foreground/80">{shortChannelName(l.channel)}</span>
              <span aria-hidden>·</span>
            </>
          )}
          {l.duration > 0 && (
            <>
              <span className="font-mono">{formatDuration(l.duration)}</span>
              <span aria-hidden>·</span>
            </>
          )}
          <span className="font-mono">{l.sentences} câu</span>

          {!l.dictation ? (
            <span className="inline-flex items-center gap-0.5 text-foreground/80">
              · <Mic className="size-3 text-accent-text" aria-hidden /> Shadowing
            </span>
          ) : slotInfo ? (
            <span
              className="font-semibold text-accent-text"
              title={`Bài Chính tả đang học (${slotInfo.slot}/${DICTATION_MAX_CONCURRENT}) — cần đạt ${DICTATION_MIN_PERCENT}%`}
            >
              · {slotInfo.blocker.percent}%/{DICTATION_MIN_PERCENT}%
            </span>
          ) : dictLocked ? (
            <span
              className="inline-flex items-center gap-0.5 opacity-75"
              title={`Đã mở tối đa ${DICTATION_MAX_CONCURRENT}/${DICTATION_MAX_CONCURRENT} bài Chính tả cùng lúc. Shadowing vẫn mở tự do.`}
            >
              · <Lock className="size-3" aria-hidden />
            </span>
          ) : isDone ? (
            <span className="font-semibold text-ok-text">
              · {effectivePercent > 0 && effectivePercent < 100 ? `Học lại ${effectivePercent}%` : "Đã xong"}
            </span>
          ) : (
            effectivePercent > 0 && <span className="font-semibold text-accent-text">· {effectivePercent}%</span>
          )}
        </div>

        {!isDone && effectivePercent > 0 && (
          <div className="progress mt-0.5 h-1 w-full max-w-44" aria-hidden>
            <div className="progress-bar" style={{ width: `${effectivePercent}%` }} />
          </div>
        )}
      </div>

      <LevelBadge level={l.level} className="shrink-0" />
    </Link>
  );
}

/** 1 kênh YouTube: tiêu đề + hàng thẻ video 16:9 cuộn ngang */
function VideoChannelSection({
  g,
  href,
  blockers,
  blockerMap,
  guestMap,
}: {
  g: Group;
  href: string | null;
  blockers: readonly DictationBlocker[];
  blockerMap: Map<number, { blocker: DictationBlocker; slot: number }>;
  guestMap: Record<string, GuestDictSession>;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [nav, setNav] = useState({ left: false, right: false });

  const syncNav = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setNav((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const ro = new ResizeObserver(syncNav);
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncNav, g.lessons.length]);

  const scrollByDir = (dir: -1 | 1) => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(280, Math.round(el.clientWidth * 0.82)), behavior: "smooth" });
  };

  const canScroll = nav.left || nav.right;
  const secId = anchor(g.key);

  return (
    <section id={secId} aria-labelledby={`${secId}-h`} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex items-center gap-2">
        <ChannelTitle
          href={href}
          className="group/ch flex min-w-0 items-center gap-2.5 rounded-lg py-0.5 pr-1 text-left transition-colors hover:text-accent-text"
          title={`Xem tất cả ${g.lessons.length} video của ${g.name}`}
        >
          <ChannelAvatar g={g} />
          <h3 id={`${secId}-h`} className="min-w-0 truncate font-display text-base font-bold tracking-[-0.015em]">
            {shortChannelName(g.name)}
          </h3>
          <span className="badge badge-muted shrink-0 font-mono tabular-nums">{g.lessons.length} video</span>
          {href && (
            <ChevronRight
              className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover/ch:translate-x-0.5 group-hover/ch:text-accent-text motion-reduce:transition-none"
              aria-hidden
            />
          )}
        </ChannelTitle>
        {canScroll && (
          <div className="ml-auto hidden shrink-0 items-center gap-1 sm:flex">
            <IconButton
              type="button"
              onClick={() => scrollByDir(-1)}
              disabled={!nav.left}
              aria-label={`Cuộn trái ${g.name}`}
              className="size-8 rounded-lg border border-line bg-card disabled:opacity-35"
            >
              <ChevronLeft className="size-4" />
            </IconButton>
            <IconButton
              type="button"
              onClick={() => scrollByDir(1)}
              disabled={!nav.right}
              aria-label={`Cuộn phải ${g.name}`}
              className="size-8 rounded-lg border border-line bg-card disabled:opacity-35"
            >
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        )}
      </div>
      <div
        ref={rowRef}
        onScroll={syncNav}
        className="scroll-row flex snap-x snap-mandatory gap-3.5 pt-0.5 pb-1.5 max-sm:-mx-4 max-sm:scroll-px-4 max-sm:px-4"
      >
        {g.lessons.map((l) => (
          <VideoCard
            key={l.id}
            l={l}
            blockers={blockers}
            slotInfo={blockerMap.get(l.id) ?? null}
            guestSession={guestMap[String(l.id)] ?? null}
            className={`snap-start ${g.lessons.length > 1 ? "w-[78vw] max-w-[272px] sm:w-[256px] lg:w-[268px]" : "w-full sm:w-[268px]"}`}
          />
        ))}
      </div>
    </section>
  );
}

/** 1 chương trình Podcast: ảnh bìa vuông ở tiêu đề + các cột 3 tập gọn gàng vuốt ngang (kiểu Apple Podcasts) */
function PodcastShowSection({
  g,
  href,
  idSuffix = "",
  blockers,
  blockerMap,
  guestMap,
}: {
  g: Group;
  href: string | null;
  idSuffix?: string;
  blockers: readonly DictationBlocker[];
  blockerMap: Map<number, { blocker: DictationBlocker; slot: number }>;
  guestMap: Record<string, GuestDictSession>;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [nav, setNav] = useState({ left: false, right: false });
  const distinctCovers = hasDistinctEpisodeCovers(g);
  const columns = chunkItems(g.lessons, PODCAST_ROWS_PER_COL);

  const syncNav = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setNav((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const ro = new ResizeObserver(syncNav);
    ro.observe(el);
    return () => ro.disconnect();
  }, [syncNav, columns.length]);

  const scrollByDir = (dir: -1 | 1) => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(300, Math.round(el.clientWidth * 0.82)), behavior: "smooth" });
  };

  const canScroll = nav.left || nav.right;
  const secId = anchor(g.key, idSuffix);

  return (
    <section id={secId} aria-labelledby={`${secId}-h`} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex items-center gap-2">
        <ChannelTitle
          href={href}
          className="group/ch flex min-w-0 items-center gap-2.5 rounded-lg py-0.5 pr-1 text-left transition-colors hover:text-accent-text"
          title={`Xem tất cả ${g.lessons.length} tập của ${g.name}`}
        >
          <PodcastShowCover g={g} />
          <h3 id={`${secId}-h`} className="min-w-0 truncate font-display text-base font-bold tracking-[-0.015em]">
            {shortChannelName(g.name)}
          </h3>
          <span className="badge badge-muted shrink-0 font-mono tabular-nums">{g.lessons.length} tập</span>
          {href && (
            <ChevronRight
              className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover/ch:translate-x-0.5 group-hover/ch:text-accent-text motion-reduce:transition-none"
              aria-hidden
            />
          )}
        </ChannelTitle>
        {canScroll && (
          <div className="ml-auto hidden shrink-0 items-center gap-1 sm:flex">
            <IconButton
              type="button"
              onClick={() => scrollByDir(-1)}
              disabled={!nav.left}
              aria-label={`Cuộn trái ${g.name}`}
              className="size-8 rounded-lg border border-line bg-card disabled:opacity-35"
            >
              <ChevronLeft className="size-4" />
            </IconButton>
            <IconButton
              type="button"
              onClick={() => scrollByDir(1)}
              disabled={!nav.right}
              aria-label={`Cuộn phải ${g.name}`}
              className="size-8 rounded-lg border border-line bg-card disabled:opacity-35"
            >
              <ChevronRight className="size-4" />
            </IconButton>
          </div>
        )}
      </div>

      <div
        ref={rowRef}
        onScroll={syncNav}
        className="scroll-row flex snap-x snap-mandatory gap-3.5 pt-0.5 pb-1.5 max-sm:-mx-4 max-sm:scroll-px-4 max-sm:px-4"
      >
        {columns.map((col, idx) => (
          <div
            key={col[0].id}
            aria-label={`Nhóm tập ${idx * PODCAST_ROWS_PER_COL + 1}–${idx * PODCAST_ROWS_PER_COL + col.length}`}
            className={`card flex snap-start flex-col divide-y divide-line p-1.5 ${
              columns.length > 1 ? "w-[86vw] max-w-[348px] sm:w-[336px] lg:w-[356px]" : "w-full sm:w-[356px]"
            }`}
          >
            {col.map((l) => (
              <PodcastEpisodeRow
                key={l.id}
                l={l}
                showThumb={distinctCovers}
                blockers={blockers}
                slotInfo={blockerMap.get(l.id) ?? null}
                guestSession={guestMap[String(l.id)] ?? null}
              />
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Thư viện bài học tách bạch 2 khu vực khoa học:
 * 1. Khu vực Video YouTube (avatar kênh tròn + thẻ video 16:9 trực quan).
 * 2. Khu vực Podcast (bìa chương trình vuông bo góc + khay 3 tập audio gọn gàng, không lặp ảnh bìa 16:9).
 * Vẫn nhận lọc trình độ (?level=B1) và nguồn (?nguon=video|podcast) qua URL.
 */
export default function LessonGrid({
  lessons,
  channel,
  flat: flatProp = false,
  showExplore = false,
  userId = null,
  dictationBlockers = [],
  renderedAt = 0,
  hideDictationNotice = false,
}: {
  lessons: Item[];
  admin?: boolean;
  channel?: string;
  flat?: boolean;
  showExplore?: boolean;
  userId?: number | null;
  dictationBlockers?: DictationBlocker[];
  renderedAt?: number;
  /** Trang có khối "Tiếp tục học" đã giải thích luật Chính tả → không nhắc lại */
  hideDictationNotice?: boolean;
}) {
  const searchParams = useSearchParams();
  const [topicId, setTopicId] = useState<string | null>(null);
  const urlNguon = searchParams.get("nguon");
  const initialMedia: MediaTab = urlNguon === "video" || urlNguon === "podcast" ? urlNguon : "all";
  const [media, setMediaState] = useState<MediaTab>(initialMedia);
  const [prevUrlNguon, setPrevUrlNguon] = useState(urlNguon);
  if (prevUrlNguon !== urlNguon) {
    setPrevUrlNguon(urlNguon);
    setMediaState(urlNguon === "video" || urlNguon === "podcast" ? urlNguon : "all");
  }
  const [expandVideos, setExpandVideos] = useState(false);
  const [expandPodcasts, setExpandPodcasts] = useState(false);

  const activeBlockers = useActiveDictationBlockers({
    userId,
    serverBlockers: dictationBlockers,
    serverAt: renderedAt,
  });
  const guestMap = useGuestDictMap(userId === null);
  const blockerMap = new Map(activeBlockers.map((b, i) => [b.lessonId, { blocker: b, slot: i + 1 }]));
  const poolFull = isDictationPoolFull(activeBlockers);
  const closestBlocker = pickClosestBlocker(activeBlockers);
  const needLessons = lessonsNeededToUnlock(activeBlockers);

  if (!lessons.length)
    return (
      <div className="card empty">
        <Mascot className="size-20 opacity-90" />
        <p className="text-base font-semibold text-foreground">Chưa có bài học nào.</p>
        <p className="text-sm text-muted">Bài mới sẽ hiện ở đây ngay khi được đăng.</p>
      </div>
    );

  const totalLevelCounts = new Map<string, number>();
  for (const lv of LEVELS) totalLevelCounts.set(lv, 0);
  for (const l of lessons) totalLevelCounts.set(l.level, (totalLevelCounts.get(l.level) ?? 0) + 1);

  const levels = LEVELS.filter((lv) => (totalLevelCounts.get(lv) ?? 0) > 0);
  const param = searchParams.get("level");
  const level = levels.some((lv) => lv === param) ? param : null;

  const updateUrlParam = (key: string, val: string | null) => {
    const params = new URLSearchParams(window.location.search);
    if (val) params.set(key, val);
    else params.delete(key);
    const q = params.toString();
    window.history.replaceState(null, "", q ? `?${q}` : window.location.pathname);
  };

  const setLevel = (lv: string | null) => {
    if (lv === level) return;
    const params = new URLSearchParams(searchParams.toString());
    if (lv) params.set("level", lv);
    else params.delete("level");
    const q = params.toString();
    window.history.pushState(null, "", q ? `?${q}` : window.location.pathname);
  };

  const selectMedia = (next: MediaTab) => {
    setMediaState(next);
    updateUrlParam("nguon", next === "all" ? null : next);
  };

  const activeTopic = TOPICS.find((t) => t.id === topicId) ?? null;

  /** Link trang kênh, giữ trình độ đang lọc */
  const channelHref = (g: Group, otherLabel: string) =>
    g.name === otherLabel ? null : `${channelPath(g.key)}${level ? `?level=${level}` : ""}`;

  const filteredBase = activeTopic ? lessons.filter((l) => matchesTopic(l, activeTopic)) : lessons;
  const shown = level ? filteredBase.filter((l) => l.level === level) : filteredBase;

  const videoLessons = shown.filter((l) => !isPodcastId(l.videoId));
  const podcastLessons = shown.filter((l) => isPodcastId(l.videoId));
  const hasBothInCatalog = !channel && lessons.some((l) => !isPodcastId(l.videoId)) && lessons.some((l) => isPodcastId(l.videoId));
  const activeMedia: MediaTab = hasBothInCatalog ? media : "all";

  const videoGroups = byChannel(videoLessons, OTHER_VIDEO);
  const podcastGroups = byChannel(podcastLessons, OTHER_PODCAST);
  const videoKeySet = new Set(videoGroups.map((g) => g.key));

  const flatVideos =
    flatProp || !!channel || !!activeTopic || (videoGroups.length === 1 && videoGroups[0].name === OTHER_VIDEO);
  const flatPodcasts =
    flatProp || !!channel || !!activeTopic || (podcastGroups.length === 1 && podcastGroups[0].name === OTHER_PODCAST);

  const showVideoZone = (activeMedia === "all" || activeMedia === "video") && (videoLessons.length > 0 || (activeMedia === "video" && shown.length > 0));
  const showPodcastZone =
    (activeMedia === "all" || activeMedia === "podcast") && (podcastLessons.length > 0 || (activeMedia === "podcast" && shown.length > 0));

  const visibleVideoGroups =
    activeMedia === "all" && showPodcastZone && !expandVideos && videoGroups.length > PREVIEW_GROUPS
      ? videoGroups.slice(0, PREVIEW_GROUPS)
      : videoGroups;
  const hiddenVideoGroupsCount = videoGroups.length - visibleVideoGroups.length;

  const visiblePodcastGroups =
    activeMedia === "all" && showVideoZone && !expandPodcasts && podcastGroups.length > PREVIEW_GROUPS
      ? podcastGroups.slice(0, PREVIEW_GROUPS)
      : podcastGroups;
  const hiddenPodcastGroupsCount = podcastGroups.length - visiblePodcastGroups.length;

  const hasActiveFilters = !!level || !!activeTopic || activeMedia !== "all";
  const visibleCount =
    activeMedia === "video" ? videoLessons.length : activeMedia === "podcast" ? podcastLessons.length : shown.length;

  // Ở trang riêng 1 kênh podcast (hoặc lưới phẳng chỉ gồm 1 chương trình): kiểm tra các tập có ảnh riêng không
  const flatPodcastDistinctCovers =
    new Set(podcastLessons.map((l) => l.coverUrl?.trim()).filter(Boolean)).size > 1 || podcastGroups.length > 1;

  const toggleTopic = (id: string) => {
    setTopicId((prev) => (prev === id ? null : id));
    const el = document.getElementById("lessons");
    if (el && topicId !== id) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="flex flex-col gap-9 md:gap-11">
      {/* ── Learning Levels (A1 – C2) ── */}
      {showExplore && (
        <section aria-labelledby="sec-levels" className="flex flex-col gap-4">
          <SectionHeader
            id="sec-levels"
            title="Trình độ học (CEFR)"
            sub="Chọn cấp độ phù hợp từ nhập môn A1 đến nâng cao C2"
          />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {LEVELS.map((lv) => {
              const meta = LEVEL_META[lv];
              const count = totalLevelCounts.get(lv) ?? 0;
              const inner = (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <LevelBadge level={lv} />
                    <span className="font-mono text-xs font-semibold text-muted tabular-nums">
                      {count > 0 ? `${count} bài` : "Sắp có"}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-col gap-0.5">
                    <span className="text-sm font-bold text-foreground">{meta.name}</span>
                    <span className="text-xs leading-snug text-muted">{meta.desc}</span>
                  </div>
                  <span className={`mt-auto h-1 w-8 rounded-full ${count > 0 ? meta.bar : "bg-line"}`} aria-hidden />
                </>
              );
              if (count > 0) {
                return (
                  <Link key={lv} href={levelCatalogPath(lv)} className="group card card-link flex flex-col gap-2 p-4">
                    {inner}
                  </Link>
                );
              }
              return (
                <div key={lv} className="card flex flex-col gap-2 p-4 opacity-60" aria-disabled="true">
                  {inner}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Explore by Topic (6 chủ đề) ── */}
      {showExplore && (
        <section aria-labelledby="sec-topics" className="flex flex-col gap-4">
          <SectionHeader
            id="sec-topics"
            title="Khám phá theo chủ đề"
            sub="Lọc nhanh bài học bản xứ theo tình huống bạn quan tâm"
          >
            {activeTopic && (
              <Button type="button" onClick={() => setTopicId(null)} variant="ghost" size="sm" className="text-link">
                <X className="size-3.5" /> Bỏ lọc chủ đề
              </Button>
            )}
          </SectionHeader>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TOPICS.map((t) => {
              const count = lessons.filter((l) => matchesTopic(l, t)).length;
              const active = topicId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTopic(t.id)}
                  aria-pressed={active}
                  className={`group card card-link flex cursor-pointer items-center gap-3.5 p-4 text-left ${
                    active ? "border-accent bg-accent-soft/45" : ""
                  }`}
                >
                  <span className={`icon-bubble size-10 shrink-0 ${t.tint}`}>
                    <t.icon className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-foreground">{t.label}</span>
                      {count > 0 && <span className="badge badge-muted shrink-0 font-mono tabular-nums">{count}</span>}
                    </span>
                    <span className="line-clamp-1 text-xs text-muted">{t.sub}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Thư viện tách 2 khu vực: Video YouTube & Podcast ── */}
      <div id="lessons" data-sec="de" className="flex scroll-mt-20 flex-col gap-6 sm:gap-8">
        {/* Thanh chuyển nhanh khu vực + chip bộ lọc đang bật (chỉ hiện khi có cả Video lẫn Podcast) */}
        {(hasBothInCatalog || activeTopic || (level && !channel && !flatProp)) && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {hasBothInCatalog && (
              <div role="tablist" aria-label="Nguồn bài học" className="tabs max-sm:w-full">
                {(
                  [
                    { id: "all", label: "Tất cả", count: shown.length, icon: null },
                    { id: "video", label: "Video", count: videoLessons.length, icon: Video },
                    { id: "podcast", label: "Podcast", count: podcastLessons.length, icon: Headphones },
                  ] as const
                ).map((tab) => {
                  const selected = activeMedia === tab.id;
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => selectMedia(tab.id)}
                      className="tab max-sm:flex-1"
                    >
                      {Icon && <Icon className="size-3.5 shrink-0" aria-hidden />}
                      <span>{tab.label}</span>
                      <span className="font-mono text-xs tabular-nums opacity-65">{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {activeTopic && (
                <button type="button" onClick={() => setTopicId(null)} className="chip chip-on text-xs">
                  {activeTopic.label} <X className="size-3" aria-hidden />
                </button>
              )}
              {level && !channel && !flatProp && (
                <>
                  <button type="button" onClick={() => setLevel(null)} className="chip chip-on text-xs">
                    Trình độ {level} <X className="size-3" aria-hidden />
                  </button>
                  <Link
                    href={levelCatalogPath(level)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-link hover:underline"
                  >
                    Trang {level} <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </>
              )}
            </div>
          </div>
        )}

        {/* Luật Chính tả: chỉ 1 dòng nhắc khi hết suất (trang /tieng-duc đã có ở Tiếp tục học nên ẩn) */}
        {!hideDictationNotice && poolFull && closestBlocker && (
          <div className="surface flex flex-wrap items-center gap-x-3 gap-y-1.5 p-3 text-xs text-muted" role="status">
            <span className="inline-flex min-w-0 flex-1 basis-60 items-start gap-1.5">
              <Lock className="mt-0.5 size-3.5 shrink-0 text-accent-text" aria-hidden />
              <span>
                Chính tả bài mới đang khoá — đạt ≥ {DICTATION_MIN_PERCENT}% ở{" "}
                <b className="text-foreground">{needLessons === 1 ? "1 bài đang dở" : `${needLessons} bài đang dở`}</b> để mở. Shadowing vẫn mở mọi bài.
              </span>
            </span>
            <Link
              href={`${lessonPath(closestBlocker.slug)}?mode=dictation`}
              className="inline-flex shrink-0 items-center gap-1 font-semibold text-accent-text hover:underline"
            >
              Học tiếp bài gần xong <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </div>
        )}

        {visibleCount === 0 ? (
          <div className="card empty">
            <p className="font-semibold text-foreground">Không tìm thấy bài học phù hợp</p>
            <p className="text-sm text-muted">
              {activeTopic
                ? `Hiện chưa có bài học khớp chủ đề “${activeTopic.label}” với bộ lọc đang chọn.`
                : "Thử chuyển khu vực hoặc bỏ bộ lọc đang chọn."}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setLevel(null);
                  setTopicId(null);
                  selectMedia("all");
                }}
              >
                Xem tất cả bài học
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-9 sm:gap-11">
            {/* ── KHU VỰC 1: VIDEO YOUTUBE ── */}
            {showVideoZone && videoLessons.length > 0 && (
              <section aria-labelledby="sec-video-zone" className="flex flex-col gap-4 sm:gap-5">
                <SectionHeader
                  id="sec-video-zone"
                  title={channel ? "Video bài học" : "Video YouTube"}
                  count={channel ? undefined : videoLessons.length}
                  sub={channel || flatProp ? undefined : "Video bản xứ theo kênh — nghe nhìn trực quan, chép chính tả và nói theo."}
                />

                {flatVideos ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {videoLessons.map((l) => (
                      <VideoCard
                        key={l.id}
                        l={l}
                        blockers={activeBlockers}
                        slotInfo={blockerMap.get(l.id) ?? null}
                        guestSession={guestMap[String(l.id)] ?? null}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col gap-7 sm:gap-8">
                    {visibleVideoGroups.map((g) => (
                      <VideoChannelSection
                        key={`vid-${level}-${g.key}`}
                        g={g}
                        href={channelHref(g, OTHER_VIDEO)}
                        blockers={activeBlockers}
                        blockerMap={blockerMap}
                        guestMap={guestMap}
                      />
                    ))}
                    {hiddenVideoGroupsCount > 0 && (
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={() => setExpandVideos(true)}
                        className="self-start"
                      >
                        Xem thêm {hiddenVideoGroupsCount} kênh video <ChevronDown className="size-4" aria-hidden />
                      </Button>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* ── KHU VỰC 2: PODCAST ── */}
            {showPodcastZone && podcastLessons.length > 0 && (
              <section
                aria-labelledby="sec-podcast-zone"
                className={`flex flex-col gap-4 sm:gap-5 ${
                  showVideoZone && videoLessons.length > 0 ? "border-t border-line pt-8 sm:pt-10" : ""
                }`}
              >
                <SectionHeader
                  id="sec-podcast-zone"
                  title={channel ? "Danh sách tập" : "Podcast"}
                  count={channel ? undefined : podcastLessons.length}
                  sub={channel || flatProp ? undefined : "Bài nghe ngắn theo chương trình — luyện tai gọn nhẹ khi di chuyển."}
                />

                {flatPodcasts ? (
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                    {podcastLessons.map((l) => (
                      <PodcastEpisodeRow
                        key={l.id}
                        l={l}
                        cardSurface
                        showThumb={flatPodcastDistinctCovers}
                        showChannel={!channel && podcastGroups.length > 1}
                        blockers={activeBlockers}
                        slotInfo={blockerMap.get(l.id) ?? null}
                        guestSession={guestMap[String(l.id)] ?? null}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col gap-7 sm:gap-8">
                    {visiblePodcastGroups.map((g) => (
                      <PodcastShowSection
                        key={`pod-${level}-${g.key}`}
                        g={g}
                        href={channelHref(g, OTHER_PODCAST)}
                        idSuffix={videoKeySet.has(g.key) ? "-podcast" : ""}
                        blockers={activeBlockers}
                        blockerMap={blockerMap}
                        guestMap={guestMap}
                      />
                    ))}
                    {hiddenPodcastGroupsCount > 0 && (
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        onClick={() => setExpandPodcasts(true)}
                        className="self-start"
                      >
                        Xem thêm {hiddenPodcastGroupsCount} chương trình podcast <ChevronDown className="size-4" aria-hidden />
                      </Button>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
