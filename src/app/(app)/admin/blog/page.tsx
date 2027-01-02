import { Suspense } from "react";
import Link from "next/link";
import { ExternalLink, Eye, EyeOff, PenLine, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { BLOG_NAME, blogAuthor, blogDate, blogKindLabel, blogPath, blogWordCount, isScheduled, listStoredPosts } from "@/lib/blog";
import { commentCountBySlug } from "@/lib/blog-comments";
import { formatStars } from "@/lib/blog-meta";
import { ratingBySlug } from "@/lib/blog-ratings";
import LevelBadge from "@/components/LevelBadge";
import { AdminSkeleton } from "@/components/Skeleton";
import { Button, ButtonLink } from "@/components/ui/Button";
import DeleteButton from "../DeleteButton";
import AdminPageHeader from "../_components/AdminPageHeader";
import { publishNow, removePost, setPostStatus } from "./actions";

async function PostList() {
  await requireAdmin("/admin/blog");
  const posts = listStoredPosts().map((p) => ({ ...p, scheduled: isScheduled(p) }));
  const comments = commentCountBySlug();
  const ratings = ratingBySlug();
  const stars = (slug: string) => {
    const r = ratings.get(slug);
    return r ? `${formatStars(r.avg)} sao (${r.count} lượt)` : "Chưa ai chấm sao";
  };
  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Nội dung học tập" }, { label: BLOG_NAME }]}
        title={BLOG_NAME}
        count={posts.length}
        description="Viết, sửa, ẩn và xoá bài ở /blog. Lưu xong bài hiện ngay, không cần cập nhật web."
        actions={
          <ButtonLink href="/admin/blog/moi" variant="primary">
            <Plus className="size-4" aria-hidden /> Viết bài mới
          </ButtonLink>
        }
      />
      <div className="card overflow-hidden p-0">
        {posts.length ? (
          <ul className="divide-y divide-line">
            {posts.map(({ post, status, scheduled }) => (
              <li key={post.slug} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Link href={`/admin/blog/${post.slug}`} className="text-base leading-snug font-semibold text-foreground hover:underline">
                    {post.title}
                  </Link>
                  <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
                    {scheduled ? <span className="badge badge-accent">Hẹn {blogDate(post.published)}</span> : status === "published" ? <span className="badge badge-ok">Đang hiện</span> : <span className="badge badge-gold">Nháp</span>}
                    <LevelBadge level={post.level} />
                    <span>{blogKindLabel(post.kind)}</span>
                    <span>{blogAuthor(post)}</span>
                    {post.updated && !scheduled && <span>{blogDate(post.updated)}</span>}
                    <span>{blogWordCount(post).toLocaleString("vi-VN")} chữ</span>
                    <span>{comments.get(post.slug) ?? 0} bình luận</span>
                    <span>{stars(post.slug)}</span>
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {scheduled && (
                    <form action={publishNow.bind(null, post.slug)}>
                      <Button type="submit" size="sm" variant="ghost">
                        <Eye className="size-3.5" aria-hidden /> Đăng ngay
                      </Button>
                    </form>
                  )}
                  {status === "published" && !scheduled && (
                    <ButtonLink href={blogPath(post.slug)} size="sm" variant="ghost">
                      <ExternalLink className="size-3.5" aria-hidden /> Xem
                    </ButtonLink>
                  )}
                  <ButtonLink href={`/admin/blog/${post.slug}`} size="sm" variant="soft">
                    <PenLine className="size-3.5" aria-hidden /> Sửa
                  </ButtonLink>
                  <form action={setPostStatus.bind(null, post.slug, status === "published" ? "draft" : "published")}>
                    <Button type="submit" size="sm" variant="ghost">
                      {status === "published" ? (
                        <>
                          <EyeOff className="size-3.5" aria-hidden /> Ẩn
                        </>
                      ) : (
                        <>
                          <Eye className="size-3.5" aria-hidden /> Đăng
                        </>
                      )}
                    </Button>
                  </form>
                  <DeleteButton action={removePost.bind(null, post.slug)} confirmText={`Xoá bài “${post.title}” cùng mọi bình luận và lượt chấm sao của bài? Không lấy lại được. Chỉ muốn tạm cất thì bấm Ẩn.`} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="empty">
            <p>Chưa có bài nào.</p>
          </div>
        )}
      </div>
    </>
  );
}

export default function AdminBlogPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <PostList />
    </Suspense>
  );
}
