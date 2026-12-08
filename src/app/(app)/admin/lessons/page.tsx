import { Suspense } from "react";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { fillLessonChannels } from "@/lib/channels";
import { channelAvatarLookup, LEVELS, listLessons, type Level } from "@/lib/db";
import { ListSkeleton } from "@/components/Skeleton";
import AdminPageHeader from "../_components/AdminPageHeader";
import KpiCard from "../_components/KpiCard";
import { ButtonLink } from "@/components/ui/Button";
import { isPodcastId } from "@/lib/media";
import LessonsManager, {
  type AdminLessonItem,
  type Filter,
  type InitialLessonsQuery,
  type MediaFilter,
  type PageSize,
  type SortMode,
} from "./LessonsManager";

const fmt = (n: number) => n.toLocaleString("vi-VN");
const NO_CHANNEL = "Chưa rõ kênh";

const VALID_FILTERS = new Set<Filter>(["all", "published", "draft", "no_dict"]);
const VALID_MEDIA = new Set<MediaFilter>(["all", "video", "podcast"]);
const VALID_SORTS = new Set<SortMode>(["newest", "oldest", "title", "level", "sentences", "duration"]);
const VALID_PER = new Set<PageSize>([20, 50, 100]);

async function LessonsContent({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim();
  const f: Filter = typeof sp.f === "string" && VALID_FILTERS.has(sp.f as Filter) ? (sp.f as Filter) : "all";
  const lv = typeof sp.lv === "string" && (LEVELS as readonly string[]).includes(sp.lv) ? (sp.lv as Level) : null;
  const media: MediaFilter = typeof sp.media === "string" && VALID_MEDIA.has(sp.media as MediaFilter) ? (sp.media as MediaFilter) : "all";
  const ch = typeof sp.ch === "string" && sp.ch.trim() ? sp.ch.trim() : null;
  const sort: SortMode = typeof sp.sort === "string" && VALID_SORTS.has(sp.sort as SortMode) ? (sp.sort as SortMode) : "newest";
  const rawPage = typeof sp.page === "string" ? Number.parseInt(sp.page, 10) : 1;
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const rawPer = typeof sp.per === "string" ? Number.parseInt(sp.per, 10) : 20;
  const per: PageSize = VALID_PER.has(rawPer as PageSize) ? (rawPer as PageSize) : 20;

  const p = new URLSearchParams();
  if (q) p.set("q", q);
  if (f !== "all") p.set("f", f);
  if (lv) p.set("lv", lv);
  if (media !== "all") p.set("media", media);
  if (ch) p.set("ch", ch);
  if (sort !== "newest") p.set("sort", sort);
  if (page > 1) p.set("page", String(page));
  if (per !== 20) p.set("per", String(per));
  const initialHref = p.toString() ? `/admin/lessons?${p.toString()}` : "/admin/lessons";

  await requireAdmin(initialHref);
  fillLessonChannels();

  const lessons = listLessons({ includeDrafts: true });
  const findAvatar = channelAvatarLookup();

  const publishedCount = lessons.filter((l) => l.published).length;
  const draftCount = lessons.length - publishedCount;
  const pubPodcastCount = lessons.filter((l) => l.published && isPodcastId(l.videoId)).length;
  const pubVideoCount = publishedCount - pubPodcastCount;
  const publishedDictCount = lessons.filter((l) => l.published && l.dictation).length;
  const publishedNoDict = publishedCount - publishedDictCount;

  const channelKinds = new Map<string, boolean>();
  for (const l of lessons) {
    const name = l.channel?.trim();
    if (!name || name === NO_CHANNEL) continue;
    channelKinds.set(name, (channelKinds.get(name) ?? false) || isPodcastId(l.videoId));
  }
  const podChannelCount = [...channelKinds.values()].filter(Boolean).length;
  const ytChannelCount = channelKinds.size - podChannelCount;

  const items: AdminLessonItem[] = lessons.map((l) => ({
    id: l.id,
    title: l.title,
    slug: l.slug,
    videoId: l.videoId,
    coverUrl: l.coverUrl ?? null,
    level: l.level,
    published: l.published,
    dictation: l.dictation,
    channel: l.channel ?? null,
    channelUrl: l.channelUrl ?? null,
    channelAvatar: findAvatar(l),
    sentenceCount: l.sentenceCount ?? l.segmentCount,
    duration: l.duration ?? 0,
    createdAt: l.createdAt,
  }));

  const initialQuery: InitialLessonsQuery = { q, f, lv, media, ch, sort, page, per };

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
        <KpiCard tone="de" label="Đã đăng" value={publishedCount} sub={`${fmt(pubVideoCount)} video · ${fmt(pubPodcastCount)} podcast`} />
        <KpiCard tone="laixe" label="Bản nháp" value={draftCount} sub="Ẩn với người học" />
        <KpiCard
          tone="gem"
          label="Bật Dictation"
          value={publishedDictCount}
          sub={
            publishedNoDict > 0
              ? `${fmt(publishedNoDict)} bài đã đăng đang tắt`
              : publishedCount > 0
                ? "Mọi bài đã đăng đều mở"
                : "Chưa có bài đã đăng"
          }
        />
        <KpiCard tone="ink" label="Nguồn kênh" value={channelKinds.size} sub={`${fmt(ytChannelCount)} YouTube · ${fmt(podChannelCount)} Podcast`} />
      </div>

      <LessonsManager lessons={items} initialQuery={initialQuery} />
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
