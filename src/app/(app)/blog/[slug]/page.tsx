import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import BlogCard from "@/components/blog/BlogCard";
import BlogComments from "@/components/blog/BlogComments";
import BlogPostView from "@/components/blog/BlogPostView";
import { commentThreads } from "@/lib/blog-comments";
import {
  BLOG_NAME,
  blogAuthor,
  blogDate,
  blogKindLabel,
  blogOgImage,
  blogPath,
  blogReadMinutes,
  blogToc,
  blogWordCount,
  getBlogPost,
  relatedPosts,
} from "@/lib/blog";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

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
      <div className="flex flex-col gap-4">
        <Link href="/blog" className="inline-flex min-h-10 w-fit items-center gap-1.5 text-sm font-semibold text-muted transition-colors hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> {BLOG_NAME}
        </Link>
        <PageHeader
          sec="de"
          compact
          title={post.title}
          sub={
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <LevelBadge level={post.level} />
              <span>
                <b className="font-semibold text-foreground">{author}</b> viết
              </span>
              <span aria-hidden>·</span>
              <span>
                {post.updated > post.published && "cập nhật "}
                <time dateTime={post.updated}>{blogDate(post.updated)}</time>
              </span>
              <span aria-hidden>·</span>
              <span>đọc {blogReadMinutes(post)} phút</span>
            </span>
          }
        />
      </div>

      <BlogPostView key={post.slug} post={post} toc={blogToc(post)} />

      {post.links.length > 0 && (
        <section aria-labelledby="doc-tiep" className="flex max-w-3xl flex-col gap-3">
          <h2 id="doc-tiep" className="text-base font-bold text-foreground">
            Đọc tiếp
          </h2>
          <ul className="flex flex-col gap-1 text-[0.9375rem]">
            {post.links.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="inline-block py-1 leading-snug text-accent-text underline-offset-4 hover:underline">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Suspense fallback={<div className="skeleton h-48 max-w-[46rem] rounded-[var(--radius)]" />}>
        <BlogComments slug={post.slug} />
      </Suspense>

      {related.length > 0 && (
        <section aria-labelledby="bai-khac" className="flex flex-col gap-4">
          <h2 id="bai-khac" className="text-base font-bold text-foreground">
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
