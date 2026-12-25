"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Circle,
  CircleCheck,
  ExternalLink,
  Headphones,
  Layers,
  ListVideo,
  Loader2,
  Lock,
  LockOpen,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from "lucide-react";
import type { Level } from "@/lib/db";
import { channelPath, lessonPath } from "@/lib/slug";
import { LESSON_PRICE, OPEN_LEVEL } from "@/lib/lesson-lock";
import { channelLinkLabel, isPodcastId, lessonThumb } from "@/lib/media";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button, ButtonLink, IconButton, iconButtonClass } from "@/components/ui/Button";
import { bulkDeleteLessons, bulkUpdateLessons } from "../actions";

const LEVELS: readonly Level[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
const PAGE_SIZES = [20, 50, 100] as const;
const NO_CHANNEL = "Chưa rõ kênh";

const LEVEL_COLORS: Record<string, string> = {
  A: "border border-ok/25 bg-ok-soft text-ok-text",
  B: "border border-foreground/20 bg-card-2 text-foreground",
  C: "border border-grape/25 bg-grape-soft text-grape-text",
};

export type Filter = "all" | "published" | "draft" | "no_dict" | "open" | "locked";
export type MediaFilter = "all" | "video" | "podcast";
export type SortMode = "newest" | "oldest" | "title" | "level" | "sentences" | "duration";
export type PageSize = (typeof PAGE_SIZES)[number];

export type AdminLessonItem = {
  id: number;
  title: string;
  slug: string;
  videoId: string;
  coverUrl: string | null;
  level: Level;
  published: boolean;
  dictation: boolean;
  open: boolean;
  channel: string | null;
  channelUrl: string | null;
  channelAvatar: string | null;
  sentenceCount: number;
  duration: number;
  createdAt: string;
};

export type InitialLessonsQuery = {
  q: string;
  f: Filter;
  lv: Level | null;
  media: MediaFilter;
  ch: string | null;
  sort: SortMode;
  page: number;
  per: PageSize;
};

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "published", label: "Đã đăng" },
  { id: "draft", label: "Nháp" },
  { id: "open", label: "Đang mở" },
  { id: "locked", label: "Đang khoá" },
  { id: "no_dict", label: "Tắt Dictation" },
];

const SORTS: { id: SortMode; label: string }[] = [
  { id: "newest", label: "Mới nhất" },
  { id: "oldest", label: "Cũ nhất" },
  { id: "title", label: "Tên A → Z" },
  { id: "level", label: "Trình độ A1 → C2" },
  { id: "sentences", label: "Nhiều câu nhất" },
  { id: "duration", label: "Dài nhất" },
];

const fmtDur = (sec: number) => {
  if (!sec || sec <= 0) return "";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

type ChannelEntry = {
  name: string;
  url: string | null;
  avatar: string | null;
  isPodcast: boolean;
  total: number;
  published: number;
  drafts: number;
};

function buildChannels(lessons: AdminLessonItem[]): ChannelEntry[] {
  const map = new Map<string, ChannelEntry>();
  for (const l of lessons) {
    const name = l.channel?.trim() || NO_CHANNEL;
    let g = map.get(name);
    if (!g) {
      g = { name, url: null, avatar: null, isPodcast: false, total: 0, published: 0, drafts: 0 };
      map.set(name, g);
    }
    g.url ||= l.channelUrl || null;
    g.avatar ||= l.channelAvatar || null;
    g.isPodcast ||= isPodcastId(l.videoId);
    g.total++;
    if (l.published) g.published++;
    else g.drafts++;
  }
  return [...map.values()].sort(
    (a, b) => +(a.name === NO_CHANNEL) - +(b.name === NO_CHANNEL) || b.total - a.total || a.name.localeCompare(b.name, "de"),
  );
}

function compareLessons(a: AdminLessonItem, b: AdminLessonItem, sort: SortMode): number {
  switch (sort) {
    case "oldest":
      return a.createdAt.localeCompare(b.createdAt) || a.id - b.id;
    case "title":
      return a.title.localeCompare(b.title, "de") || b.id - a.id;
    case "level":
      return LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) || b.id - a.id;
    case "sentences":
      return b.sentenceCount - a.sentenceCount || b.id - a.id;
    case "duration":
      return b.duration - a.duration || b.id - a.id;
    default:
      return b.createdAt.localeCompare(a.createdAt) || b.id - a.id;
  }
}

function matchesQuery(l: AdminLessonItem, qNorm: string): boolean {
  if (!qNorm) return true;
  const idMatch = qNorm.replace(/^#/, "");
  if (/^\d+$/.test(idMatch) && String(l.id) === idMatch) return true;
  return (
    l.title.toLowerCase().includes(qNorm) ||
    (l.channel?.toLowerCase().includes(qNorm) ?? false) ||
    l.slug.toLowerCase().includes(qNorm) ||
    l.videoId.toLowerCase().includes(qNorm)
  );
}

const matchesFilter: Record<Filter, (l: AdminLessonItem) => boolean> = {
  all: () => true,
  published: (l) => l.published,
  draft: (l) => !l.published,
  no_dict: (l) => !l.dictation,
  open: (l) => l.open,
  locked: (l) => !l.open,
};

/** Danh sách nút trang gọn (vd: [1, "...", 4, 5, 6, "...", 12]) */
function pageWindow(current: number, total: number): (number | "dots")[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const out: (number | "dots")[] = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) out.push("dots");
  for (let p = left; p <= right; p++) out.push(p);
  if (right < total - 1) out.push("dots");
  out.push(total);
  return out;
}

