import Link from "next/link";
import { Bot, ExternalLink, FilePlus2, Headphones, Tv } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { listChannels, listLessons } from "@/lib/db";
import { removeChannel } from "../actions";
import DeleteButton from "../DeleteButton";
import AddChannelForm from "../channels/AddChannelForm";
import AdminPageHeader from "./AdminPageHeader";
import { channelPath } from "@/lib/channel-back";
import { ButtonLink, iconButtonClass } from "@/components/ui/Button";

/**
 * Danh sách kênh đã lưu của 1 mục menu: "Kênh YouTube" (/admin/channels) hoặc "Podcast" (/admin/podcasts).
 * Bấm kênh → trang kênh: lưới video / tập mới nhất, mỗi thẻ có nút "Thêm bài" 1 chạm (podcast không có phụ đề → Whisper).
 */
export default async function ChannelList({ kind }: { kind: "youtube" | "podcast" }) {
  await requireAdmin();
  const podcast = kind === "podcast";
  const channels = listChannels().filter((c) => (c.kind === "podcast") === podcast);
  const lessons = listLessons({ includeDrafts: true });

  // Đếm số bài đã tạo theo @handle hoặc tên kênh
  const countByHandle = new Map<string, number>();
  const countByTitle = new Map<string, number>();
  for (const l of lessons) {
    const h = l.channelUrl?.match(/\/(@[^/?#]+)/)?.[1]?.toLowerCase();
    if (h) countByHandle.set(h, (countByHandle.get(h) ?? 0) + 1);
    const t = l.channel?.trim().toLowerCase();
    if (t) countByTitle.set(t, (countByTitle.get(t) ?? 0) + 1);
  }

  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Nội dung học tập" }, { label: podcast ? "Podcast" : "Kênh YouTube" }]}
        title={podcast ? "Podcast" : "Kênh YouTube"}
        count={channels.length}
        description={
          podcast
            ? "Dán link Apple Podcasts hoặc RSS để lưu podcast. Mở podcast → các tập mới nhất hiện ra, bấm \"Thêm bài\" là xong (tập không có phụ đề tự tạo bằng Whisper) — hoặc bật Tự động đăng để tập mới tự thành bài."
            : "Lưu sẵn các kênh YouTube tiếng Đức hay để duyệt video mới và tạo bài học Shadowing chỉ bằng 1 chạm — hoặc bật Tự động đăng trong trang kênh để video mới tự thành bài."
        }
        actions={
          podcast ? (
            <ButtonLink href="/admin/new" variant="ghost" size="sm" title="Dán link 1 tập (Apple Podcasts ?i=… / file .mp3) để tạo bài lẻ">
              <FilePlus2 className="size-3.5" aria-hidden /> Thêm 1 tập lẻ
            </ButtonLink>
          ) : undefined
        }
      />
      <AddChannelForm podcast={podcast} />
      {channels.length ? (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {channels.map((c) => {
            const n =
              (c.handle ? countByHandle.get(c.handle.toLowerCase()) : undefined) ??
              countByTitle.get(c.title.trim().toLowerCase()) ??
              0;
            return (
              <li key={c.id} className="card flex flex-col gap-3 p-4 transition-colors hover:border-line-strong">
                <Link href={channelPath(c)} className="flex min-w-0 items-center gap-3">
                  {c.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={c.avatar}
                      alt=""
                      className={`size-12 shrink-0 border border-line bg-card-2 object-cover ${c.kind === "podcast" ? "rounded-lg" : "rounded-full"}`}
                    />
                  ) : (
                    <span className="icon-bubble tint-muted size-12 shrink-0">
                      {podcast ? <Headphones className="size-5" aria-hidden /> : <Tv className="size-5" aria-hidden />}
                    </span>
                  )}
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate font-bold text-foreground">{c.title}</span>
                    {c.kind === "podcast" ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted">
                        <Headphones className="size-3" aria-hidden /> Podcast
                      </span>
                    ) : (
                      c.handle && <span className="truncate text-xs text-muted">{c.handle}</span>
                    )}
                    <span className="font-mono text-xs text-sec-text tabular-nums">{n} bài học trên HalloVN</span>
                    {c.auto.enabled && (
                      <span className="badge badge-ok mt-0.5 w-fit gap-1 text-xs">
                        <Bot className="size-3" aria-hidden /> Tự đăng · {c.auto.level}
                        {c.auto.published ? "" : " · nháp"}
                      </span>
                    )}
                  </div>
                </Link>
                <div className="mt-auto flex items-center gap-1.5 border-t border-line pt-3">
                  <ButtonLink href={channelPath(c)} size="sm" className="flex-1">
                    {c.kind === "podcast" ? "Duyệt tập" : "Duyệt video"}
                  </ButtonLink>
                  <a
                    href={c.kind === "podcast" ? c.siteUrl || c.feedUrl : `https://www.youtube.com/channel/${c.channelId}`}
                    target="_blank"
                    rel="noreferrer"
                    className={iconButtonClass("size-8 rounded-lg border border-line text-muted hover:bg-card-2 hover:text-foreground")}
                    title={c.kind === "podcast" ? "Mở trang của podcast" : "Mở kênh trên YouTube"}
                    aria-label={`${c.title} — trang gốc`}
                  >
                    <ExternalLink className="size-3.5" aria-hidden />
                  </a>
                  <DeleteButton
                    action={removeChannel.bind(null, c.id)}
                    confirmText={`Xoá kênh “${c.title}” khỏi danh sách? Bài học đã tạo từ kênh vẫn giữ nguyên.`}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="card empty">
          <span className="icon-bubble tint-muted">
            {podcast ? <Headphones className="size-5" aria-hidden /> : <Tv className="size-5" aria-hidden />}
          </span>
          <p>{podcast ? "Chưa lưu podcast nào. Dán link Apple Podcasts hoặc RSS ở trên để thêm." : "Chưa lưu kênh nào. Dán link kênh YouTube hoặc @ten-kenh ở trên để thêm."}</p>
        </div>
      )}
    </>
  );
}
