import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { BLOG_AUTHOR, BLOG_NAME } from "@/lib/blog";
import { emptyBlogForm } from "@/lib/blog-form";
import { AdminSkeleton } from "@/components/Skeleton";
import AdminPageHeader from "../../_components/AdminPageHeader";
import BlogEditor from "../BlogEditor";

async function NewPost() {
  await requireAdmin("/admin/blog/moi");
  return (
    <>
      <AdminPageHeader crumbs={[{ label: BLOG_NAME, href: "/admin/blog" }, { label: "Bài mới" }]} title="Viết bài mới" />
      <BlogEditor slug={null} initial={emptyBlogForm(BLOG_AUTHOR)} status="draft" />
    </>
  );
}

export default function NewBlogPostPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <NewPost />
    </Suspense>
  );
}
