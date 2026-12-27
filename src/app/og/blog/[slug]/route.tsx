import { connection } from "next/server";
import { BLOG_NAME, blogKindLabel, getBlogPost } from "@/lib/blog";
import { renderOgImage } from "@/lib/company/ogImage";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  await connection();
  const post = getBlogPost((await params).slug);
  if (!post) return new Response("Not found", { status: 404 });
  const res = await renderOgImage({
    eyebrow: `${BLOG_NAME} · ${blogKindLabel(post.kind)}`,
    title: post.title,
    subtitle: post.description,
    accent: "#15803d",
  });
  res.headers.set("Cache-Control", "public, max-age=86400"); // địa chỉ ảnh có ?v=<ngày sửa> (blogOgImage)
  return res;
}
