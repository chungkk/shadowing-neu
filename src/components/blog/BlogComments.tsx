import { connection } from "next/server";
import CommentBox, { CommentTools } from "@/components/blog/CommentBox";
import { getCurrentUser } from "@/lib/auth";
import { commentThreads, type BlogComment } from "@/lib/blog-comments";

const dateFmt = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Berlin" });

function CommentItem({ c, viewer }: { c: BlogComment; viewer: { id: number; admin: boolean } | null }) {
  if (c.status === "removed") return <p className="text-[0.9375rem] text-muted italic">Bình luận đã xoá</p>;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
        <b className="font-bold break-words text-foreground">{c.userName}</b>
        {c.isAdmin && <span className="badge badge-accent">HalloVN</span>}
        <time dateTime={new Date(c.at).toISOString()}>{dateFmt.format(c.at)}</time>
        {c.status === "pending" && <span className="badge badge-gold">Chờ duyệt, chỉ bạn thấy</span>}
      </p>
      {/* Chữ thuần: không biến địa chỉ web thành link, để không ai bình luận nhằm lấy link */}
      <p className="text-base leading-relaxed break-words whitespace-pre-line text-foreground">{c.body}</p>
      <CommentTools id={c.id} slug={c.slug} canReply={!!viewer && c.status === "visible"} canDelete={!!viewer && (viewer.admin || viewer.id === c.userId)} canReport={c.status === "visible" && viewer?.id !== c.userId} />
    </div>
  );
}

/** Bình luận dưới bài: render ở server nên Google đọc được; viết phải đăng nhập */
export default async function BlogComments({ slug }: { slug: string }) {
  await connection();
  const user = await getCurrentUser();
  const threads = commentThreads(slug, user?.id ?? null);
  const count = threads.reduce((n, t) => n + [t, ...t.replies].filter((c) => c.status === "visible").length, 0);
  const viewer = user && { id: user.id, admin: user.role === "admin" };

  return (
    <section id="binh-luan" aria-labelledby="tieu-de-binh-luan" className="flex max-w-[46rem] scroll-mt-20 flex-col gap-6">
      <h2 id="tieu-de-binh-luan" className="font-display text-xl leading-snug font-bold tracking-[-0.025em] text-foreground sm:text-2xl">
        Bình luận{count > 0 && ` (${count})`}
      </h2>
      <CommentBox slug={slug} userName={user?.name ?? null} />
      {threads.length > 0 ? (
        <ul className="divide-y divide-line">
          {threads.map((t) => (
            <li key={t.id} id={`binh-luan-${t.id}`} className="flex scroll-mt-20 flex-col gap-5 py-5">
              <CommentItem c={t} viewer={viewer} />
              {t.replies.length > 0 && (
                <ul className="flex flex-col gap-5 pl-5 sm:pl-8">
                  {t.replies.map((r) => (
                    <li key={r.id}>
                      <CommentItem c={r} viewer={viewer} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-[0.9375rem] text-muted">Chưa có bình luận nào. Bạn có thắc mắc hay ví dụ hay thì viết ở trên nhé.</p>
      )}
    </section>
  );
}
