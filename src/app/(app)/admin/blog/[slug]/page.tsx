import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { BLOG_NAME, blogAuthor, blogPath, getStoredPost } from "@/lib/blog";
import { toBlogForm } from "@/lib/blog-form";
import { AdminSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";
import AdminPageHeader from "../../_components/AdminPageHeader";
import BlogEditor from "../BlogEditor";

type Props = { params: Promise<{ slug: string }> };

async function EditPost({ params }: Props) {
  const { slug } = await params;
  await requireAdmin(`/admin/blog/${slug}`);
  const stored = getStoredPost(slug);
  if (!stored) notFound();
  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: BLOG_NAME, href: "/admin/blog" }, { label: "Sửa bài" }]}
        title={stored.post.title}
        actions={
          stored.status === "published" && (
            <ButtonLink href={blogPath(slug)} variant="ghost">
              <ExternalLink className="size-4" aria-hidden /> Xem trên web
            </ButtonLink>
          )
        }
      />
      <BlogEditor key={slug} slug={slug} initial={toBlogForm(stored.post, blogAuthor(stored.post))} status={stored.status} />
    </>
  );
}

export default function EditBlogPostPage(props: Props) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <EditPost {...props} />
    </Suspense>
  );
}
