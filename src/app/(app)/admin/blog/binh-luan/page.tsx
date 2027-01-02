import { Suspense } from "react";
import Link from "next/link";
import { Check, EyeOff } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { blogPath, listStoredPosts } from "@/lib/blog";
import { commentCounts, listComments, type CommentFilter } from "@/lib/blog-comments";
import { AdminSkeleton } from "@/components/Skeleton";
import { Button } from "@/components/ui/Button";
import DeleteButton from "../../DeleteButton";
import AdminPageHeader from "../../_components/AdminPageHeader";
import { moderateComment, removeComment } from "../actions";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const timeFmt = new Intl.DateTimeFormat("vi-VN", { day: "numeric", month: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Berlin" });

async function CommentList({ searchParams }: Props) {
  await requireAdmin("/admin/blog/binh-luan");
  const sp = await searchParams;
  const filter: CommentFilter = sp.loc === "pending" || sp.loc === "visible" || sp.loc === "hidden" ? sp.loc : "all";
  const counts = commentCounts();
  const total = counts.pending + counts.visible + counts.hidden;
  const items = listComments(filter);
  const titles = new Map(listStoredPosts().map((p) => [p.post.slug, p.post.title]));
  const tabs: { id: CommentFilter; label: string; n: number }[] = [
    { id: "all", label: "Tất cả", n: total },
    { id: "pending", label: "Chờ duyệt", n: counts.pending },
    { id: "visible", label: "Đang hiện", n: counts.visible },
    { id: "hidden", label: "Đã ẩn", n: counts.hidden },
  ];

  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Người dùng & Cộng đồng" }, { label: "Bình luận" }]}
        title="Bình luận"
        count={total}
        description="Bình luận dưới bài Góc tiếng Đức hiện ngay khi gửi, riêng bình luận có link thì chờ duyệt. Bấm vào bài để trả lời."
      />
      <nav aria-label="Lọc bình luận" className="flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <Link key={t.id} href={t.id === "all" ? "/admin/blog/binh-luan" : `/admin/blog/binh-luan?loc=${t.id}`} aria-current={filter === t.id ? "page" : undefined} className="chip text-xs">
            {t.label}
            <span className="font-mono tabular-nums opacity-70">{t.n}</span>
          </Link>
        ))}
      </nav>
      <div className="card overflow-hidden p-0">
        {items.length ? (
          <ul className="divide-y divide-line">
            {items.map((c) => (
              <li key={c.id} className="flex flex-col gap-2.5 p-4">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-muted">
                  {c.status === "visible" && <span className="badge badge-ok">Đang hiện</span>}
                  {c.status === "pending" && <span className="badge badge-gold">Chờ duyệt</span>}
                  {c.status === "hidden" && <span className="badge badge-muted">Đã ẩn</span>}
                  <Link href={`/admin/users/${c.userId}`} className="font-semibold text-foreground hover:underline">
                    {c.userName}
                  </Link>
                  <span>{timeFmt.format(c.at)}</span>
                  <Link href={`${blogPath(c.slug)}#binh-luan-${c.parentId ?? c.id}`} className="font-semibold text-link hover:underline">
                    {titles.get(c.slug) ?? c.slug}
                  </Link>
                  {c.parentId !== null && <span>trả lời #{c.parentId}</span>}
                </div>
                <p className="max-w-[75ch] text-[0.95rem] leading-relaxed break-words whitespace-pre-line text-foreground">{c.body}</p>
                <div className="flex flex-wrap items-center gap-1.5">
                  {c.status !== "visible" && (
                    <form action={moderateComment.bind(null, c.id, "visible")}>
                      <Button type="submit" size="sm" variant="soft">
                        <Check className="size-3.5" aria-hidden /> {c.status === "pending" ? "Duyệt" : "Hiện lại"}
                      </Button>
                    </form>
                  )}
                  {c.status !== "hidden" && (
                    <form action={moderateComment.bind(null, c.id, "hidden")}>
                      <Button type="submit" size="sm" variant="ghost">
                        <EyeOff className="size-3.5" aria-hidden /> Ẩn
                      </Button>
                    </form>
                  )}
                  <DeleteButton action={removeComment.bind(null, c.id)} confirmText="Xoá bình luận này? Không lấy lại được." />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            <p>{total ? "Không có bình luận nào trong mục này." : "Chưa có bình luận nào."}</p>
          </div>
        )}
      </div>
    </>
  );
}

export default function AdminCommentsPage(props: Props) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <CommentList {...props} />
    </Suspense>
  );
}
