import Link from "next/link";
import { connection } from "next/server";
import { BLOG_NAME, blogPath, postsLinkingTo } from "@/lib/blog";

/** Ở trang khác (vd bài ngữ pháp): các bài Góc tiếng Đức có link tới trang này. Bọc trong <Suspense fallback={null}> */
export default async function BlogBacklinks({ path }: { path: string }) {
  await connection();
  const posts = postsLinkingTo(path).slice(0, 5);
  if (!posts.length) return null;
  return (
    <section aria-labelledby="tu-goc-tieng-duc" className="flex max-w-3xl flex-col gap-3">
      <h2 id="tu-goc-tieng-duc" className="text-base font-bold text-foreground">
        Đọc thêm ở {BLOG_NAME}
      </h2>
      <ul className="flex flex-col gap-1 text-[0.9375rem]">
        {posts.map((p) => (
          <li key={p.slug}>
            <Link href={blogPath(p.slug)} className="inline-block py-1 leading-snug text-accent-text underline-offset-4 hover:underline">
              {p.title}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
