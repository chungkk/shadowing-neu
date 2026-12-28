"use client";

import { useState } from "react";
import BlogCard from "@/components/blog/BlogCard";
import { BLOG_KINDS, type BlogKind, type BlogSummary } from "@/lib/blog-meta";

/** Bài mới nhất nổi bật ở đầu, các bài còn lại bên dưới + lọc theo dạng và trình độ (chỉ hiện lựa chọn đang có bài) */
export default function BlogCatalog({ posts }: { posts: BlogSummary[] }) {
  const [kind, setKind] = useState<BlogKind | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const kinds = BLOG_KINDS.filter((k) => posts.some((p) => p.kind === k.id));
  const levels = [...new Set(posts.map((p) => p.level))].sort();
  const shown = posts.filter((p) => (!kind || p.kind === kind) && (!level || p.level === level));

  const [lead, ...rest] = shown;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-start lg:justify-between lg:gap-6">
        <div role="group" aria-label="Lọc theo dạng bài" className="flex flex-wrap gap-2">
          <button type="button" aria-pressed={!kind} onClick={() => setKind(null)} className="chip max-md:min-h-10">
            Tất cả
          </button>
          {kinds.map((k) => (
            <button key={k.id} type="button" aria-pressed={kind === k.id} onClick={() => setKind(kind === k.id ? null : k.id)} className="chip max-md:min-h-10">
              {k.label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Lọc theo trình độ" className="flex shrink-0 flex-wrap gap-2">
          {levels.map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(level === l ? null : l)} className="chip max-md:min-h-10">
              {l}
            </button>
          ))}
        </div>
      </div>
      {lead ? (
        <ul className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <li key={lead.slug} className="flex min-w-0 lg:col-span-2">
            <BlogCard post={lead} as="h2" layout="lead" />
          </li>
          {rest.map((p) => (
            <li key={p.slug} className="flex min-w-0">
              <BlogCard post={p} as="h2" layout="row" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="surface p-4 text-sm text-muted">Chưa có bài nào khớp cả hai lựa chọn này.</p>
      )}
    </div>
  );
}
