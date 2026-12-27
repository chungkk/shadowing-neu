import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import BlogCatalog from "@/components/blog/BlogCatalog";
import { BLOG_NAME, blogAuthor, blogPath, listBlogPosts, listBlogSummaries } from "@/lib/blog";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

const DESCRIPTION =
  "Giải nghĩa cụm từ, câu nói đời thường và những từ tiếng Đức dễ nhầm bằng tiếng Việt, kèm ví dụ có phát âm và câu nghe được trong video thật.";

export const metadata: Metadata = {
  ...pageMeta({ title: `${BLOG_NAME}: cụm từ, câu nói và lỗi hay gặp`, description: DESCRIPTION, path: "/blog" }),
  alternates: { canonical: "/blog", types: { "application/rss+xml": "/blog/rss.xml" } },
};

async function BlogList() {
  await connection();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Blog",
        "@id": `${SITE_URL}/blog#blog`,
        name: BLOG_NAME,
        description: DESCRIPTION,
        url: `${SITE_URL}/blog`,
        inLanguage: "vi",
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
        blogPost: listBlogPosts().map((p) => ({
          "@type": "BlogPosting",
          headline: p.title,
          url: SITE_URL + blogPath(p.slug),
          datePublished: p.published,
          dateModified: p.updated,
          author: { "@type": "Person", name: blogAuthor(p) },
        })),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: BLOG_NAME, item: `${SITE_URL}/blog` },
        ],
      },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <BlogCatalog posts={listBlogSummaries()} />
    </>
  );
}

export default function BlogIndexPage() {
  return (
    <main className="page gap-7" data-sec="de">
      <PageHeader sec="de" title={BLOG_NAME} sub="Cụm từ, câu nói và những chỗ dễ nhầm trong tiếng Đức, giải thích bằng tiếng Việt." />
      <Suspense fallback={<ListSkeleton rows={4} title={false} />}>
        <BlogList />
      </Suspense>
    </main>
  );
}
