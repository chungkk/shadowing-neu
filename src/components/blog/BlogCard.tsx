import Link from "next/link";
import LevelBadge from "@/components/LevelBadge";
import { blogKindLabel, blogPath, type BlogSummary } from "@/lib/blog-meta";

export default function BlogCard({ post, as: Title = "h3" }: { post: BlogSummary; as?: "h2" | "h3" }) {
  return (
    <Link href={blogPath(post.slug)} data-sec="de" className="card card-link flex w-full flex-col gap-2 p-5">
      <span className="flex items-center gap-2 text-xs font-medium text-muted">
        <LevelBadge level={post.level} />
        {blogKindLabel(post.kind)}
      </span>
      <Title className="font-display text-lg leading-snug font-bold tracking-[-0.025em] text-foreground">{post.title}</Title>
      <span className="line-clamp-3 text-sm leading-relaxed text-muted">{post.description}</span>
    </Link>
  );
}
