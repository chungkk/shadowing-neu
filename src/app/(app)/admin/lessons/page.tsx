import { Suspense } from "react";
import Link from "next/link";
import {
  ChevronDown,
  ExternalLink,
  FolderKanban,
  LayoutList,
  ListVideo,
  Plus,
  Search,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { fillLessonChannels } from "@/lib/channels";
import {
  channelAvatarLookup,
  LEVELS,
  listLessons,
  type Level,
} from "@/lib/db";
import { channelPath, lessonPath } from "@/lib/slug";
import LevelBadge from "@/components/LevelBadge";
import { ListSkeleton } from "@/components/Skeleton";
import { removeLesson, toggleLessonPublished } from "../actions";
import DeleteButton from "../DeleteButton";
import PublishToggle from "./PublishToggle";
import AdminPageHeader from "../_components/AdminPageHeader";
import KpiCard from "../_components/KpiCard";
import { ButtonLink, iconButtonClass } from "@/components/ui/Button";
import { channelLinkLabel, isPodcastId, lessonThumb } from "@/lib/media";

const fmt = (n: number) => n.toLocaleString("vi-VN");
const fmtDur = (sec?: number) => {
  if (!sec || sec <= 0) return "";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

type Summary = ReturnType<typeof listLessons>[number];
type Filter = "all" | "published" | "draft" | "no_dict";
type ViewMode = "channel" | "table";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Tất cả" },
  { id: "published", label: "Đã đăng" },
  { id: "draft", label: "Nháp" },
  { id: "no_dict", label: "Tắt Dictation" },
];
const NO_CHANNEL = "Chưa rõ kênh";

function LessonRow({
  l,
  editHref,
  showChannel = false,
}: {
  l: Summary;
  editHref: string;
  showChannel?: boolean;
}) {
  const dur = fmtDur(l.duration);
  return (
    <li className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-card-2/50 sm:px-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={lessonThumb(l)}
        alt=""
        loading="lazy"
        className="h-11 w-[4.5rem] shrink-0 rounded-md bg-card-2 object-cover"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Link href={editHref} className="truncate text-sm font-semibold text-foreground hover:text-sec-text" title={l.title}>
          {l.title}
        </Link>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <LevelBadge level={l.level} className="text-xs" />
          {showChannel && l.channel && <span className="max-w-36 truncate font-medium text-foreground/80">{l.channel}</span>}
          <span className="font-mono tabular-nums">{l.sentenceCount} câu</span>
          {dur && <span className="font-mono tabular-nums">· {dur}</span>}
          {l.dictation && <span className="badge badge-gem">Dictation</span>}
          <span className="font-mono tabular-nums">
            <span aria-hidden>· </span>
            {l.createdAt.slice(0, 10).split("-").reverse().join(".")}
          </span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1.5 max-sm:basis-full max-sm:justify-end">
        <PublishToggle
          action={toggleLessonPublished.bind(null, l.id, !l.published)}
          published={l.published}
          lessonTitle={l.title}
        />
        <ButtonLink href={lessonPath(l.slug)} variant="ghost" size="sm">
          Xem
        </ButtonLink>
        <ButtonLink href={editHref} size="sm">
          Sửa
        </ButtonLink>
        <DeleteButton action={removeLesson.bind(null, l.id)} confirmText={`Xoá bài học “${l.title}”?`} />
      </div>
    </li>
  );
}

type Group = { name: string; url: string | null; avatar: string | null; isPodcast: boolean; lessons: Summary[] };

function byChannel(lessons: Summary[], findAvatar: ReturnType<typeof channelAvatarLookup>): Group[] {
  const map = new Map<string, Group>();
  for (const l of lessons) {
    const name = l.channel?.trim() || NO_CHANNEL;
    let g = map.get(name);
    if (!g) {
      g = { name, url: null, avatar: null, isPodcast: false, lessons: [] };
      map.set(name, g);
    }
    g.url ||= l.channelUrl || null;
    g.avatar ||= findAvatar(l);
    g.isPodcast ||= isPodcastId(l.videoId);
    g.lessons.push(l);
  }
  return [...map.values()].sort(
    (a, b) => +(a.name === NO_CHANNEL) - +(b.name === NO_CHANNEL) || b.lessons.length - a.lessons.length || a.name.localeCompare(b.name, "de"),
  );
}

function ChannelGroup({ g, editHref }: { g: Group; editHref: (id: number) => string }) {
  const published = g.lessons.filter((l) => l.published).length;
  const drafts = g.lessons.length - published;
  const known = g.name !== NO_CHANNEL;
  const hasPage = known && published > 0;
  const hasUrl = known && !!g.url;
  const linkLabel = channelLinkLabel(g.url);
  const summaryPadRight = hasPage && hasUrl ? "pr-[4.5rem] sm:pr-44" : hasPage ? "pr-3.5 sm:pr-32" : hasUrl ? "pr-[4.5rem]" : "pr-3.5 sm:pr-4";

  return (
    <div className="card relative overflow-hidden p-0">
      <details open className="group/ch">
        <summary className={`flex h-14 cursor-pointer list-none items-center gap-3 border-line bg-card-2/50 pl-3.5 group-open/ch:border-b sm:pl-4 ${summaryPadRight}`}>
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
            </p>
          </div>
          <ChevronDown className="ml-auto size-4 shrink-0 text-muted transition-transform group-open/ch:rotate-180 motion-reduce:transition-none" aria-hidden />
        </summary>
        <ul className="divide-y divide-line">
          {g.lessons.map((l) => (
            <LessonRow key={l.id} l={l} editHref={editHref(l.id)} />
          ))}
        </ul>
      </details>
      {(hasPage || hasUrl) && (
        <div className="absolute top-0 right-9 flex h-14 items-center gap-1 sm:right-10">
          {hasPage && (
            <ButtonLink href={channelPath(g.name)} variant="ghost" size="sm" className="text-muted max-sm:hidden" title="Trang kênh trên hallovn.de">
              Trang kênh
            </ButtonLink>
          )}
          {hasUrl && (
            <a
              href={g.url!}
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
    </div>
  );
}

async function LessonsContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim();
  const filter = (FILTERS.some((f) => f.id === sp.f) ? sp.f : "all") as Filter;
  const lv = typeof sp.lv === "string" && (LEVELS as readonly string[]).includes(sp.lv) ? (sp.lv as Level) : null;
  const view: ViewMode = sp.view === "table" ? "table" : "channel";

  const href = (over: { f?: Filter; lv?: Level | null; view?: ViewMode; q?: string }) => {
    const p = new URLSearchParams();
    const query = over.q !== undefined ? over.q : q;
    const f = over.f ?? filter;
    const level = over.lv !== undefined ? over.lv : lv;
    const v = over.view ?? view;
    if (query) p.set("q", query);
    if (f !== "all") p.set("f", f);
    if (level) p.set("lv", level);
    if (v !== "channel") p.set("view", v);
    const s = p.toString();
    return s ? `/admin/lessons?${s}` : "/admin/lessons";
  };

  const currentHref = href({});
  await requireAdmin(currentHref);
  fillLessonChannels();

  const lessons = listLessons({ includeDrafts: true });
  const findAvatar = channelAvatarLookup();

  const counts: Record<Filter, number> = {
    all: lessons.length,
    published: lessons.filter((l) => l.published).length,
    draft: lessons.filter((l) => !l.published).length,
    no_dict: lessons.filter((l) => !l.dictation).length,
  };
  const levelCounts: Record<Level, number> = { A1: 0, A2: 0, B1: 0, B2: 0, C1: 0, C2: 0 };
  for (const l of lessons) levelCounts[l.level] = (levelCounts[l.level] ?? 0) + 1;

  const allGroups = byChannel(lessons, findAvatar).filter((g) => g.name !== NO_CHANNEL);
  const podChannelCount = allGroups.filter((g) => g.isPodcast).length;
  const ytChannelCount = allGroups.length - podChannelCount;
  const pubPodcastCount = lessons.filter((l) => l.published && isPodcastId(l.videoId)).length;
  const pubVideoCount = counts.published - pubPodcastCount;
  const publishedDictCount = lessons.filter((l) => l.published && l.dictation).length;
  const publishedNoDict = counts.published - publishedDictCount;

  const qNorm = q.toLowerCase();
  const shown = lessons.filter(
    (l) =>
      (filter === "all" || (filter === "published" ? l.published : filter === "draft" ? !l.published : !l.dictation)) &&
      (!lv || l.level === lv) &&
      (!qNorm || l.title.toLowerCase().includes(qNorm) || (l.channel?.toLowerCase().includes(qNorm) ?? false) || l.slug.includes(qNorm)),
  );
  const groups = byChannel(shown, findAvatar);
  const editHref = (id: number) => (currentHref === "/admin/lessons" ? `/admin/${id}` : `/admin/${id}?back=${encodeURIComponent(currentHref)}`);
  const clearHref = href({ q: "", f: "all", lv: null });

  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Nội dung học tập" }, { label: "Bài học Tiếng Đức" }]}
        title="Bài học Tiếng Đức"
        count={lessons.length}
        description="Quản lý thư viện bài học Shadowing & Dictation (YouTube & Podcast) theo nguồn kênh và trình độ A1–C2."
        actions={
          <ButtonLink href="/admin/new" variant="primary" className="max-sm:w-full">
            <Plus className="size-4" aria-hidden /> Bài học mới
          </ButtonLink>
        }
      />

      {/* 4 KPI chuẩn hoá */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="de" label="Đã đăng" value={counts.published} sub={`${fmt(pubVideoCount)} video · ${fmt(pubPodcastCount)} podcast`} />
        <KpiCard tone="laixe" label="Bản nháp" value={counts.draft} sub="Ẩn với người học" />
        <KpiCard
          tone="gem"
          label="Bật Dictation"
          value={publishedDictCount}
          sub={
            publishedNoDict > 0
              ? `${fmt(publishedNoDict)} bài đã đăng đang tắt`
              : counts.published > 0
                ? "Mọi bài đã đăng đều mở"
                : "Chưa có bài đã đăng"
          }
        />
        <KpiCard tone="ink" label="Nguồn kênh" value={allGroups.length} sub={`${fmt(ytChannelCount)} YouTube · ${fmt(podChannelCount)} Podcast`} />
      </div>

      {/* Thanh lọc + tìm kiếm + đổi chế độ xem */}
      <div className="card flex flex-col gap-3 p-3.5">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <nav aria-label="Lọc trạng thái" className="scroll-row flex gap-1.5">
            {FILTERS.map((f) => (
              <Link key={f.id} href={href({ f: f.id })} aria-current={filter === f.id ? "page" : undefined} className="chip text-xs">
                {f.label}
                <span className="font-mono tabular-nums opacity-70">{counts[f.id]}</span>
              </Link>
            ))}
          </nav>
          <div className="flex flex-wrap items-center gap-2">
            <form action="/admin/lessons" className="input-group min-w-0 flex-1 max-sm:basis-full sm:w-64">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              {filter !== "all" && <input type="hidden" name="f" value={filter} />}
              {lv && <input type="hidden" name="lv" value={lv} />}
              {view !== "channel" && <input type="hidden" name="view" value={view} />}
              <input key={q} type="search" name="q" defaultValue={q} placeholder="Tìm tên bài, kênh, slug…" aria-label="Tìm bài học" />
            </form>
            <div className="inline-flex rounded-lg border border-line bg-sidebar p-0.5 max-sm:w-full" role="group" aria-label="Chế độ hiển thị">
              <Link
                href={href({ view: "channel" })}
                aria-current={view === "channel" ? "true" : undefined}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors max-sm:flex-1 max-sm:justify-center ${
                  view === "channel" ? "bg-card-2 text-foreground" : "text-muted hover:text-foreground"
                }`}
                title="Nhóm theo nguồn kênh"
              >
                <FolderKanban className="size-3.5" aria-hidden /> Theo kênh
              </Link>
              <Link
                href={href({ view: "table" })}
                aria-current={view === "table" ? "true" : undefined}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors max-sm:flex-1 max-sm:justify-center ${
                  view === "table" ? "bg-card-2 text-foreground" : "text-muted hover:text-foreground"
                }`}
                title="Danh sách phẳng"
              >
                <LayoutList className="size-3.5" aria-hidden /> Danh sách
              </Link>
            </div>
          </div>
        </div>
        {/* Hàng lọc theo trình độ A1-C2 */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5 text-xs">
          <span className="mr-1 font-medium text-muted">Trình độ:</span>
          <Link href={href({ lv: null })} aria-current={!lv ? "true" : undefined} className="chip px-2.5 py-1 text-xs">
            Tất cả
          </Link>
          {LEVELS.map((level) => (
            <Link key={level} href={href({ lv: level })} aria-current={lv === level ? "true" : undefined} className="chip px-2.5 py-1 text-xs">
              {level}
              <span className="font-mono tabular-nums opacity-70">{levelCounts[level]}</span>
            </Link>
          ))}
          {(q || filter !== "all" || lv) && (
            <Link href={clearHref} className="ml-auto text-xs font-semibold text-link hover:underline">
              Xoá bộ lọc ({shown.length}/{lessons.length})
            </Link>
          )}
        </div>
      </div>

      {shown.length ? (
        view === "channel" ? (
          <div className="flex flex-col gap-3">
            {groups.map((g) => (
              <ChannelGroup key={g.name} g={g} editHref={editHref} />
            ))}
          </div>
        ) : (
          <div className="card overflow-hidden p-0">
            <ul className="divide-y divide-line">
              {shown.map((l) => (
                <LessonRow key={l.id} l={l} editHref={editHref(l.id)} showChannel />
              ))}
            </ul>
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
              <ButtonLink href={clearHref} size="sm">
                Xoá bộ lọc
              </ButtonLink>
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
    </>
  );
}

export default function AdminLessonsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <Suspense fallback={<ListSkeleton thumb />}>
      <LessonsContent searchParams={searchParams} />
    </Suspense>
  );
}
