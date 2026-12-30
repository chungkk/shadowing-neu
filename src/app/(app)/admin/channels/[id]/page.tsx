import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, CircleCheck, ExternalLink, FileText, Headphones, RefreshCw, Tv } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { addingIds } from "@/lib/lesson-adding";
import { getChannel, LEVELS, lessonsByVideoIds, recentAutoPosts, saveChannel, type AutoPostStatus, type YtChannel } from "@/lib/db";
import { fetchFeed, podcastVideoId } from "@/lib/podcast";
import { isPodcastId, PODCAST_FALLBACK_THUMB } from "@/lib/media";
import { channelIdVideosUrl, ytdlpChannel } from "@/lib/ytdlp";
import { checkAutoPostNow, collectCorpusNow, refreshChannelVideos, removeChannel, saveAutoPost, toggleChannelCorpus, toggleChannelCorpusAuto } from "../../actions";
import { corpusChannelStats, recentCorpusItems, type CorpusStatus } from "@/lib/corpus-db";
import AutoPostForm from "./AutoPostForm";
import SectionCard from "../../_components/SectionCard";
import QuickAdd from "./QuickAdd";
import RefreshButton from "./RefreshButton";
import DeleteButton from "../../DeleteButton";
import AdminPageHeader from "../../_components/AdminPageHeader";
import { LessonGridSkeleton } from "@/components/Skeleton";
import { ButtonLink, buttonVariants } from "@/components/ui/Button";
import { channelListPath, channelPath } from "@/lib/channel-back";

const PAGE = 30;
const MAX = 300;

const fmtDuration = (s: number | null) => {
  if (s == null) return "";
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}` : `${m}:${String(sec).padStart(2, "0")}`;
};

type VideoFilter = "all" | "todo" | "done";

const STATUS: Record<AutoPostStatus, { label: string; cls: string }> = {
  posted: { label: "Đã đăng", cls: "badge-ok" },
  pending: { label: "Đang chờ", cls: "badge-gold" },
  skipped: { label: "Bỏ qua", cls: "badge-muted" },
  failed: { label: "Lỗi", cls: "badge-red" },
  baseline: { label: "Có sẵn", cls: "badge-muted" },
};

const fmtTime = (ms: number) =>
  new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Berlin" }).format(ms);

/** Thẻ "Tự động đăng bài": cài đặt + lần kiểm tra gần nhất + nhật ký video tự đăng */
async function AutoPost({ params }: PageProps<"/admin/channels/[id]">) {
  await requireAdmin();
  const channel = getChannel(Number((await params).id));
  if (!channel) notFound();
  const log = recentAutoPosts(channel.id);
  const { auto } = channel;
  return (
    <SectionCard
      title="Tự động đăng bài"
      description={
        channel.kind === "podcast"
          ? "Hệ thống đọc RSS mỗi 30 phút. Tập đã có lúc bật được giữ nguyên — chỉ tập phát hành SAU đó mới tự thành bài học (phụ đề: transcript tiếng Đức trong RSS, hoặc Whisper nếu bật)."
          : "Hệ thống kiểm tra kênh mỗi 30 phút. Video đã có trên kênh lúc bật được giữ nguyên — chỉ video đăng SAU đó mới tự thành bài học."
      }
      aside={
        auto.enabled ? (
          <form action={checkAutoPostNow.bind(null, channel.id)}>
            <button type="submit" className={buttonVariants({ size: "sm" })} title="Kiểm tra video mới của kênh ngay bây giờ">
              <RefreshCw className="size-3.5" aria-hidden /> Kiểm tra ngay
            </button>
          </form>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-4">
        <AutoPostForm key={`${auto.enabled}`} config={auto} levels={LEVELS} podcast={channel.kind === "podcast"} action={saveAutoPost.bind(null, channel.id)} />
        {auto.enabled && (
          <div className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
            <p className="text-xs text-muted">
              {channel.autoCheckedAt ? `Kiểm tra lần cuối: ${fmtTime(channel.autoCheckedAt)}` : "Chưa kiểm tra lần nào — sẽ chạy trong ít phút."}
              {channel.autoBaselineAt ? ` · Bắt đầu theo dõi từ ${fmtTime(channel.autoBaselineAt)}` : ""}
            </p>
            {channel.autoError && (
              <p role="alert" className="alert alert-err text-xs">
                {channel.autoError}
              </p>
            )}
            {log.length ? (
              <ul className="flex flex-col divide-y divide-line">
                {log.map((v) => (
                  <li key={v.videoId} className="flex items-center gap-2 py-1.5">
                    <span className={`badge ${STATUS[v.status].cls} shrink-0`}>{STATUS[v.status].label}</span>
                    {isPodcastId(v.videoId) ? (
                      <span className="min-w-0 flex-1 truncate" title={v.title}>
                        {v.title}
                      </span>
                    ) : (
                      <a href={`https://www.youtube.com/watch?v=${v.videoId}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate hover:underline" title={v.title}>
                        {v.title}
                      </a>
                    )}
                    {v.reason && <span className="hidden max-w-[40%] truncate text-xs text-muted md:inline" title={v.reason}>{v.reason}</span>}
                    {v.lessonId && (
                      <Link href={`/admin/${v.lessonId}`} className="shrink-0 text-xs font-semibold text-link hover:underline">
                        Sửa bài
                      </Link>
                    )}
                    <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{fmtTime(v.updatedAt)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">Chưa có {channel.kind === "podcast" ? "tập" : "video"} mới nào kể từ khi bật.</p>
            )}
          </div>
        )}
      </div>
    </SectionCard>
  );
}

