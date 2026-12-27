import { connection } from "next/server";
import { BLOG_NAME, blogAuthor, blogPath, listBlogPosts } from "@/lib/blog";
import { SITE_URL } from "@/lib/site";

const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const rfc822 = (iso: string) => new Date(`${iso}T08:00:00Z`).toUTCString();

/** RSS của Góc tiếng Đức: trình đọc tin và Google biết có bài mới sớm hơn */
export async function GET() {
  await connection();
  const items = listBlogPosts()
    .slice(0, 50)
    .map((p) => {
      const url = SITE_URL + blogPath(p.slug);
      return `<item><title>${esc(p.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid><pubDate>${rfc822(p.published)}</pubDate><dc:creator>${esc(blogAuthor(p))}</dc:creator><description>${esc(p.description)}</description></item>`;
    })
    .join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><title>${BLOG_NAME} · HalloVN</title><link>${SITE_URL}/blog</link><description>Cụm từ, câu nói và những chỗ dễ nhầm trong tiếng Đức, giải thích bằng tiếng Việt.</description><language>vi</language><atom:link href="${SITE_URL}/blog/rss.xml" rel="self" type="application/rss+xml"/>${items}</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=600" } },
  );
}
