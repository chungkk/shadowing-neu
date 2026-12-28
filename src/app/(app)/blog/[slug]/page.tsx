import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, ArrowRight, Star } from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import { ListSkeleton } from "@/components/Skeleton";
import { AuthorMark } from "@/components/blog/BlogByline";
import BlogCard from "@/components/blog/BlogCard";
import BlogComments from "@/components/blog/BlogComments";
import BlogCover from "@/components/blog/BlogCover";
import BlogRating from "@/components/blog/BlogRating";
import BlogPostView from "@/components/blog/BlogPostView";
import { TocRail } from "@/components/blog/BlogToc";
import { commentThreads } from "@/lib/blog-comments";
import {
  BLOG_NAME,
  blogAuthor,
  blogDate,
  blogKindLabel,
  blogOgImage,
  blogPath,
  blogReadMinutes,
  blogTitleText,
  blogToc,
  blogWordCount,
  formatStars,
  getBlogPost,
  relatedPosts,
} from "@/lib/blog";
import { ratingOf } from "@/lib/blog-ratings";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

/** Tờ giấy trắng; điện thoại tràn sát hai mép màn hình để chữ không bị bóp hẹp */
const SHEET = "card blog-sheet px-4 py-7 max-sm:-mx-4 max-sm:rounded-none max-sm:border-x-0 max-sm:shadow-none sm:p-8 lg:px-10 lg:py-12";

type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  await connection();
  const post = getBlogPost((await params).slug);
  if (!post) return { title: "Không tìm thấy bài viết", robots: { index: false, follow: false } };
  const meta = pageMeta({
    title: post.seoTitle,
    description: post.description,
    path: blogPath(post.slug),
    type: "article",
    image: { url: blogOgImage(post), width: 1200, height: 630, alt: post.title },
  });
  return {
    ...meta,
    authors: [{ name: blogAuthor(post) }],
    openGraph: { ...meta.openGraph, type: "article", publishedTime: post.published, modifiedTime: post.updated, authors: [blogAuthor(post)], section: blogKindLabel(post.kind) },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 }, // cho Google dùng ảnh lớn (Discover) và đoạn trích dài
  };
}

async function PostContent({ params }: PageProps) {
  await connection();
  const post = getBlogPost((await params).slug);
  if (!post) notFound();
  const url = SITE_URL + blogPath(post.slug);
  const author = blogAuthor(post);
  const comments = commentThreads(post.slug, null)
    .flatMap((t) => [t, ...t.replies])
    .filter((c) => c.status === "visible");
  const related = relatedPosts(post);
  const toc = blogToc(post);
  const rating = ratingOf(post.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${url}#bai`,
        headline: post.title,
        description: post.description,
        url,
        mainEntityOfPage: url,
        image: SITE_URL + blogOgImage(post),
        inLanguage: "vi",
        datePublished: post.published,
        dateModified: post.updated,
        articleSection: blogKindLabel(post.kind),
        wordCount: blogWordCount(post),
        educationalLevel: post.level,
        about: { "@type": "Language", name: "Tiếng Đức", alternateName: "de" },
        author: { "@type": "Person", name: author, worksFor: { "@id": ORGANIZATION_ID } },
        publisher: { "@id": ORGANIZATION_ID },
        isPartOf: { "@type": "Blog", "@id": `${SITE_URL}/blog#blog`, name: BLOG_NAME, url: `${SITE_URL}/blog` },
        commentCount: comments.length,
        ...(comments.length
          ? {
              comment: comments.slice(0, 20).map((c) => ({
                "@type": "Comment",
                text: c.body,
                dateCreated: new Date(c.at).toISOString(),
                author: { "@type": "Person", name: c.userName },
              })),
            }
          : {}),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: BLOG_NAME, item: `${SITE_URL}/blog` },
          { "@type": "ListItem", position: 3, name: post.title, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <Link href="/blog" className="-mb-4 inline-flex min-h-10 w-fit items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> {BLOG_NAME}
      </Link>

      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_14rem] lg:items-start">
        <div className="flex min-w-0 flex-col gap-3 sm:gap-6">
          <article className={SHEET}>
            <div className="blog-col flex flex-col gap-8">
              <header className="flex flex-col gap-4">
                <p className="flex items-center gap-2 text-sm font-medium text-muted">
                  <LevelBadge level={post.level} />
                  {blogKindLabel(post.kind)}
                </p>
                <h1 className="blog-title">{blogTitleText(post.title)}</h1>
                <div className="flex items-center gap-3 text-sm text-muted">
                  <AuthorMark name={author} className="size-11 text-base" />
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <b className="font-semibold text-foreground">{author}</b>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span>
                        {post.updated > post.published && "cập nhật "}
                        <time dateTime={post.updated}>{blogDate(post.updated)}</time>
                      </span>
                      <span aria-hidden>·</span>
                      <span>đọc {blogReadMinutes(post)} phút</span>
                      {rating.count > 0 && (
                        <a href="#danh-gia" aria-label={`${formatStars(rating.avg)} trên 5 sao, ${rating.count} lượt chấm`} className="inline-flex items-center gap-1 hover:text-foreground sm:ml-1">
                          <Star className="size-4 fill-gold text-gold" aria-hidden />
                          <b className="font-semibold text-foreground">{formatStars(rating.avg)}</b> ({rating.count.toLocaleString("vi-VN")})
                        </a>
                      )}
                    </p>
                  </div>
                </div>
                <BlogCover post={post} eager className="mt-2 rounded-[var(--radius)]" />
              </header>

              <BlogPostView key={post.slug} post={post} toc={toc} />

              <Suspense fallback={<div className="skeleton h-20 rounded-[var(--radius)]" />}>
                <BlogRating slug={post.slug} />
              </Suspense>

              {post.links.length > 0 && (
                <section aria-labelledby="doc-tiep" className="mt-4 flex flex-col gap-3 border-t border-line pt-8 sm:mt-8">
                  <h2 id="doc-tiep" className="blog-h2">
                    Đọc tiếp
                  </h2>
                  <ul className="flex flex-col divide-y divide-line text-base">
                    {post.links.map((l) => (
                      <li key={l.href}>
                        <Link href={l.href} className="group flex min-h-12 items-center justify-between gap-4 py-2.5 leading-snug font-semibold text-foreground transition-colors hover:text-accent-text">
                          {l.label}
                          <ArrowRight className="size-4 shrink-0 text-muted transition-colors group-hover:text-accent-text" aria-hidden />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </article>

          <div className={SHEET}>
            <Suspense fallback={<div className="blog-col skeleton h-48 rounded-[var(--radius)]" />}>
              <BlogComments slug={post.slug} />
            </Suspense>
          </div>
        </div>

        {toc.length > 2 && <TocRail items={toc} />}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="bai-khac" className="flex flex-col gap-4">
          <h2 id="bai-khac" className="section-title">
            Bài khác trong {BLOG_NAME}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <li key={p.slug} className="flex">
                <BlogCard post={p} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/* params đọc trong Suspense: khung trang + skeleton prerender được, nội dung bài stream vào sau (như trang Ngữ pháp) */
export default function BlogPostPage(props: PageProps) {
  return (
    <main className="page gap-8" data-sec="de">
      <Suspense fallback={<ListSkeleton rows={5} />}>
        <PostContent {...props} />
      </Suspense>
    </main>
  );
}
