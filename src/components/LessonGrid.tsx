"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock,
  ExternalLink,
  Keyboard,
  Lock,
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
import { Button, ButtonLink, IconButton, buttonVariants } from "@/components/ui/Button";

const levelCatalogPath = (lv: string) => `/tieng-duc/trinh-do/${lv.toLowerCase()}`;

type Item = {
  id: number;
  title: string;
  slug: string;
  videoId: string;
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
  channel: string | null; // tên kênh YouTube (null / rỗng = chưa biết)
  channelUrl: string | null;
  channelAvatar: string | null; // ảnh kênh — chỉ có với kênh admin đã lưu
};

const LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;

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

/** Giây → "04:05" (video trên 1 giờ: "1:04:05") */
function formatDuration(total: number) {
  const s = Math.round(total);
  const mmss = `${String(Math.floor(s / 60) % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mmss}` : mmss;
}

function LessonCard({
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
  const guestDone = guestSession ? Math.min(guestSession.total, Object.keys(guestSession.done ?? {}).length) : 0;
  const guestDictPct = guestSession ? calcDictationPercent(guestDone, guestSession.total) : 0;
  const effectiveDictPercent = Math.max(l.dictPercent ?? 0, guestDictPct);
  const effectiveCompleted = Math.max(l.completed, guestSession?.completed ?? 0);
  const effectivePercent = Math.max(l.percent, guestDictPct);
  const isBlockerCard = !!slotInfo;
  const dictLocked =
    l.dictation &&
    !isDictationUnlocked({
      lessonId: l.id,
      dictPercent: effectiveDictPercent,
      completed: effectiveCompleted,
      blockers,
    });

  return (
    <Link
      href={lessonPath(l.slug)}
      className={`group card card-link flex flex-col overflow-hidden p-0 ${isBlockerCard ? "border-accent/55" : ""} ${className}`}
    >
      <div className="relative aspect-video overflow-hidden bg-sidebar">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`https://i.ytimg.com/vi/${l.videoId}/hqdefault.jpg`}
          alt=""
          loading="lazy"
          className="size-full object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
        />
        {l.isNew && (
          <div className="absolute top-2 left-2 flex items-center gap-1.5">
            <span className="badge bg-accent px-1.5 py-0.5 text-xs font-bold text-on-accent shadow-xs">
              Mới
            </span>
          </div>
        )}
        <LevelBadge level={l.level} className="absolute top-2 right-2 bg-card/95 backdrop-blur-xs shadow-xs" />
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
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-muted">
            <span className="inline-flex items-center gap-1 rounded-md border border-line bg-sidebar px-1.5 py-0.5 text-foreground/85">
              <Mic className="size-3 text-accent-text" aria-hidden /> Shadowing
            </span>
            {l.dictation &&
              (slotInfo ? (
                <span
                  className="inline-flex items-center gap-1 rounded-md border border-accent/40 bg-accent-soft px-1.5 py-0.5 font-semibold text-accent-text tabular-nums"
                  title={`Bài Chính tả đang học (${slotInfo.slot}/${DICTATION_MAX_CONCURRENT}) — đã chép ${slotInfo.blocker.done}/${slotInfo.blocker.total} câu, cần thêm ${remainingToUnlock(slotInfo.blocker)} câu để đạt ${DICTATION_MIN_PERCENT}%`}
                >
                  <Keyboard className="size-3" aria-hidden /> Chính tả ({slotInfo.slot}/{DICTATION_MAX_CONCURRENT}) · {slotInfo.blocker.percent}%/{DICTATION_MIN_PERCENT}%
                </span>
              ) : dictLocked ? (
                <span
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-sidebar px-1.5 py-0.5 text-muted opacity-75"
                  title={`Đã mở tối đa ${DICTATION_MAX_CONCURRENT}/${DICTATION_MAX_CONCURRENT} bài Chính tả cùng lúc. Bạn vẫn xem được Shadowing; hoàn thành ≥ ${DICTATION_MIN_PERCENT}% 1 trong ${DICTATION_MAX_CONCURRENT} bài đang dở để mở Chính tả bài này.`}
                >
                  <Lock className="size-3" aria-hidden /> Chính tả (đầy {DICTATION_MAX_CONCURRENT}/{DICTATION_MAX_CONCURRENT})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md border border-line bg-sidebar px-1.5 py-0.5 text-foreground/85">
                  <Keyboard className="size-3 text-link" aria-hidden /> Chính tả
                </span>
              ))}
            <span className="ml-auto font-mono text-xs text-muted tabular-nums">{l.sentences} câu</span>
          </div>

          {effectivePercent >= 100 || effectiveCompleted > 0 ? (
            <p className="flex items-center gap-1 text-xs font-semibold text-ok-text tabular-nums">
              <CircleCheck className="size-3.5" aria-hidden /> Đã hoàn thành
              {effectivePercent > 0 && effectivePercent < 100 && <span className="font-medium text-muted">· đang học lại {effectivePercent}%</span>}
            </p>
          ) : (
            effectivePercent > 0 && (
              <div className="flex items-center gap-2 text-xs font-semibold text-accent-text tabular-nums">
                <div className="progress h-1.5 flex-1">
                  <div className="progress-bar" style={{ width: `${effectivePercent}%` }} />
                </div>
                {effectivePercent}%
              </div>
            )
          )}
        </div>
      </div>
    </Link>
  );
}

