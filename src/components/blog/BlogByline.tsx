import { blogDate } from "@/lib/blog-meta";

/** Người viết · ngày đăng · phút đọc, dùng trên thẻ bài */
export default function BlogByline({ author, published, minutes }: { author: string; published: string; minutes: number }) {
  return (
    <span className="flex items-center gap-2.5 text-xs text-muted">
      <AuthorMark name={author} className="size-7 text-xs" />
      <span className="flex flex-wrap items-center gap-x-1.5">
        <b className="font-semibold text-foreground">{author}</b>
        <span aria-hidden>·</span>
        <time dateTime={published}>{blogDate(published)}</time>
        <span aria-hidden>·</span>
        <span>đọc {minutes} phút</span>
      </span>
    </span>
  );
}

export function AuthorMark({ name, className = "" }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--sec-tile)] font-bold text-[var(--on-sec-tile)] ${className}`}>
      {[...name][0]?.toUpperCase()}
    </span>
  );
}
