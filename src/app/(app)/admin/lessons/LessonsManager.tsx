"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ChevronsDownUp,
  ChevronsUpDown,
  Circle,
  CircleCheck,
  ExternalLink,
  FolderKanban,
  Headphones,
  LayoutList,
  ListVideo,
  Loader2,
  Plus,
  Search,
  Trash2,
  Video,
  X,
} from "lucide-react";
import type { Level } from "@/lib/db";
import { channelPath, lessonPath } from "@/lib/slug";
import { channelLinkLabel, isPodcastId, lessonThumb } from "@/lib/media";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button, ButtonLink, IconButton, iconButtonClass } from "@/components/ui/Button";
import { bulkDeleteLessons, bulkUpdateLessons } from "../actions";

const LEVELS: readonly Level[] = ["A1", "A2", "B1", "B2", "C1", "C2"];
const NO_CHANNEL = "Chưa rõ kênh";

const LEVEL_COLORS: Record<string, string> = {
  A: "border border-ok/25 bg-ok-soft text-ok-text",
  B: "border border-foreground/20 bg-card-2 text-foreground",
  C: "border border-grape/25 bg-grape-soft text-grape-text",
};

export type Filter = "all" | "published" | "draft" | "no_dict";
export type MediaFilter = "all" | "video" | "podcast";
export type ViewMode = "channel" | "table";
export type SortMode = "newest" | "oldest" | "title" | "level" | "sentences" | "duration";

export type AdminLessonItem = {
  id: number;
  title: string;
  slug: string;
  videoId: string;
  coverUrl: string | null;
  level: Level;
  published: boolean;
  dictation: boolean;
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
  view: ViewMode;
  sort: SortMode;
};

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "published", label: "Đã đăng" },
  { id: "draft", label: "Nháp" },
  { id: "no_dict", label: "Tắt Dictation" },
];

const SORTS: { id: SortMode; label: string }[] = [
  { id: "newest", label: "Mới nhất" },
  { id: "oldest", label: "Cũ nhất" },
  { id: "title", label: "Tên A → Z" },
  { id: "level", label: "Trình độ A1 → C2" },
  { id: "sentences", label: "Nhiều câu nhất" },
  { id: "duration", label: "Thời lượng dài nhất" },
];

