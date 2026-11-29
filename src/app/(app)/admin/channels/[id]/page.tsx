import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CircleCheck, ExternalLink, Plus, Tv } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getChannel, lessonsByVideoIds, saveChannel } from "@/lib/db";
import { channelIdVideosUrl, ytdlpChannel } from "@/lib/ytdlp";
import { refreshChannelVideos, removeChannel } from "../../actions";
import RefreshButton from "./RefreshButton";
import DeleteButton from "../../DeleteButton";
import AdminPageHeader from "../../_components/AdminPageHeader";
import { LessonGridSkeleton } from "@/components/Skeleton";
import { ButtonLink, buttonVariants } from "@/components/ui/Button";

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

async function Videos({ params, searchParams }: PageProps<"/admin/channels/[id]">) {
  await requireAdmin();
  const channel = getChannel(Number((await params).id));
  if (!channel) notFound();
  const sp = await searchParams;
  const limit = Math.min(MAX, Math.max(PAGE, Number(sp.n) || PAGE));
  const filter: VideoFilter = sp.f === "todo" || sp.f === "done" ? sp.f : "all";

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
  const base = `/admin/channels/${channel.id}`;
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
                        {lesson.published ? "Đã có bài" : "Đã có bài (nháp)"}
                      </span>
                      <ButtonLink href={`/admin/${lesson.id}`} size="sm" className="ml-auto">
                        Sửa bài
                      </ButtonLink>
                    </>
                  ) : (
                    <ButtonLink href={`/admin/new?v=${v.id}`} variant="primary" size="sm" className="ml-auto">
                      <Plus className="size-3.5" aria-hidden /> Thêm bài
                    </ButtonLink>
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

async function Header({ params }: PageProps<"/admin/channels/[id]">) {
  await requireAdmin();
  const channel = getChannel(Number((await params).id));
  if (!channel) notFound();
  return (
    <AdminPageHeader
      crumbs={[
        { label: "Nội dung học tập" },
        { label: "Kênh YouTube", href: "/admin/channels" },
        { label: channel.title },
      ]}
      title={channel.title}
      description={channel.handle || `Channel ID: ${channel.channelId}`}
      actions={
        <>
          <ButtonLink href="/admin/channels" variant="ghost" size="sm">
            <ArrowLeft className="size-3.5" aria-hidden /> Các kênh
          </ButtonLink>
          <a href={`https://www.youtube.com/channel/${channel.channelId}`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <ExternalLink className="size-3.5" aria-hidden /> YouTube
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

export default function ChannelPage(props: PageProps<"/admin/channels/[id]">) {
  return (
    <>
      <Suspense fallback={null}>
        <Header {...props} />
      </Suspense>
      <Suspense fallback={<LessonGridSkeleton count={6} />}>
        <Videos {...props} />
      </Suspense>
    </>
  );
}