const CORPUS_STATUS: Record<CorpusStatus, { label: string; cls: string }> = {
  ok: { label: "Đã gom", cls: "badge-ok" },
  skip: { label: "Bỏ qua", cls: "badge-muted" },
  failed: { label: "Lỗi", cls: "badge-red" },
};

/** Thẻ "Kho câu": bật gom phụ đề mọi video / tập của kênh vào trang /tra-cau (không thành bài học) */
async function Corpus({ params }: PageProps<"/admin/channels/[id]">) {
  await requireAdmin();
  const channel = getChannel(Number((await params).id));
  if (!channel) notFound();
  const podcast = channel.kind === "podcast";
  const stats = corpusChannelStats(channel.id);
  const log = channel.corpus ? recentCorpusItems(channel.id) : [];
  return (
    <SectionCard
      title="Kho câu (trang Tra câu)"
      description={
        podcast
          ? "Mọi kênh tự gom transcript tiếng Đức (tới 300 tập mới nhất) để người học tìm câu ở /tra-cau, không tạo bài học. Tập không có transcript trong RSS thì tạo bằng Whisper, mỗi 30 phút 1 tập."
          : "Mọi kênh tự gom phụ đề tiếng Đức (tới 1000 video mới nhất) để người học tìm câu ở /tra-cau, không tạo bài học. Mỗi 30 phút khoảng 25 video, chia lượt giữa các kênh."
      }
      aside={
        <>
          {channel.corpus && (
            <form action={collectCorpusNow.bind(null, channel.id)}>
              <button type="submit" className={buttonVariants({ size: "sm", variant: "ghost" })} title="Gom một lượt ngay bây giờ">
                <RefreshCw className="size-3.5" aria-hidden /> Gom ngay
              </button>
            </form>
          )}
          <form action={toggleChannelCorpus.bind(null, channel.id, !channel.corpus)}>
            <button type="submit" className={buttonVariants({ size: "sm", variant: channel.corpus ? "ghost" : "primary" })}>
              {channel.corpus ? "Tắt gom" : "Bật lại gom"}
            </button>
          </form>
        </>
      }
    >
      <div className="flex flex-col gap-3 text-sm">
        {!podcast && channel.corpus && (
          <form action={toggleChannelCorpusAuto.bind(null, channel.id, !channel.corpusAuto)} className="flex flex-wrap items-center gap-2 text-xs">
            <span className={`badge ${channel.corpusAuto ? "badge-ok" : "badge-muted"}`}>{channel.corpusAuto ? "Nhận cả phụ đề tự động" : "Chỉ phụ đề người làm"}</span>
            <span className="text-muted">
              {channel.corpusAuto
                ? "Video chỉ có phụ đề tự động được AI thêm dấu câu rồi gom."
                : "Kênh chỉ có phụ đề tự động (Easy German, tagesschau…) thì bật để gom được."}
            </span>
            <button type="submit" className="font-bold text-link hover:underline">
              {channel.corpusAuto ? "Chỉ lấy phụ đề người làm" : "Nhận cả phụ đề tự động"}
            </button>
          </form>
        )}
        <p className="text-xs text-muted tabular-nums">
          {stats.ok.toLocaleString("vi-VN")} {podcast ? "tập" : "video"} đã gom · {stats.sentences.toLocaleString("vi-VN")} câu · {stats.skip.toLocaleString("vi-VN")} bỏ qua
          {stats.failed ? ` · ${stats.failed} lỗi (thử lại sau)` : ""}
          {channel.corpusCheckedAt ? ` · lần cuối ${fmtTime(channel.corpusCheckedAt)}` : ""}
          {!channel.corpus && stats.ok ? " · đang tắt nên các câu này không hiện khi tìm" : ""}
        </p>
        {channel.corpusError && (
          <p role="alert" className="alert alert-err text-xs">
            {channel.corpusError}
          </p>
        )}
        {log.length > 0 && (
          <ul className="flex flex-col divide-y divide-line">
            {log.map((v) => (
              <li key={v.sourceId} className="flex items-center gap-2 py-1.5">
                <span className={`badge ${CORPUS_STATUS[v.status].cls} shrink-0`}>{CORPUS_STATUS[v.status].label}</span>
                <span className="min-w-0 flex-1 truncate" title={v.title}>
                  {v.title}
                </span>
                {v.status === "ok" ? (
                  <span className="shrink-0 text-xs text-muted tabular-nums">{v.sentenceCount} câu</span>
                ) : (
                  v.reason && <span className="hidden max-w-[40%] truncate text-xs text-muted md:inline" title={v.reason}>{v.reason}</span>
                )}
                <span className="shrink-0 font-mono text-xs text-muted tabular-nums">{fmtTime(v.updatedAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionCard>
  );
}

const fmtDate = (ms: number | null) => (ms ? new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeZone: "Europe/Berlin" }).format(ms) : "");

/** Kênh podcast: các tập trong RSS (mới nhất trước) — giống lưới video của kênh YouTube */
async function Episodes({ channel, limit, filter }: { channel: YtChannel; limit: number; filter: VideoFilter }) {
  let feed;
  try {
    feed = await fetchFeed(channel.feedUrl);
  } catch (e) {
    return (
      <p role="alert" className="alert alert-err">
        Không đọc được RSS của podcast: {(e as Error).message}
      </p>
    );
  }
  if (feed.title && (feed.title !== channel.title || feed.image !== channel.avatar)) {
    saveChannel({ channelId: channel.channelId, title: feed.title, handle: "", avatar: feed.image, kind: "podcast", feedUrl: channel.feedUrl, siteUrl: feed.link });
  }
  const all = [...feed.episodes].sort((a, b) => (b.pubDate ?? 0) - (a.pubDate ?? 0));
  const episodes = all.slice(0, limit).map((e) => ({ ...e, id: podcastVideoId(e) }));
  const lessons = lessonsByVideoIds(episodes.map((e) => e.id));
  const adding = addingIds();
  const base = channelPath(channel);
  const doneCount = episodes.filter((e) => lessons.has(e.id)).length;
  const shown = episodes.filter((e) => (filter === "all" ? true : filter === "done" ? lessons.has(e.id) : !lessons.has(e.id)));
  const filterHref = (f: VideoFilter) => {
    const p = new URLSearchParams();
    if (limit > PAGE) p.set("n", String(limit));
    if (f !== "all") p.set("f", f);
    const q = p.toString();
    return q ? `${base}?${q}` : base;
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Lọc tập" className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "Tất cả", count: episodes.length },
              { id: "todo", label: "Chưa làm bài", count: episodes.length - doneCount },
              { id: "done", label: "Đã có bài", count: doneCount },
            ] as const
          ).map((it) => (
            <Link key={it.id} href={filterHref(it.id)} aria-current={filter === it.id ? "page" : undefined} className="chip text-xs">
              {it.label}
              <span className="font-mono tabular-nums opacity-70">{it.count}</span>
            </Link>
          ))}
        </nav>
        <p className="font-mono text-xs text-muted tabular-nums">
          {episodes.length}/{all.length} tập mới nhất · <span className="text-ok-text">{doneCount} đã có bài</span>
        </p>
      </div>

      {shown.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((ep) => {
            const lesson = lessons.get(ep.id);
            return (
              <li key={ep.id} className="card flex flex-col gap-2 p-2.5">
                <div className="flex gap-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ep.image || feed.image || PODCAST_FALLBACK_THUMB}
                    alt=""
                    loading="lazy"
                    className={`size-20 shrink-0 rounded-lg border border-line bg-card-2 object-cover ${lesson ? "opacity-60" : ""}`}
                  />
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="line-clamp-2 text-sm font-semibold" title={ep.title}>
                      {ep.link ? (
                        <a href={ep.link} target="_blank" rel="noreferrer" className="hover:underline">
                          {ep.title}
                        </a>
                      ) : (
                        ep.title
                      )}
                    </p>
                    <p className="flex flex-wrap items-center gap-1.5 font-mono text-xs text-muted tabular-nums">
                      {fmtDate(ep.pubDate)}
                      {ep.duration != null && <span>· {fmtDuration(ep.duration)}</span>}
                    </p>
                    {ep.transcripts.length > 0 && (
                      <span className="badge badge-muted w-fit gap-1 text-xs">
                        <FileText className="size-3" aria-hidden /> Có transcript
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-auto flex items-center gap-1.5">
                  {lesson ? (
                    <>
                      <span className="badge badge-ok gap-1">
                        <CircleCheck className="size-3.5" aria-hidden />
                        {lesson.published ? "Đã có bài" : adding.has(lesson.id) ? "Đang thêm" : "Đã có bài (nháp)"}
                      </span>
                      <ButtonLink href={`/admin/${lesson.id}`} size="sm" className="ml-auto">
                        Sửa bài
                      </ButtonLink>
                    </>
                  ) : (
                    <QuickAdd
                      podcast={{ channelId: channel.id, guid: ep.guid }}
                      title={ep.title}
                      levels={LEVELS}
                      editHref={`/admin/new?pc=${channel.id}&guid=${encodeURIComponent(ep.guid)}&back=${encodeURIComponent(filterHref(filter))}`}
                    />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card empty">
          <span className="icon-bubble tint-muted">
            <Headphones className="size-5" aria-hidden />
          </span>
          <p>{episodes.length ? "Không có tập nào trong mục lọc này." : "Podcast chưa có tập nào."}</p>
        </div>
      )}

      {all.length > limit && limit < MAX && (
        <ButtonLink href={`${base}?n=${limit + PAGE}${filter !== "all" ? `&f=${filter}` : ""}`} scroll={false} className="self-center">
          Xem thêm tập
        </ButtonLink>
      )}
    </>
  );
}

async function Videos({ params, searchParams }: PageProps<"/admin/channels/[id]">) {
  await requireAdmin();
  const channel = getChannel(Number((await params).id));
  if (!channel) notFound();
  const sp = await searchParams;
  const limit = Math.min(MAX, Math.max(PAGE, Number(sp.n) || PAGE));
  const filter: VideoFilter = sp.f === "todo" || sp.f === "done" ? sp.f : "all";
  if (channel.kind === "podcast") return <Episodes channel={channel} limit={limit} filter={filter} />;

  let listing;
  try {
    listing = await ytdlpChannel(channelIdVideosUrl(channel.channelId), limit);
  } catch (e) {
    return (
      <p role="alert" className="alert alert-err">
        Không lấy được danh sách video: {(e as Error).message}
      </p>
    );
  }
  // Kênh đổi tên / ảnh → cập nhật bản đã lưu
  if (listing.title !== channel.title || listing.avatar !== channel.avatar || listing.handle !== channel.handle) saveChannel(listing);

  const lessons = lessonsByVideoIds(listing.videos.map((v) => v.id));
  const adding = addingIds();
  const base = channelPath(channel);
  const doneCount = listing.videos.filter((v) => lessons.has(v.id)).length;
  const todoCount = listing.videos.length - doneCount;

  const shown = listing.videos.filter((v) =>
    filter === "all" ? true : filter === "done" ? lessons.has(v.id) : !lessons.has(v.id),
  );

  const filterHref = (f: VideoFilter) => {
    const p = new URLSearchParams();
    if (limit > PAGE) p.set("n", String(limit));
    if (f !== "all") p.set("f", f);
    const s = p.toString();
    return s ? `${base}?${s}` : base;
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Lọc video" className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "Tất cả", count: listing.videos.length },
              { id: "todo", label: "Chưa làm bài", count: todoCount },
              { id: "done", label: "Đã có bài", count: doneCount },
            ] as const
          ).map((it) => (
            <Link key={it.id} href={filterHref(it.id)} aria-current={filter === it.id ? "page" : undefined} className="chip text-xs">
              {it.label}
              <span className="font-mono tabular-nums opacity-70">{it.count}</span>
            </Link>
          ))}
        </nav>
        <p className="font-mono text-xs text-muted tabular-nums">
          Đang tải {listing.videos.length} video mới nhất · <span className="text-ok-text">{doneCount} đã có bài</span>
        </p>
      </div>

      {shown.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((v) => {
            const lesson = lessons.get(v.id);
            return (
              <li key={v.id} className="card flex flex-col gap-2 p-2.5">
                <a href={`https://www.youtube.com/watch?v=${v.id}`} target="_blank" rel="noreferrer" className="relative block">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`}
                    alt=""
                    loading="lazy"
                    className={`aspect-video w-full rounded-lg bg-card-2 object-cover ${lesson ? "opacity-60" : ""}`}
                  />
                  {v.duration != null && (
                    <span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-xs font-semibold text-white tabular-nums">
                      {fmtDuration(v.duration)}
                    </span>
                  )}
                </a>
                <p className="line-clamp-2 min-h-10 text-sm font-semibold" title={v.title}>
                  {v.title}
                </p>
                <div className="mt-auto flex items-center gap-1.5">
                  {lesson ? (
                    <>
                      <span className="badge badge-ok gap-1">
                        <CircleCheck className="size-3.5" aria-hidden />
                        {lesson.published ? "Đã có bài" : adding.has(lesson.id) ? "Đang thêm" : "Đã có bài (nháp)"}
                      </span>
                      <ButtonLink href={`/admin/${lesson.id}`} size="sm" className="ml-auto">
                        Sửa bài
                      </ButtonLink>
                    </>
                  ) : (
                    <QuickAdd videoId={v.id} title={v.title} levels={LEVELS} editHref={`/admin/new?v=${v.id}&back=${encodeURIComponent(filterHref(filter))}`} />
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card empty">
          <span className="icon-bubble tint-muted">
            <Tv className="size-5" aria-hidden />
          </span>
          <p>{listing.videos.length ? "Không có video nào trong mục lọc này." : "Kênh chưa có video nào."}</p>
        </div>
      )}

      {listing.videos.length >= limit && limit < MAX && (
        <ButtonLink href={`${base}?n=${limit + PAGE}${filter !== "all" ? `&f=${filter}` : ""}`} scroll={false} className="self-center">
          Xem thêm video
        </ButtonLink>
      )}
    </>
  );
}

type Section = "channels" | "podcasts";

async function Header({ params, section }: PageProps<"/admin/channels/[id]"> & { section: Section }) {
  await requireAdmin();
  const channel = getChannel(Number((await params).id));
  if (!channel) notFound();
  const podcast = channel.kind === "podcast";
  // Podcast mở bằng link cũ /admin/channels/<id> (hoặc kênh YouTube dưới /admin/podcasts) → về đúng mục menu
  if (podcast !== (section === "podcasts")) redirect(channelPath(channel));
  return (
    <AdminPageHeader
      crumbs={[
        { label: "Nội dung học tập" },
        { label: podcast ? "Podcast" : "Kênh YouTube", href: channelListPath(channel.kind) },
        { label: channel.title },
      ]}
      title={channel.title}
      description={channel.kind === "podcast" ? `Podcast · RSS: ${channel.feedUrl}` : channel.handle || `Channel ID: ${channel.channelId}`}
      actions={
        <>
          <ButtonLink href={channelListPath(channel.kind)} variant="ghost" size="sm">
            <ArrowLeft className="size-3.5" aria-hidden /> {podcast ? "Các podcast" : "Các kênh"}
          </ButtonLink>
          <a
            href={channel.kind === "podcast" ? channel.siteUrl || channel.feedUrl : `https://www.youtube.com/channel/${channel.channelId}`}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "ghost", size: "sm" })}
          >
            <ExternalLink className="size-3.5" aria-hidden /> {channel.kind === "podcast" ? "Trang web" : "YouTube"}
          </a>
          <RefreshButton action={refreshChannelVideos.bind(null, channel.id)} />
          <DeleteButton
            action={removeChannel.bind(null, channel.id, true)}
            confirmText={`Xoá kênh “${channel.title}” khỏi danh sách? Bài học đã tạo từ kênh vẫn giữ nguyên.`}
          />
        </>
      }
    />
  );
}

export default function ChannelPage({ section = "channels", ...props }: PageProps<"/admin/channels/[id]"> & { section?: Section }) {
  return (
    <>
      <Suspense fallback={null}>
        <Header {...props} section={section} />
      </Suspense>
      <Suspense fallback={null}>
        <AutoPost {...props} />
      </Suspense>
      <Suspense fallback={null}>
        <Corpus {...props} />
      </Suspense>
      <Suspense fallback={<LessonGridSkeleton count={6} />}>
        <Videos {...props} />
      </Suspense>
    </>
  );
}
