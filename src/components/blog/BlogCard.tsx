import Link from "next/link";
import LevelBadge from "@/components/LevelBadge";
import BlogByline from "@/components/blog/BlogByline";
import BlogCover from "@/components/blog/BlogCover";
import { blogKindLabel, blogPath, blogTitleText, type BlogSummary } from "@/lib/blog-meta";

/**
 * Thẻ bài: ảnh bìa, dạng bài, tiêu đề, mô tả, người viết.
 * card = bìa trên chữ dưới · row = từ sm trở lên bìa nằm bên trái · lead = bài nổi bật đầu trang danh sách
 */
const LAYOUT = {
  card: { link: "", cover: "", body: "p-5", title: "text-lg", text: "line-clamp-2 text-sm" },
  row: { link: "sm:flex-row", cover: "sm:w-[42%] sm:shrink-0 sm:self-stretch", body: "p-5", title: "text-lg", text: "line-clamp-2 text-sm" },
  lead: { link: "lg:flex-row", cover: "lg:w-[56%] lg:shrink-0 lg:self-stretch", body: "p-5 sm:p-7 lg:justify-center lg:p-9", title: "text-2xl sm:text-3xl", text: "line-clamp-3 text-[0.9375rem] sm:text-base" },
};

export default function BlogCard({ post, as: Title = "h3", layout = "card" }: { post: BlogSummary; as?: "h2" | "h3"; layout?: keyof typeof LAYOUT }) {
  const c = LAYOUT[layout];
  return (
    <Link href={blogPath(post.slug)} data-sec="de" className={`card card-link flex w-full min-w-0 flex-col overflow-hidden p-0 ${c.link}`}>
      <BlogCover post={post} eager={layout === "lead"} className={c.cover} />
      <span className={`flex min-w-0 flex-1 flex-col gap-2.5 ${c.body}`}>
        <span className="flex items-center gap-2 text-xs font-medium text-muted">
          <LevelBadge level={post.level} />
          {blogKindLabel(post.kind)}
        </span>
        <Title className={`font-display leading-snug font-bold tracking-[-0.025em] text-balance text-foreground ${c.title}`}>{blogTitleText(post.title)}</Title>
        <span className={`leading-relaxed text-muted ${c.text}`}>{post.description}</span>
        <span className={layout === "lead" ? "pt-3" : "mt-auto pt-2"}>
          <BlogByline author={post.author} published={post.published} minutes={post.minutes} />
        </span>
      </span>
    </Link>
  );
}