function IndeterminateCheckbox({
  checked,
  indeterminate,
  onChange,
  disabled,
  "aria-label": ariaLabel,
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={onChange}
      aria-label={ariaLabel}
      className="size-4 shrink-0 cursor-pointer rounded accent-accent disabled:cursor-not-allowed disabled:opacity-40"
    />
  );
}

export default function LessonsManager({
  lessons,
  initialQuery,
}: {
  lessons: AdminLessonItem[];
  initialQuery: InitialLessonsQuery;
}) {
  const [q, setQ] = useState(initialQuery.q);
  const [filter, setFilter] = useState<Filter>(initialQuery.f);
  const [lv, setLv] = useState<Level | null>(initialQuery.lv);
  const [media, setMedia] = useState<MediaFilter>(initialQuery.media);
  const [channel, setChannel] = useState<string | null>(initialQuery.ch);
  const [sort, setSort] = useState<SortMode>(initialQuery.sort);
  const [page, setPage] = useState<number>(initialQuery.page);
  const [perPage, setPerPage] = useState<PageSize>(initialQuery.per);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [pendingIds, setPendingIds] = useState<Set<number>>(() => new Set());
  const [isBulkPending, startTransition] = useTransition();
  const lastClickedId = useRef<number | null>(null);
  const listCardRef = useRef<HTMLDivElement>(null);
  const [ask, confirmDialog] = useConfirm();

  const lessonById = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);
  const activeSelected = useMemo(() => {
    const next = new Set<number>();
    for (const id of selected) if (lessonById.has(id)) next.add(id);
    return next;
  }, [lessonById, selected]);

  const allChannels = useMemo(() => buildChannels(lessons), [lessons]);
  const railChannels = useMemo(
    () =>
      media === "all"
        ? allChannels
        : allChannels.filter((c) => (media === "podcast" ? c.isPodcast : !c.isPodcast)),
    [allChannels, media],
  );

  // Kênh đang chọn (nếu vẫn tồn tại trong danh sách kênh hiện hành)
  const activeChannel = useMemo(
    () => (channel ? railChannels.find((c) => c.name === channel) ?? null : null),
    [channel, railChannels],
  );
  const activeChannelName = activeChannel?.name ?? null;

  const mediaCounts = useMemo(() => {
    const podcast = lessons.filter((l) => isPodcastId(l.videoId)).length;
    return { all: lessons.length, video: lessons.length - podcast, podcast };
  }, [lessons]);

  // Phạm vi theo kênh + loại nguồn (để đếm chip trạng thái chính xác trong ngữ cảnh kênh đang chọn)
  const inScope = useMemo(
    () =>
      lessons.filter((l) => {
        if (media === "podcast" && !isPodcastId(l.videoId)) return false;
        if (media === "video" && isPodcastId(l.videoId)) return false;
        if (activeChannelName && (l.channel?.trim() || NO_CHANNEL) !== activeChannelName) return false;
        return true;
      }),
    [lessons, media, activeChannelName],
  );

  const statusCounts = useMemo<Record<Filter, number>>(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, inScope.filter(matchesFilter[f.id]).length])) as Record<Filter, number>,
    [inScope],
  );

  const qNorm = q.trim().toLowerCase();

  const beforeLevel = useMemo(
    () =>
      inScope.filter(
        (l) =>
          matchesFilter[filter](l) &&
          matchesQuery(l, qNorm),
      ),
    [inScope, filter, qNorm],
  );

  const levelCounts = useMemo(() => {
    const map: Record<Level, number> = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 };
    for (const l of beforeLevel) map[l.level] = (map[l.level] ?? 0) + 1;
    return map;
  }, [beforeLevel]);

  const shown = useMemo(() => {
    const list = lv ? beforeLevel.filter((l) => l.level === lv) : [...beforeLevel];
    list.sort((a, b) => compareLessons(a, b, sort));
    return list;
  }, [beforeLevel, lv, sort]);

  const totalPages = Math.max(1, Math.ceil(shown.length / perPage));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIdx = (safePage - 1) * perPage;
  const pageItems = useMemo(() => shown.slice(startIdx, startIdx + perPage), [shown, startIdx, perPage]);
  const pageIds = useMemo(() => pageItems.map((l) => l.id), [pageItems]);

  const currentHref = useMemo(() => {
    const p = new URLSearchParams();
    const qTrim = q.trim();
    if (qTrim) p.set("q", qTrim);
    if (filter !== "all") p.set("f", filter);
    if (lv) p.set("lv", lv);
    if (media !== "all") p.set("media", media);
    if (activeChannelName) p.set("ch", activeChannelName);
    if (sort !== "newest") p.set("sort", sort);
    if (safePage > 1) p.set("page", String(safePage));
    if (perPage !== 20) p.set("per", String(perPage));
    const s = p.toString();
    return s ? `/admin/lessons?${s}` : "/admin/lessons";
  }, [q, filter, lv, media, activeChannelName, sort, safePage, perPage]);

  useEffect(() => {
    if (window.location.pathname + window.location.search !== currentHref) {
      window.history.replaceState(null, "", currentHref);
    }
  }, [currentHref]);

  useEffect(() => {
    if (!activeSelected.size) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (document.querySelector('[role="alertdialog"]')) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      setSelected(new Set());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeSelected.size]);

  const pageSelectedCount = useMemo(
    () => pageItems.reduce((n, l) => n + (activeSelected.has(l.id) ? 1 : 0), 0),
    [pageItems, activeSelected],
  );
  const allPageSelected = pageItems.length > 0 && pageSelectedCount === pageItems.length;
  const somePageSelected = pageSelectedCount > 0 && !allPageSelected;

  const shownSelectedCount = useMemo(
    () => shown.reduce((n, l) => n + (activeSelected.has(l.id) ? 1 : 0), 0),
    [shown, activeSelected],
  );
  const allShownSelected = shown.length > 0 && shownSelectedCount === shown.length;

  const selectedLessons = useMemo(
    () => [...activeSelected].map((id) => lessonById.get(id)).filter((l): l is AdminLessonItem => !!l),
    [activeSelected, lessonById],
  );
  const selectedPubCount = selectedLessons.filter((l) => l.published).length;
  const selectedDraftCount = selectedLessons.length - selectedPubCount;
  const selectedDictCount = selectedLessons.filter((l) => l.dictation).length;
  const selectedOpenCount = selectedLessons.filter((l) => l.open).length;
  const selectedLockedCount = selectedLessons.length - selectedOpenCount;
  const selectedNoDictCount = selectedLessons.length - selectedDictCount;

  const hasFilters = Boolean(q.trim() || filter !== "all" || lv || media !== "all" || activeChannelName);

  const editHref = (id: number) =>
    currentHref === "/admin/lessons" ? `/admin/${id}` : `/admin/${id}?back=${encodeURIComponent(currentHref)}`;

  const goToPage = (next: number) => {
    const clamped = Math.min(Math.max(1, next), totalPages);
    setPage(clamped);
    listCardRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  const pickChannel = (name: string | null) => {
    setChannel(name);
    setPage(1);
    lastClickedId.current = null;
  };

  const pickMedia = (m: MediaFilter) => {
    setMedia(m);
    setPage(1);
    lastClickedId.current = null;
  };

  const toggleOne = (id: number, shiftKey: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const shouldSelect = !next.has(id);
      if (shiftKey && lastClickedId.current !== null) {
        const a = pageIds.indexOf(lastClickedId.current);
        const b = pageIds.indexOf(id);
        if (a !== -1 && b !== -1) {
          const [start, end] = a < b ? [a, b] : [b, a];
          for (let i = start; i <= end; i++) {
            if (shouldSelect) next.add(pageIds[i]);
            else next.delete(pageIds[i]);
          }
          return next;
        }
      }
      if (shouldSelect) next.add(id);
      else next.delete(id);
      return next;
    });
    lastClickedId.current = id;
  };

  const togglePageSelection = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        for (const id of pageIds) next.delete(id);
      } else {
        for (const id of pageIds) next.add(id);
      }
      return next;
    });
  };

  const selectAllMatching = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      for (const l of shown) next.add(l.id);
      return next;
    });
  };

  const clearSelection = () => {
    setSelected(new Set());
    lastClickedId.current = null;
  };

  const clearFilters = () => {
    setQ("");
    setFilter("all");
    setLv(null);
    setMedia("all");
    setChannel(null);
    setPage(1);
  };

  const runPatch = (ids: number[], patch: { published?: boolean; dictation?: boolean; open?: boolean; level?: Level }) => {
    if (!ids.length) return;
    setPendingIds((prev) => new Set([...prev, ...ids]));
    startTransition(async () => {
      try {
        await bulkUpdateLessons(ids, patch);
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev);
          for (const id of ids) next.delete(id);
          return next;
        });
      }
    });
  };

  const runDelete = (ids: number[], clearAfter: boolean) => {
    if (!ids.length) return;
    setPendingIds((prev) => new Set([...prev, ...ids]));
    startTransition(async () => {
      try {
        await bulkDeleteLessons(ids);
        if (clearAfter) clearSelection();
        else {
          setSelected((prev) => {
            const next = new Set(prev);
            for (const id of ids) next.delete(id);
            return next;
          });
        }
      } finally {
        setPendingIds((prev) => {
          const next = new Set(prev);
          for (const id of ids) next.delete(id);
          return next;
        });
      }
    });
  };

  const onTogglePublishOne = async (l: AdminLessonItem) => {
    if (l.published) {
      const ok = await ask({
        title: "Chuyển về bản nháp?",
        text: `Bài “${l.title}” sẽ ẩn với người học cho tới khi đăng lại.`,
        ok: "Chuyển nháp",
      });
      if (!ok) return;
    }
    runPatch([l.id], { published: !l.published });
  };

  const onDeleteOne = async (l: AdminLessonItem) => {
    const ok = await ask({
      title: "Xác nhận xoá",
      text: `Xoá bài học “${l.title}”? Tiến độ học và điểm chính tả của bài này cũng sẽ bị xoá.`,
      ok: "Xoá",
      tone: "red",
      icon: <Trash2 className="size-5" />,
    });
    if (ok) runDelete([l.id], false);
  };

  const onBulkUnpublish = async () => {
    const pubIds = selectedLessons.filter((l) => l.published).map((l) => l.id);
    if (!pubIds.length) return;
    const ok = await ask({
      title: `Chuyển ${pubIds.length} bài về bản nháp?`,
      text: "Các bài này sẽ tạm ẩn với người học cho tới khi bạn đăng lại.",
      ok: "Chuyển nháp",
    });
    if (ok) runPatch(pubIds, { published: false });
  };

  const onBulkDelete = async () => {
    if (!selectedLessons.length) return;
    const preview = selectedLessons.slice(0, 5);
    const extra = selectedLessons.length - preview.length;
    const ok = await ask({
      title: `Xoá ${selectedLessons.length} bài học đã chọn?`,
      text: (
        <div className="flex flex-col gap-2">
          <p>Tiến độ học và điểm chính tả của các bài này cũng sẽ bị xoá vĩnh viễn:</p>
          <ul className="list-disc space-y-0.5 pl-4 text-xs text-foreground">
            {preview.map((l) => (
              <li key={l.id} className="truncate">
                {l.title}
              </li>
            ))}
            {extra > 0 && <li className="text-muted">…và {extra} bài khác</li>}
          </ul>
        </div>
      ),
      ok: `Xoá ${selectedLessons.length} bài`,
      tone: "red",
      icon: <Trash2 className="size-5" />,
    });
    if (ok) runDelete(selectedLessons.map((l) => l.id), true);
  };

  const pages = pageWindow(safePage, totalPages);
  const rangeStart = shown.length ? startIdx + 1 : 0;
  const rangeEnd = Math.min(startIdx + perPage, shown.length);

  return (
    <>
      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[260px_minmax(0,1fr)] xl:items-start">
        {/* Cột trái (Desktop xl+): Danh bạ kênh gọn cố định trong 1 màn hình */}
        <aside className="card sticky top-[4.5rem] hidden max-h-[calc(100vh-5.5rem)] flex-col overflow-hidden p-0 xl:flex" aria-label="Danh sách nguồn kênh">
          <div className="flex flex-col gap-2 border-b border-line bg-card-2/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold tracking-wide text-muted uppercase">Nguồn kênh</span>
              <span className="font-mono text-xs text-muted tabular-nums">{railChannels.length} kênh</span>
            </div>
            <div className="grid grid-cols-3 rounded-lg border border-line bg-sidebar p-0.5 text-[11px] font-semibold" role="group" aria-label="Lọc loại nguồn">
              <button
                type="button"
                aria-pressed={media === "all"}
                onClick={() => pickMedia("all")}
                className={`cursor-pointer rounded-md py-1 transition-colors ${media === "all" ? "bg-card-2 text-foreground" : "text-muted hover:text-foreground"}`}
              >
                Tất cả
              </button>
              <button
                type="button"
                aria-pressed={media === "video"}
                onClick={() => pickMedia("video")}
                className={`cursor-pointer rounded-md py-1 transition-colors ${media === "video" ? "bg-card-2 text-foreground" : "text-muted hover:text-foreground"}`}
              >
                Video
              </button>
              <button
                type="button"
                aria-pressed={media === "podcast"}
                onClick={() => pickMedia("podcast")}
                className={`cursor-pointer rounded-md py-1 transition-colors ${media === "podcast" ? "bg-card-2 text-foreground" : "text-muted hover:text-foreground"}`}
              >
                Podcast
              </button>
            </div>
          </div>

          <nav className="flex-1 overflow-y-auto p-1.5" aria-label="Chọn kênh">
            <button
              type="button"
              onClick={() => pickChannel(null)}
              aria-current={!activeChannelName ? "page" : undefined}
              className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
                !activeChannelName ? "bg-accent-soft font-semibold text-accent-text" : "text-foreground hover:bg-card-2/70"
              }`}
            >
              <span className="icon-bubble tint-muted size-7 shrink-0 rounded-full">
                <Layers className="size-3.5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1 truncate">
                {media === "all" ? "Tất cả bài học" : media === "video" ? "Mọi video YouTube" : "Mọi tập Podcast"}
              </span>
              <span className="font-mono text-[11px] opacity-80 tabular-nums">
                {media === "all" ? mediaCounts.all : media === "video" ? mediaCounts.video : mediaCounts.podcast}
              </span>
            </button>

            <div className="my-1.5 border-t border-line/70" />

            <ul className="flex flex-col gap-0.5">
              {railChannels.map((c) => {
                const isActive = activeChannelName === c.name;
                const known = c.name !== NO_CHANNEL;
                return (
                  <li key={c.name}>
                    <button
                      type="button"
                      onClick={() => pickChannel(isActive ? null : c.name)}
                      aria-current={isActive ? "page" : undefined}
                      title={c.name}
                      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                        isActive ? "bg-accent-soft font-semibold text-accent-text" : "text-foreground hover:bg-card-2/70"
                      }`}
                    >
                      {c.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.avatar} alt="" loading="lazy" className="size-7 shrink-0 rounded-full border border-line bg-card object-cover" />
                      ) : (
                        <span className="icon-bubble tint-muted size-7 shrink-0 rounded-full text-[11px] font-bold" aria-hidden>
                          {known ? c.name.charAt(0).toUpperCase() : "?"}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="truncate leading-tight">{c.name}</div>
                        <div className="mt-0.5 flex items-center gap-1 text-[10px] text-muted">
                          {c.isPodcast ? <Headphones className="size-2.5 shrink-0" aria-hidden /> : <Video className="size-2.5 shrink-0" aria-hidden />}
                          <span>{c.isPodcast ? "Podcast" : "YouTube"}</span>
                          {c.drafts > 0 && <span className="text-amber">· {c.drafts} nháp</span>}
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] opacity-75 tabular-nums">{c.total}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        {/* Cột phải: Bộ lọc gọn + Bảng bài học phân trang */}
        <div className="flex min-w-0 flex-col gap-3">
          {/* Thanh lọc + tìm kiếm + sắp xếp */}
          <div className="card flex flex-col gap-2.5 p-3.5">
            <div className="flex flex-col gap-2">
              <div role="group" aria-label="Lọc trạng thái" className="flex flex-wrap gap-1.5">
                {FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={filter === f.id}
                    onClick={() => {
                      setFilter(f.id);
                      setPage(1);
                    }}
                    className="chip text-xs"
                  >
                    {f.label}
                    <span className="font-mono tabular-nums opacity-70">{statusCounts[f.id]}</span>
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="input-group min-w-0 flex-1 max-sm:basis-full sm:w-64">
                  <Search className="size-4 shrink-0 text-muted" aria-hidden />
                  <input
                    type="text"
                    value={q}
                    onChange={(e) => {
                      setQ(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Tìm tên bài, kênh, slug, #ID…"
                    aria-label="Tìm bài học"
                  />
                  {q && (
                    <button
                      type="button"
                      onClick={() => {
                        setQ("");
                        setPage(1);
                      }}
                      aria-label="Xoá từ khoá"
                      className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </label>
                <select
                  aria-label="Sắp xếp bài học"
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value as SortMode);
                    setPage(1);
                  }}
                  className="input min-h-10 cursor-pointer px-2.5 py-1.5 text-xs font-medium max-sm:flex-1"
                >
                  {SORTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Chọn nguồn & kênh trên màn < xl (mobile / tablet / laptop nhỏ) */}
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-2.5 text-xs xl:hidden">
              <div role="group" aria-label="Lọc loại nguồn" className="flex items-center gap-1.5">
                <button type="button" aria-pressed={media === "all"} onClick={() => pickMedia("all")} className="chip px-2.5 py-1 text-xs">
                  Mọi nguồn
                </button>
                <button type="button" aria-pressed={media === "video"} onClick={() => pickMedia("video")} className="chip px-2.5 py-1 text-xs">
                  <Video className="size-3.5" aria-hidden /> Video
                  <span className="font-mono tabular-nums opacity-70">{mediaCounts.video}</span>
                </button>
                <button type="button" aria-pressed={media === "podcast"} onClick={() => pickMedia("podcast")} className="chip px-2.5 py-1 text-xs">
                  <Headphones className="size-3.5" aria-hidden /> Podcast
                  <span className="font-mono tabular-nums opacity-70">{mediaCounts.podcast}</span>
                </button>
              </div>
              <select
                aria-label="Chọn kênh"
                value={activeChannelName ?? ""}
                onChange={(e) => pickChannel(e.target.value || null)}
                className="input min-h-8 min-w-0 flex-1 cursor-pointer px-2.5 py-1 text-xs font-medium sm:max-w-xs"
              >
                <option value="">Tất cả kênh ({railChannels.length})</option>
                {railChannels.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} ({c.total})
                  </option>
                ))}
              </select>
            </div>

            {/* Hàng trình độ A1–C2 + nút xoá bộ lọc */}
            <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 text-xs">
              <span className="mr-0.5 font-medium text-muted">Trình độ:</span>
              <button
                type="button"
                aria-pressed={!lv}
                onClick={() => {
                  setLv(null);
                  setPage(1);
                }}
                className="chip px-2.5 py-1 text-xs"
              >
                Tất cả
              </button>
              {LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={lv === level}
                  onClick={() => {
                    setLv(lv === level ? null : level);
                    setPage(1);
                  }}
                  className="chip px-2.5 py-1 text-xs"
                >
                  {level}
                  <span className="font-mono tabular-nums opacity-70">{levelCounts[level]}</span>
                </button>
              ))}
              {hasFilters && (
                <button type="button" onClick={clearFilters} className="ml-auto cursor-pointer text-xs font-semibold text-link hover:underline">
                  Xoá bộ lọc ({shown.length}/{lessons.length})
                </button>
              )}
            </div>
          </div>

          {/* Banner ngữ cảnh khi đang xem 1 kênh cụ thể */}
          {activeChannel && (
            <div className="card flex flex-wrap items-center gap-3 bg-card-2/40 px-4 py-2.5">
              {activeChannel.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={activeChannel.avatar} alt="" className="size-9 shrink-0 rounded-full border border-line bg-card object-cover" />
              ) : (
                <span className="icon-bubble tint-muted size-9 shrink-0 rounded-full text-xs font-bold" aria-hidden>
                  {activeChannel.name !== NO_CHANNEL ? activeChannel.name.charAt(0).toUpperCase() : "?"}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-bold text-foreground">{activeChannel.name}</h2>
                <p className="font-mono text-xs text-muted tabular-nums">
                  {activeChannel.total} bài · {activeChannel.published} đã đăng{activeChannel.drafts ? ` · ${activeChannel.drafts} nháp` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {activeChannel.name !== NO_CHANNEL && activeChannel.published > 0 && (
                  <ButtonLink href={channelPath(activeChannel.name)} variant="ghost" size="sm" className="text-muted">
                    Trang kênh
                  </ButtonLink>
                )}
                {activeChannel.url && (
                  <a
                    href={activeChannel.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={iconButtonClass("size-8 rounded-lg text-muted hover:text-foreground")}
                    title={channelLinkLabel(activeChannel.url) === "YouTube" ? "Kênh trên YouTube" : "Trang web kênh"}
                    aria-label={`${activeChannel.name} — ${channelLinkLabel(activeChannel.url)}`}
                  >
                    <ExternalLink className="size-4" />
                  </a>
                )}
                <Button size="sm" variant="ghost" onClick={() => pickChannel(null)}>
                  <X className="size-3.5" aria-hidden /> Xem mọi kênh
                </Button>
              </div>
            </div>
          )}

          <p className="px-1 text-xs text-muted">
            Bài {OPEN_LEVEL} mặc định mở, trình độ khác mặc định khoá: người học trả {LESSON_PRICE} Exp để mở. Bấm nhãn Mở / Khoá để đổi từng bài, hoặc chọn nhiều bài
            để đổi một lượt.
          </p>

          {/* Thẻ bảng bài học phân trang */}
          <div ref={listCardRef} className="card scroll-mt-20 overflow-hidden p-0">
            {/* Tiêu đề bảng + chọn trang này */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-card-2/50 px-3.5 py-2.5 text-xs sm:px-4">
              <div className="flex items-center gap-2.5">
                <IndeterminateCheckbox
                  checked={allPageSelected}
                  indeterminate={somePageSelected}
                  onChange={togglePageSelection}
                  disabled={!pageItems.length}
                  aria-label={`Chọn ${pageItems.length} bài trên trang này`}
                />
                <span className="font-semibold text-foreground">
                  {shown.length > 0 ? `Hiển thị ${rangeStart}–${rangeEnd} / ${shown.length} bài` : "0 bài học"}
                </span>
                <span className="hidden text-muted md:inline">· Giữ Shift + click để chọn dải</span>
              </div>
              <div className="flex items-center gap-2">
                {activeSelected.size > 0 && (
                  <button type="button" onClick={clearSelection} className="cursor-pointer font-semibold text-link hover:underline">
                    Bỏ chọn ({activeSelected.size})
                  </button>
                )}
                <select
                  aria-label="Số bài mỗi trang"
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value) as PageSize);
                    setPage(1);
                  }}
                  className="input min-h-7 cursor-pointer px-2 py-0.5 text-xs font-medium"
                >
                  {PAGE_SIZES.map((n) => (
                    <option key={n} value={n}>
                      {n} / trang
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Thanh chọn toàn bộ kết quả khớp lọc kiểu Gmail */}
            {allPageSelected && shown.length > pageItems.length && (
              <div className="flex flex-wrap items-center justify-center gap-2 border-b border-line bg-accent-soft/60 px-4 py-2 text-xs text-foreground">
                {allShownSelected ? (
                  <>
                    <span>
                      Đã chọn toàn bộ <strong className="font-mono tabular-nums">{shown.length}</strong> bài khớp bộ lọc.
                    </span>
                    <button type="button" onClick={clearSelection} className="cursor-pointer font-semibold text-link hover:underline">
                      Bỏ chọn tất cả
                    </button>
                  </>
                ) : (
                  <>
                    <span>
                      Đã chọn <strong className="font-mono tabular-nums">{pageItems.length}</strong> bài trên trang này.
                    </span>
                    <button type="button" onClick={selectAllMatching} className="cursor-pointer font-semibold text-link hover:underline">
                      Chọn tất cả {shown.length} bài khớp bộ lọc
                    </button>
                  </>
                )}
              </div>
            )}

            {pageItems.length ? (
              <ul className="divide-y divide-line">
                {pageItems.map((l) => {
                  const dur = fmtDur(l.duration);
                  const isSelected = activeSelected.has(l.id);
                  const busy = pendingIds.has(l.id);
                  return (
                    <li
                      key={l.id}
                      className={`flex flex-wrap items-center gap-3 px-3.5 py-2.5 transition-colors sm:px-4 ${
                        isSelected ? "bg-accent/8 hover:bg-accent/12" : "hover:bg-card-2/50"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleOne(l.id, e.shiftKey);
                        }}
                        aria-label={`Chọn bài ${l.title}`}
                        className="size-4 shrink-0 cursor-pointer rounded accent-accent"
                      />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={lessonThumb(l)}
                        alt=""
                        loading="lazy"
                        className="h-11 w-[4.5rem] shrink-0 rounded-md bg-card-2 object-cover"
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <Link href={editHref(l.id)} className="truncate text-sm font-semibold text-foreground hover:text-sec-text" title={l.title}>
                          {l.title}
                        </Link>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          <select
                            aria-label={`Trình độ bài ${l.title}`}
                            title="Đổi nhanh trình độ"
                            value={l.level}
                            disabled={busy}
                            onChange={(e) => runPatch([l.id], { level: e.target.value as Level })}
                            className={`badge cursor-pointer font-bold tabular-nums outline-none hover:ring-1 hover:ring-current/40 disabled:cursor-wait disabled:opacity-60 ${
                              LEVEL_COLORS[l.level[0]] ?? LEVEL_COLORS.A
                            }`}
                          >
                            {LEVELS.map((code) => (
                              <option key={code} value={code} className="bg-card text-foreground">
                                {code}
                              </option>
                            ))}
                          </select>
                          {!activeChannelName && l.channel && (
                            <button
                              type="button"
                              onClick={() => pickChannel(l.channel)}
                              title={`Lọc theo kênh ${l.channel}`}
                              className="max-w-48 cursor-pointer truncate font-medium text-foreground/80 hover:text-link hover:underline"
                            >
                              {l.channel}
                            </button>
                          )}
                          <span className="font-mono tabular-nums">{l.sentenceCount} câu</span>
                          {dur && <span className="font-mono tabular-nums">· {dur}</span>}
                          <span className="font-mono tabular-nums">
                            <span aria-hidden>· </span>
                            {l.createdAt.slice(0, 10).split("-").reverse().join(".")}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 max-sm:basis-full max-sm:justify-end">
                        <button
                          type="button"
                          disabled={busy}
                          aria-pressed={l.open}
                          title={l.open ? `Ai cũng học được — bấm để khoá (${LESSON_PRICE} Exp)` : `Phải trả ${LESSON_PRICE} Exp — bấm để mở cho mọi người`}
                          onClick={() => runPatch([l.id], { open: !l.open })}
                          className={`badge min-h-7 cursor-pointer gap-1 px-2 transition-shadow hover:ring-1 hover:ring-current/40 disabled:cursor-wait disabled:opacity-60 ${
                            l.open ? "badge-ok" : "badge-gold"
                          }`}
                        >
                          {l.open ? <LockOpen className="size-3.5" aria-hidden /> : <Lock className="size-3.5" aria-hidden />}
                          {l.open ? "Mở" : "Khoá"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-pressed={l.dictation}
                          title={l.dictation ? "Đang bật Dictation — bấm để tắt" : "Đang tắt Dictation — bấm để bật"}
                          onClick={() => runPatch([l.id], { dictation: !l.dictation })}
                          className={`badge min-h-7 cursor-pointer px-2 transition-shadow hover:ring-1 hover:ring-current/40 disabled:cursor-wait disabled:opacity-60 ${
                            l.dictation ? "badge-gem" : "badge-muted opacity-70"
                          }`}
                        >
                          {l.dictation ? "Dictation" : "Tắt Dict"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          aria-pressed={l.published}
                          title={l.published ? "Bấm để chuyển về bản nháp" : "Bấm để đăng công khai"}
                          onClick={() => onTogglePublishOne(l)}
                          className={`badge hit-44 min-h-7 cursor-pointer gap-1 px-2.5 transition-shadow hover:ring-1 hover:ring-current/40 disabled:cursor-wait disabled:opacity-70 ${
                            l.published ? "badge-ok" : "badge-muted"
                          }`}
                        >
                          {busy ? (
                            <Loader2 className="size-3.5 animate-spin" aria-hidden />
                          ) : l.published ? (
                            <CircleCheck className="size-3.5" aria-hidden />
                          ) : (
                            <Circle className="size-3.5" aria-hidden />
                          )}
                          {busy ? "Đang lưu…" : l.published ? "Đã đăng" : "Nháp"}
                        </button>
                        <ButtonLink href={lessonPath(l.slug)} variant="ghost" size="sm">
                          Xem
                        </ButtonLink>
                        <ButtonLink href={editHref(l.id)} size="sm">
                          Sửa
                        </ButtonLink>
                        <IconButton
                          aria-label={`Xoá bài ${l.title}`}
                          title="Xoá bài học"
                          disabled={busy}
                          onClick={() => onDeleteOne(l)}
                          className="size-8 rounded-lg text-muted hover:bg-red-500/10 hover:text-red-400"
                        >
                          <Trash2 className="size-4" />
                        </IconButton>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="empty">
                <span className="icon-bubble tint-muted">
                  <ListVideo className="size-5" aria-hidden />
                </span>
                {lessons.length ? (
                  <>
                    <p>Không có bài nào khớp bộ lọc.</p>
                    <Button size="sm" onClick={clearFilters}>
                      Xoá bộ lọc
                    </Button>
                  </>
                ) : (
                  <>
                    <p>Chưa có bài học nào.</p>
                    <ButtonLink href="/admin/new" size="sm">
                      <Plus className="size-4" /> Bài mới
                    </ButtonLink>
                  </>
                )}
              </div>
            )}

            {/* Thanh phân trang */}
            {totalPages > 1 && (
              <nav
                aria-label="Phân trang bài học"
                className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-card-2/40 px-3.5 py-2.5 text-xs sm:px-4"
              >
                <span className="font-mono text-muted tabular-nums">
                  Trang {safePage} / {totalPages} · {shown.length} bài
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={safePage <= 1}
                    onClick={() => goToPage(safePage - 1)}
                    aria-label="Trang trước"
                  >
                    <ChevronLeft className="size-4" aria-hidden />
                    <span className="max-sm:hidden">Trước</span>
                  </Button>
                  {pages.map((p, idx) =>
                    p === "dots" ? (
                      <span key={`d-${idx}`} className="px-1.5 text-muted select-none">
                        …
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => goToPage(p)}
                        aria-current={p === safePage ? "page" : undefined}
                        className={`inline-flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg px-2 font-mono text-xs font-semibold tabular-nums transition-colors ${
                          p === safePage
                            ? "bg-foreground text-background"
                            : "text-muted hover:bg-card-2 hover:text-foreground"
                        }`}
                      >
                        {p}
                      </button>
                    ),
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={safePage >= totalPages}
                    onClick={() => goToPage(safePage + 1)}
                    aria-label="Trang sau"
                  >
                    <span className="max-sm:hidden">Sau</span>
                    <ChevronRight className="size-4" aria-hidden />
                  </Button>
                </div>
              </nav>
            )}
          </div>
        </div>
      </div>

      {/* Thanh tác vụ hàng loạt nổi */}
      {selectedLessons.length > 0 && (
        <div
          role="region"
          aria-label="Thao tác hàng loạt"
          className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 lg:bottom-4"
        >
          <div className="card flex flex-wrap items-center justify-between gap-2.5 border-accent/45 bg-card/95 p-3 shadow-xl backdrop-blur-md">
            <div className="flex items-center gap-2.5">
              <span className="badge badge-accent px-2.5 py-1 font-mono text-xs font-bold tabular-nums">
                Đã chọn {selectedLessons.length} bài
              </span>
              <button
                type="button"
                disabled={isBulkPending}
                onClick={clearSelection}
                className="cursor-pointer text-xs font-semibold text-muted hover:text-foreground disabled:opacity-50"
              >
                Bỏ chọn (Esc)
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedDraftCount > 0 && (
                <Button
                  size="sm"
                  variant="soft"
                  disabled={isBulkPending}
                  onClick={() => runPatch(selectedLessons.filter((l) => !l.published).map((l) => l.id), { published: true })}
                >
                  Đăng ({selectedDraftCount})
                </Button>
              )}
              {selectedPubCount > 0 && (
                <Button size="sm" disabled={isBulkPending} onClick={onBulkUnpublish}>
                  Chuyển nháp ({selectedPubCount})
                </Button>
              )}
              {selectedLockedCount > 0 && (
                <Button
                  size="sm"
                  disabled={isBulkPending}
                  onClick={() => runPatch(selectedLessons.filter((l) => !l.open).map((l) => l.id), { open: true })}
                >
                  <LockOpen className="size-3.5" aria-hidden /> Mở khoá ({selectedLockedCount})
                </Button>
              )}
              {selectedOpenCount > 0 && (
                <Button
                  size="sm"
                  disabled={isBulkPending}
                  onClick={() => runPatch(selectedLessons.filter((l) => l.open).map((l) => l.id), { open: false })}
                >
                  <Lock className="size-3.5" aria-hidden /> Khoá ({selectedOpenCount})
                </Button>
              )}
              {selectedNoDictCount > 0 && (
                <Button
                  size="sm"
                  disabled={isBulkPending}
                  onClick={() => runPatch(selectedLessons.filter((l) => !l.dictation).map((l) => l.id), { dictation: true })}
                >
                  Bật Dictation ({selectedNoDictCount})
                </Button>
              )}
              {selectedDictCount > 0 && (
                <Button
                  size="sm"
                  disabled={isBulkPending}
                  onClick={() => runPatch(selectedLessons.filter((l) => l.dictation).map((l) => l.id), { dictation: false })}
                >
                  Tắt Dictation ({selectedDictCount})
                </Button>
              )}
              <select
                aria-label="Đổi trình độ hàng loạt"
                defaultValue=""
                disabled={isBulkPending}
                onChange={(e) => {
                  const nextLevel = e.target.value as Level;
                  e.target.value = "";
                  if (nextLevel) runPatch(selectedLessons.map((l) => l.id), { level: nextLevel });
                }}
                className="input min-h-8 cursor-pointer px-2.5 py-1 text-xs font-semibold"
              >
                <option value="">Đổi trình độ…</option>
                {LEVELS.map((code) => (
                  <option key={code} value={code}>
                    Đặt thành {code}
                  </option>
                ))}
              </select>
              <Button size="sm" variant="red" disabled={isBulkPending} onClick={onBulkDelete}>
                {isBulkPending ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Trash2 className="size-3.5" aria-hidden />}
                {isBulkPending ? "Đang xử lý…" : `Xoá ${selectedLessons.length} bài`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {confirmDialog}
    </>
  );
}