type Group = { key: string; name: string; url: string | null; avatar: string | null; lessons: Item[] };
const OTHER = "Kênh khác";

/** Chia bài theo kênh YouTube: kênh nhiều bài trước (bằng nhau thì theo tên), bài chưa biết kênh gom vào "Kênh khác" ở cuối. Thứ tự bài trong kênh giữ nguyên */
function byChannel(lessons: Item[]): Group[] {
  const map = new Map<string, Group>();
  for (const l of lessons) {
    const name = l.channel?.trim() || OTHER;
    const g = map.get(name) ?? { key: name, name, url: name === OTHER ? null : l.channelUrl, avatar: name === OTHER ? null : l.channelAvatar, lessons: [] };
    g.lessons.push(l);
    map.set(name, g);
  }
  return [...map.values()].sort(
    (a, b) => +(a.name === OTHER) - +(b.name === OTHER) || b.lessons.length - a.lessons.length || a.name.localeCompare(b.name, "de"),
  );
}

const anchor = (name: string) => channelPath(name).replace("/tieng-duc/kenh/", "kenh-");

function ChannelAvatar({ g }: { g: Group }) {
  if (g.avatar)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={g.avatar} alt="" loading="lazy" className="size-7 shrink-0 rounded-full border border-line bg-card-2 object-cover" />;
  return (
    <span className="icon-bubble tint-muted size-7 shrink-0 rounded-full font-display text-xs font-extrabold" aria-hidden>
      {g.name === OTHER ? "?" : g.name.charAt(0).toUpperCase()}
    </span>
  );
}

/** Tiêu đề kênh: link tới trang kênh riêng; "Kênh khác" (chưa biết kênh) không có trang → chữ thường */
function ChannelTitle({ href, className, title, children }: { href: string | null; className: string; title: string; children: React.ReactNode }) {
  if (!href) return <div className={className}>{children}</div>;
  return (
    <Link href={href} className={className} title={title}>
      {children}
    </Link>
  );
}

