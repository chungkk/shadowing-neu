import { Suspense } from "react";
import Link from "next/link";
import { BlogCardSkeleton } from "@/components/Skeleton";
import { connection } from "next/server";
import { ArrowRight } from "lucide-react";
import BlogCard from "@/components/blog/BlogCard";
import { BLOG_NAME, listBlogSummaries } from "@/lib/blog";

const GRID = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
const third = (i: number) => (i === 2 ? "sm:max-lg:hidden" : "");

async function LatestPosts() {
  await connection();
  return (
    <ul className={GRID}>
      {listBlogSummaries()
        .slice(0, 3)
        .map((p, i) => (
          <li key={p.slug} className={`flex ${third(i)}`}>
            <BlogCard post={p} />
          </li>
        ))}
    </ul>
  );
}

/** 3 bài mới nhất của Góc tiếng Đức — trang chủ và trang Tiếng Đức */
export default function BlogTeaser({ titleClass = "section-title" }: { titleClass?: string }) {
  return (
    <section aria-labelledby="sec-blog" className="flex flex-col gap-5">
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="sec-blog" className={titleClass}>
          {BLOG_NAME}
        </h2>
        <Link href="/blog" className="inline-flex min-h-10 shrink-0 items-center gap-1 text-sm font-bold text-link hover:underline">
          Xem tất cả <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <Suspense
        fallback={
          <div className={GRID} aria-hidden>
            {[0, 1, 2].map((i) => (
              <BlogCardSkeleton key={i} className={third(i)} />
            ))}
          </div>
        }
      >
        <LatestPosts />
      </Suspense>
    </section>
  );
}
