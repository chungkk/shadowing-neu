"use client";

import { useState } from "react";
import BlogCard from "@/components/blog/BlogCard";
import { BLOG_KINDS, type BlogKind, type BlogSummary } from "@/lib/blog-meta";

/** Danh sách bài + lọc theo dạng và trình độ (chỉ hiện lựa chọn đang có bài) */
export default function BlogCatalog({ posts }: { posts: BlogSummary[] }) {
  const [kind, setKind] = useState<BlogKind | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const kinds = BLOG_KINDS.filter((k) => posts.some((p) => p.kind === k.id));
  const levels = [...new Set(posts.map((p) => p.level))].sort();
  const shown = posts.filter((p) => (!kind || p.kind === kind) && (!level || p.level === level));

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2.5">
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
        <div role="group" aria-label="Lọc theo trình độ" className="flex flex-wrap gap-2">
          {levels.map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => setLevel(level === l ? null : l)} className="chip max-md:min-h-10">
              {l}
            </button>
          ))}
        </div>
      </div>
      {shown.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <li key={p.slug} className="flex">
              <BlogCard post={p} as="h2" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="surface p-4 text-sm text-muted">Chưa có bài nào khớp cả hai lựa chọn này.</p>
      )}
    </div>
  );
}