/** 1 kênh: tiêu đề bấm được để mở toàn bộ danh sách bài + 1 hàng thẻ vuốt / cuộn ngang (có nút mũi tên ‹ › trên màn hình rộng) */
function ChannelSection({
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

  return (
    <section id={anchor(g.key)} aria-labelledby={`${anchor(g.key)}-h`} className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex items-center gap-2">
        <ChannelTitle
          href={href}
          className="group/ch flex min-w-0 items-center gap-2.5 rounded-lg py-0.5 pr-1 text-left transition-colors hover:text-accent-text"
          title={`Xem tất cả ${g.lessons.length} bài của ${g.name}`}
        >
          <ChannelAvatar g={g} />
          <h3 id={`${anchor(g.key)}-h`} className="min-w-0 truncate font-display text-base font-bold tracking-[-0.015em]">
            {g.name}
          </h3>
          <span className="badge badge-muted shrink-0 font-mono tabular-nums">{g.lessons.length} bài</span>
          {href && (
            <ChevronRight
              className="size-4 shrink-0 text-muted transition-transform duration-150 group-hover/ch:translate-x-0.5 group-hover/ch:text-accent-text motion-reduce:transition-none"
              aria-hidden
            />
          )}
        </ChannelTitle>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {g.url && (
            <a href={g.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "ghost", size: "sm", className: "text-muted max-sm:px-2" })} title={`Kênh ${g.name} trên YouTube`}>
              <ExternalLink className="size-3.5" /> <span className="max-sm:sr-only">YouTube</span>
            </a>
          )}
          {canScroll && (
            <div className="hidden items-center gap-1 sm:flex">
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
      </div>
      {/* 1 hàng vuốt ngang trên cả điện thoại và máy tính, thẻ tiếp theo ló ra ở mép phải */}
      <div
        ref={rowRef}
        onScroll={syncNav}
        className="scroll-row flex snap-x snap-mandatory gap-3.5 pt-0.5 pb-1.5 max-sm:-mx-4 max-sm:scroll-px-4 max-sm:px-4"
      >
        {g.lessons.map((l) => (
          <LessonCard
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


/**
 * Thư viện bài học chia theo kênh / chủ đề; vẫn nhận lọc trình độ qua URL (?level=B1) từ các liên kết khác.
 * `showExplore`: bật 2 khu vực Trình độ CEFR (A1–C2) và Khám phá theo chủ đề (6 chủ đề) ngay trên thư viện.
 * `channel`: đang ở trang của 1 kênh → bỏ nav kênh, hiện lưới toàn bộ bài.
 * `flat`: hiển thị dạng lưới phẳng 3–4 cột (vd. trang danh mục theo trình độ).
 */
export default function LessonGrid({
  lessons,
  channel,
  flat: flatProp = false,
  showExplore = false,
  userId = null,
  dictationBlockers = [],
  renderedAt = 0,
}: {
  lessons: Item[];
  admin?: boolean;
  channel?: string;
  flat?: boolean;
  showExplore?: boolean;
  userId?: number | null;
  dictationBlockers?: DictationBlocker[];
  renderedAt?: number;
}) {
  const searchParams = useSearchParams();
  const [topicId, setTopicId] = useState<string | null>(null);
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
  const allGroups = byChannel(lessons);

  const setLevel = (lv: string | null) => {
    if (lv === level) return;
    const params = new URLSearchParams(searchParams.toString());
    if (lv) params.set("level", lv);
    else params.delete("level");
    const q = params.toString();
    window.history.pushState(null, "", q ? `?${q}` : window.location.pathname);
  };

  const activeTopic = TOPICS.find((t) => t.id === topicId) ?? null;

  /** Link trang kênh, giữ trình độ đang lọc */
  const channelHref = (g: Group) => (g.name === OTHER ? null : `${channelPath(g.key)}${level ? `?level=${level}` : ""}`);

  const filteredBase = activeTopic ? lessons.filter((l) => matchesTopic(l, activeTopic)) : lessons;
  const shown = level ? filteredBase.filter((l) => l.level === level) : filteredBase;
  const groups = byChannel(shown);
  const flat = flatProp || !!channel || (allGroups.length === 1 && allGroups[0].name === OTHER) || !!activeTopic;

  const hasActiveFilters = !!level || !!activeTopic;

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
                  <Link
                    key={lv}
                    href={levelCatalogPath(lv)}
                    className="group card card-link flex flex-col gap-2 p-4"
                  >
                    {inner}
                  </Link>
                );
              }
              return (
                <div
                  key={lv}
                  className="card flex flex-col gap-2 p-4 opacity-60"
                  aria-disabled="true"
                >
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
            sub="Lọc nhanh video bản xứ theo tình huống bạn quan tâm"
          >
            {activeTopic && (
              <Button
                type="button"
                onClick={() => setTopicId(null)}
                variant="ghost"
                size="sm"
                className="text-link"
              >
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
                  className={`group card card-link flex cursor-pointer items-center gap-3.5 p-4 text-left ${active ? "border-accent bg-accent-soft/45" : ""
                    }`}
                >
                  <span className={`icon-bubble size-10 shrink-0 ${t.tint}`}>
                    <t.icon className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate text-sm font-bold text-foreground">{t.label}</span>
                      {count > 0 && (
                        <span className="badge badge-muted shrink-0 font-mono tabular-nums">{count}</span>
                      )}
                    </span>
                    <span className="line-clamp-1 text-xs text-muted">{t.sub}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Video Library ── */}
      <section id="lessons" data-sec="de" className="flex scroll-mt-20 flex-col gap-4 sm:gap-5">
        <SectionHeader
          title={channel ? `Bài học từ ${channel}` : "Thư viện video bài học"}
          count={shown.length}
        />

        {activeBlockers.length > 0 &&
          (poolFull ? (
            <div className="card flex flex-col gap-3.5 border-accent/40 bg-accent-soft/35 p-4 sm:p-5">
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Bài dở từ trước khi có giới hạn có thể vượt 3 → không ghi "19/3" */}
                  <span className="badge badge-accent badge-wrap gap-1 text-xs">
                    <Lock className="size-3 shrink-0" aria-hidden />
                    {activeBlockers.length > DICTATION_MAX_CONCURRENT
                      ? `Đang dở ${activeBlockers.length} bài Chính tả (tối đa ${DICTATION_MAX_CONCURRENT} cùng lúc)`
                      : `Đã mở tối đa ${DICTATION_MAX_CONCURRENT}/${DICTATION_MAX_CONCURRENT} bài Chính tả cùng lúc`}{" "}
                    · Mốc mở bài mới: {DICTATION_MIN_PERCENT}%
                  </span>
                  <span className="badge badge-ok badge-wrap gap-1 text-xs">
                    <Mic className="size-3" aria-hidden /> Shadowing vẫn mở tự do mọi bài
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-foreground">
                  Để tránh học lan man nhiều bài cùng lúc, mỗi người chỉ luyện <b>Chính tả tối đa {DICTATION_MAX_CONCURRENT} bài đồng thời</b>. Bạn vẫn xem và luyện nói <b>Shadowing</b> thoải mái ở bất kỳ video nào; riêng phần <b>Chính tả</b> cần hoàn thành tối thiểu <b>{DICTATION_MIN_PERCENT}%</b> ở{" "}
                  <b>{needLessons === 1 ? `1 trong ${DICTATION_MAX_CONCURRENT} bài đang học` : `${needLessons} bài đang dở`}</b> dưới đây để mở bài tiếp theo:
                </p>
              </div>

              <div className="grid gap-3 lg:grid-cols-3">
                {activeBlockers.map((b, i) => {
                  const remain = remainingToUnlock(b);
                  const isClosest = closestBlocker?.lessonId === b.lessonId;
                  return (
                    <div
                      key={b.lessonId}
                      className={`surface flex flex-col gap-2.5 p-3.5 ${isClosest ? "border-accent/45" : ""}`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="badge badge-muted px-1.5 py-0 text-[11px] font-mono tabular-nums">
                          Bài {i + 1}/{activeBlockers.length}
                        </span>
                        {b.level && <LevelBadge level={b.level} className="px-1.5 py-0 text-[11px]" />}
                        {isClosest && (
                          <span className="badge badge-accent ml-auto px-1.5 py-0 text-[11px]">
                            Nhanh nhất · còn {remain} câu
                          </span>
                        )}
                      </div>
                      <p className="line-clamp-2 text-sm leading-snug font-semibold text-foreground">{b.title}</p>
                      <div className="flex items-center gap-2 text-xs text-muted tabular-nums">
                        <div className="relative h-2 flex-1 overflow-hidden rounded-full bg-card">
                          <div className="progress-bar h-full" style={{ width: `${b.percent}%` }} />
                          <span
                            className="pointer-events-none absolute top-0 bottom-0 w-0.5 bg-foreground/45"
                            style={{ left: `${DICTATION_MIN_PERCENT}%` }}
                            aria-hidden
                          />
                        </div>
                        <span className="shrink-0 font-mono font-semibold text-foreground">
                          {b.percent}% / {DICTATION_MIN_PERCENT}%
                        </span>
                      </div>
                      <p className="text-xs text-muted tabular-nums">
                        Đã chép <b className="text-foreground">{b.done}/{b.total}</b> câu · cần thêm{" "}
                        <b className="text-foreground">{remain} câu</b> để đạt {DICTATION_MIN_PERCENT}% ({b.need}/{b.total} câu).
                      </p>
                      <ButtonLink
                        href={`${lessonPath(b.slug)}?mode=dictation`}
                        variant={isClosest ? "primary" : "soft"}
                        size="sm"
                        className="mt-auto w-full justify-center"
                      >
                        Học tiếp bài này <ArrowRight className="size-3.5" aria-hidden />
                      </ButtonLink>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="card flex flex-col gap-3 border-line p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="badge badge-accent badge-wrap gap-1 text-xs">
                  <Keyboard className="size-3 shrink-0" aria-hidden /> Đang luyện Chính tả {activeBlockers.length}/{DICTATION_MAX_CONCURRENT} bài cùng lúc
                </span>
                <span className="text-xs font-medium text-muted">
                  Còn mở thêm được <b className="text-foreground">{DICTATION_MAX_CONCURRENT - activeBlockers.length} bài</b> Chính tả mới · Shadowing mở tự do mọi bài
                </span>
              </div>
              <p className="text-xs leading-relaxed text-muted">
                Quy tắc tập trung: mỗi người học đồng thời tối đa <b className="text-foreground">{DICTATION_MAX_CONCURRENT} bài Chính tả</b> để tránh lan man. Khi mở đủ {DICTATION_MAX_CONCURRENT} bài, bạn cần hoàn thành tối thiểu <b className="text-foreground">{DICTATION_MIN_PERCENT}%</b> ở ít nhất 1 bài mới mở được Chính tả bài tiếp theo.
              </p>
              <div className="grid gap-2.5 grid-cols-1 sm:grid-cols-2 *:min-w-0">
                {activeBlockers.map((b, i) => {
                  const remain = remainingToUnlock(b);
                  return (
                    <Link
                      key={b.lessonId}
                      href={`${lessonPath(b.slug)}?mode=dictation`}
                      className="surface card-link flex items-center justify-between gap-3 p-3"
                    >
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] font-semibold text-accent-text tabular-nums">
                            Suất {i + 1}/{DICTATION_MAX_CONCURRENT}
                          </span>
                          {b.level && <LevelBadge level={b.level} className="px-1.5 py-0 text-[11px]" />}
                        </div>
                        <p className="truncate text-sm font-semibold text-foreground">{b.title}</p>
                        <p className="text-xs text-muted tabular-nums">
                          {b.percent}%/{DICTATION_MIN_PERCENT}% ({b.done}/{b.total} câu · còn {remain} câu đạt {DICTATION_MIN_PERCENT}%)
                        </p>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-accent-text" aria-hidden />
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}

        {/* Chủ đề đang lọc (bấm để bỏ) */}
        {activeTopic && (
          <button type="button" onClick={() => setTopicId(null)} className="chip chip-on self-start text-xs">
            {activeTopic.label} <X className="size-3" aria-hidden />
          </button>
        )}

        {level && !channel && !flatProp && (
          <Link
            href={levelCatalogPath(level)}
            className="inline-flex items-center gap-1 self-start text-xs font-semibold text-link hover:underline"
          >
            Xem trang tổng hợp trình độ {level} <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}

        {!shown.length ? (
          <div className="card empty">
            <p className="font-semibold text-foreground">Không tìm thấy bài học phù hợp</p>
            <p className="text-sm text-muted">
              {activeTopic
                ? `Hiện chưa có bài học khớp chủ đề “${activeTopic.label}” với bộ lọc đang chọn.`
                : "Thử bỏ bộ lọc đang chọn."}
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setLevel(null);
                  setTopicId(null);
                }}
              >
                Xem tất cả bài học
              </Button>
            )}
          </div>
        ) : flat ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((l) => (
              <LessonCard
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
            {groups.map((g) => (
              <ChannelSection
                key={`${level}-${g.key}`}
                g={g}
                href={channelHref(g)}
                blockers={activeBlockers}
                blockerMap={blockerMap}
                guestMap={guestMap}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