const fmtDur = (sec: number) => {
  if (!sec || sec <= 0) return "";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

type Group = { name: string; url: string | null; avatar: string | null; lessons: AdminLessonItem[] };

function byChannel(lessons: AdminLessonItem[]): Group[] {
  const map = new Map<string, Group>();
  for (const l of lessons) {
    const name = l.channel?.trim() || NO_CHANNEL;
    let g = map.get(name);
    if (!g) {
      g = { name, url: null, avatar: null, lessons: [] };
      map.set(name, g);
    }
    g.url ||= l.channelUrl || null;
    g.avatar ||= l.channelAvatar || null;
    g.lessons.push(l);
  }
  return [...map.values()].sort(
    (a, b) => +(a.name === NO_CHANNEL) - +(b.name === NO_CHANNEL) || b.lessons.length - a.lessons.length || a.name.localeCompare(b.name, "de"),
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
  const [view, setView] = useState<ViewMode>(initialQuery.view);
  const [sort, setSort] = useState<SortMode>(initialQuery.sort);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const [selected, setSelected] = useState<Set<number>>(() => new Set());
  const [pendingIds, setPendingIds] = useState<Set<number>>(() => new Set());
  const [isBulkPending, startTransition] = useTransition();
  const lastClickedId = useRef<number | null>(null);
  const [ask, confirmDialog] = useConfirm();

  const lessonById = useMemo(() => new Map(lessons.map((l) => [l.id, l])), [lessons]);
  const activeSelected = useMemo(() => {
    const next = new Set<number>();
    for (const id of selected) if (lessonById.has(id)) next.add(id);
    return next;
  }, [lessonById, selected]);

  const currentHref = useMemo(() => {
    const p = new URLSearchParams();
    const qTrim = q.trim();
    if (qTrim) p.set("q", qTrim);
    if (filter !== "all") p.set("f", filter);
    if (lv) p.set("lv", lv);
    if (media !== "all") p.set("media", media);
    if (view !== "channel") p.set("view", view);
    if (sort !== "newest") p.set("sort", sort);
    const s = p.toString();
    return s ? `/admin/lessons?${s}` : "/admin/lessons";
  }, [q, filter, lv, media, view, sort]);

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

  const counts = useMemo<Record<Filter, number>>(
    () => ({
      all: lessons.length,
      published: lessons.filter((l) => l.published).length,
      draft: lessons.filter((l) => !l.published).length,
      no_dict: lessons.filter((l) => !l.dictation).length,
    }),
    [lessons],
  );

  const mediaCounts = useMemo(() => {
    const podcast = lessons.filter((l) => isPodcastId(l.videoId)).length;
    return { all: lessons.length, video: lessons.length - podcast, podcast };
  }, [lessons]);

  const qNorm = q.trim().toLowerCase();

  const beforeLevel = useMemo(
    () =>
      lessons.filter(
        (l) =>
          (filter === "all" || (filter === "published" ? l.published : filter === "draft" ? !l.published : !l.dictation)) &&
          (media === "all" || (media === "podcast" ? isPodcastId(l.videoId) : !isPodcastId(l.videoId))) &&
          matchesQuery(l, qNorm),
      ),
    [lessons, filter, media, qNorm],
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

  const groups = useMemo(() => byChannel(shown), [shown]);

  const orderedVisibleIds = useMemo(
    () => (view === "channel" ? groups.flatMap((g) => g.lessons.map((l) => l.id)) : shown.map((l) => l.id)),
    [view, groups, shown],
  );

  const shownSelectedCount = useMemo(
    () => shown.reduce((n, l) => n + (activeSelected.has(l.id) ? 1 : 0), 0),
    [shown, activeSelected],
  );
  const allShownSelected = shown.length > 0 && shownSelectedCount === shown.length;
  const someShownSelected = shownSelectedCount > 0 && !allShownSelected;

  const selectedLessons = useMemo(
    () => [...activeSelected].map((id) => lessonById.get(id)).filter((l): l is AdminLessonItem => !!l),
    [activeSelected, lessonById],
  );
  const selectedPubCount = selectedLessons.filter((l) => l.published).length;
  const selectedDraftCount = selectedLessons.length - selectedPubCount;
  const selectedDictCount = selectedLessons.filter((l) => l.dictation).length;
  const selectedNoDictCount = selectedLessons.length - selectedDictCount;

  const allCollapsed = groups.length > 0 && groups.every((g) => collapsed.has(g.name));
  const hasFilters = Boolean(q.trim() || filter !== "all" || lv || media !== "all");

  const editHref = (id: number) =>
    currentHref === "/admin/lessons" ? `/admin/${id}` : `/admin/${id}?back=${encodeURIComponent(currentHref)}`;

  const toggleOne = (id: number, shiftKey: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const shouldSelect = !next.has(id);
      if (shiftKey && lastClickedId.current !== null) {
        const a = orderedVisibleIds.indexOf(lastClickedId.current);
        const b = orderedVisibleIds.indexOf(id);
        if (a !== -1 && b !== -1) {
          const [start, end] = a < b ? [a, b] : [b, a];
          for (let i = start; i <= end; i++) {
            if (shouldSelect) next.add(orderedVisibleIds[i]);
            else next.delete(orderedVisibleIds[i]);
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

  const toggleGroup = (ids: number[]) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const allIn = ids.every((id) => next.has(id));
      for (const id of ids) {
        if (allIn) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };

  const toggleAllShown = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allShownSelected) {
        for (const l of shown) next.delete(l.id);
      } else {
        for (const l of shown) next.add(l.id);
      }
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
  };

  const toggleChannelCollapse = (name: string) => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const toggleAllChannels = () => {
    if (allCollapsed) setCollapsed(new Set());
    else setCollapsed(new Set(groups.map((g) => g.name)));
  };

  const runPatch = (ids: number[], patch: { published?: boolean; dictation?: boolean; level?: Level }) => {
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

  const renderRow = (l: AdminLessonItem, showChannel = false) => {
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
            {showChannel && l.channel && <span className="max-w-52 truncate font-medium text-foreground/80">{l.channel}</span>}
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
  };

  return (
    <>
      {/* Thanh lọc + tìm kiếm tức thì + sắp xếp + chọn nhiều */}
      <div className="card flex flex-col gap-3 p-3.5">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div role="group" aria-label="Lọc trạng thái" className="scroll-row flex gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className="chip text-xs"
              >
                {f.label}
                <span className="font-mono tabular-nums opacity-70">{counts[f.id]}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="input-group min-w-0 flex-1 max-sm:basis-full sm:w-64">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm tên bài, kênh, slug, #ID…"
                aria-label="Tìm bài học"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ("")}
                  aria-label="Xoá từ khoá"
                  className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </label>
            <div className="inline-flex rounded-lg border border-line bg-sidebar p-0.5 max-sm:w-full" role="group" aria-label="Chế độ hiển thị">
              <button
                type="button"
                aria-pressed={view === "channel"}
                onClick={() => setView("channel")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors max-sm:flex-1 max-sm:justify-center ${
                  view === "channel" ? "bg-card-2 text-foreground" : "text-muted hover:text-foreground"
                }`}
                title="Nhóm theo nguồn kênh"
              >
                <FolderKanban className="size-3.5" aria-hidden /> Theo kênh
              </button>
              <button
                type="button"
                aria-pressed={view === "table"}
                onClick={() => setView("table")}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors max-sm:flex-1 max-sm:justify-center ${
                  view === "table" ? "bg-card-2 text-foreground" : "text-muted hover:text-foreground"
                }`}
                title="Danh sách phẳng"
              >
                <LayoutList className="size-3.5" aria-hidden /> Danh sách
              </button>
            </div>
          </div>
        </div>

        {/* Hàng lọc loại nguồn + trình độ A1–C2 + sắp xếp */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 text-xs">
          <div role="group" aria-label="Lọc loại nguồn" className="mr-1.5 flex items-center gap-1.5">
            <button type="button" aria-pressed={media === "all"} onClick={() => setMedia("all")} className="chip px-2.5 py-1 text-xs">
              Mọi nguồn
            </button>
            <button type="button" aria-pressed={media === "video"} onClick={() => setMedia("video")} className="chip px-2.5 py-1 text-xs">
              <Video className="size-3.5" aria-hidden /> Video
              <span className="font-mono tabular-nums opacity-70">{mediaCounts.video}</span>
            </button>
            <button type="button" aria-pressed={media === "podcast"} onClick={() => setMedia("podcast")} className="chip px-2.5 py-1 text-xs">
              <Headphones className="size-3.5" aria-hidden /> Podcast
              <span className="font-mono tabular-nums opacity-70">{mediaCounts.podcast}</span>
            </button>
          </div>
          <span className="mr-0.5 font-medium text-muted">Trình độ:</span>
          <button type="button" aria-pressed={!lv} onClick={() => setLv(null)} className="chip px-2.5 py-1 text-xs">
            Tất cả
          </button>
          {LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={lv === level}
              onClick={() => setLv(lv === level ? null : level)}
              className="chip px-2.5 py-1 text-xs"
            >
              {level}
              <span className="font-mono tabular-nums opacity-70">{levelCounts[level]}</span>
            </button>
          ))}
          <div className="ml-auto flex flex-wrap items-center gap-2 max-sm:mt-1 max-sm:w-full">
            <select
              aria-label="Sắp xếp bài học"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
              className="input min-h-8 cursor-pointer px-2.5 py-1 text-xs font-medium max-sm:flex-1"
            >
              {SORTS.map((s) => (
                <option key={s.id} value={s.id}>
                  Sắp xếp: {s.label}
                </option>
              ))}
            </select>
            {hasFilters && (
              <button type="button" onClick={clearFilters} className="cursor-pointer text-xs font-semibold text-link hover:underline">
                Xoá bộ lọc ({shown.length}/{lessons.length})
              </button>
            )}
          </div>
        </div>

        {/* Hàng chọn hàng loạt & thu gọn kênh */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="check font-medium text-foreground">
              <IndeterminateCheckbox
                checked={allShownSelected}
                indeterminate={someShownSelected}
                onChange={toggleAllShown}
                disabled={!shown.length}
                aria-label={`Chọn tất cả ${shown.length} bài đang hiển thị`}
              />
              <span>
                {activeSelected.size > 0
                  ? `Đã chọn ${activeSelected.size} bài`
                  : `Chọn tất cả (${shown.length} bài)`}
              </span>
            </label>
            {activeSelected.size > 0 && (
              <button type="button" onClick={clearSelection} className="cursor-pointer font-semibold text-link hover:underline">
                Bỏ chọn
              </button>
            )}
            <span className="hidden text-muted sm:inline">· Giữ Shift + click để chọn nhanh theo dải</span>
          </div>
          {view === "channel" && groups.length > 1 && (
            <button
              type="button"
              onClick={toggleAllChannels}
              className="inline-flex cursor-pointer items-center gap-1 font-semibold text-muted hover:text-foreground"
            >
              {allCollapsed ? (
                <>
                  <ChevronsUpDown className="size-3.5" aria-hidden /> Mở rộng tất cả ({groups.length})
                </>
              ) : (
                <>
                  <ChevronsDownUp className="size-3.5" aria-hidden /> Thu gọn tất cả ({groups.length})
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Danh sách bài học */}
      {shown.length ? (
        view === "channel" ? (
          <div className="flex flex-col gap-3">
            {groups.map((g) => {
              const published = g.lessons.filter((l) => l.published).length;
              const drafts = g.lessons.length - published;
              const known = g.name !== NO_CHANNEL;
              const isOpen = !collapsed.has(g.name);
              const groupIds = g.lessons.map((l) => l.id);
              const selectedInGroup = groupIds.reduce((n, id) => n + (activeSelected.has(id) ? 1 : 0), 0);
              const groupAllSelected = groupIds.length > 0 && selectedInGroup === groupIds.length;
              const groupSomeSelected = selectedInGroup > 0 && !groupAllSelected;
              const linkLabel = channelLinkLabel(g.url);

              return (
                <div key={g.name} className="card overflow-hidden p-0">
                  <div className={`flex items-center gap-2.5 border-line bg-card-2/50 px-3.5 py-2 sm:px-4 ${isOpen ? "border-b" : ""}`}>
                    <IndeterminateCheckbox
                      checked={groupAllSelected}
                      indeterminate={groupSomeSelected}
                      onChange={() => toggleGroup(groupIds)}
                      aria-label={`Chọn tất cả ${g.lessons.length} bài của kênh ${g.name}`}
                    />
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => toggleChannelCollapse(g.name)}
                      className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-0.5 text-left"
                    >
                      {g.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={g.avatar} alt="" loading="lazy" className="size-8 shrink-0 rounded-full border border-line bg-card object-cover" />
                      ) : (
                        <span className="icon-bubble tint-muted size-8 shrink-0 rounded-full text-xs font-bold" aria-hidden>
                          {known ? g.name.charAt(0).toUpperCase() : "?"}
                        </span>
                      )}
                      <div className="flex min-w-0 flex-1 flex-col">
                        <h2 className="truncate text-sm font-bold text-foreground">{g.name}</h2>
                        <p className="truncate font-mono text-xs text-muted tabular-nums">
                          {g.lessons.length} bài · {published} đã đăng{drafts ? ` · ${drafts} nháp` : ""}
                          {selectedInGroup > 0 ? ` · đã chọn ${selectedInGroup}` : ""}
                        </p>
                      </div>
                    </button>
                    {known && (
                      <div className="flex shrink-0 items-center gap-1">
                        {published > 0 && (
                          <ButtonLink href={channelPath(g.name)} variant="ghost" size="sm" className="text-muted max-sm:hidden" title="Trang kênh trên hallovn.de">
                            Trang kênh
                          </ButtonLink>
                        )}
                        {g.url && (
                          <a
                            href={g.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={iconButtonClass("size-8 rounded-lg text-muted hover:text-foreground")}
                            title={linkLabel === "YouTube" ? "Kênh trên YouTube" : "Trang web kênh"}
                            aria-label={`${g.name} — ${linkLabel}`}
                          >
                            <ExternalLink className="size-4" />
                          </a>
                        )}
                      </div>
                    )}
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-label={isOpen ? `Thu gọn kênh ${g.name}` : `Mở rộng kênh ${g.name}`}
                      onClick={() => toggleChannelCollapse(g.name)}
                      className={iconButtonClass("size-8 rounded-lg text-muted hover:text-foreground")}
                    >
                      <ChevronDown className={`size-4 transition-transform motion-reduce:transition-none ${isOpen ? "rotate-180" : ""}`} aria-hidden />
                    </button>
                  </div>
                  {isOpen && <ul className="divide-y divide-line">{g.lessons.map((l) => renderRow(l, false))}</ul>}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card overflow-hidden p-0">
            <ul className="divide-y divide-line">{shown.map((l) => renderRow(l, true))}</ul>
          </div>
        )
      ) : (
        <div className="card empty">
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
