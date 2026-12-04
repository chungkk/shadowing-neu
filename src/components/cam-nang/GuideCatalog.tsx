"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Scale, Search, X } from "lucide-react";
import type { CamNangCategory, CamNangCategoryId, CamNangSummary } from "@/lib/cam-nang-types";

function normalizeVi(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss");
}

export default function GuideCatalog({
  categories,
  articles,
}: {
  categories: readonly CamNangCategory[];
  articles: CamNangSummary[];
}) {
  const [query, setQuery] = useState("");
  const [selectedCat, setSelectedCat] = useState<CamNangCategoryId | "ALL">("ALL");

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const q = normalizeVi(query.trim());
    return articles.filter((a) => {
      if (selectedCat !== "ALL" && a.category !== selectedCat) return false;
      if (!q) return true;
      const cat = catMap.get(a.category);
      const hay = normalizeVi(
        `${a.title} ${a.summary} ${a.keywords.join(" ")} ${a.laws.join(" ")} ${cat?.title ?? ""} ${cat?.germanTitle ?? ""}`,
      );
      return hay.includes(q);
    });
  }, [articles, query, selectedCat, catMap]);

  const grouped = useMemo(() => {
    const map = new Map<CamNangCategoryId, CamNangSummary[]>();
    for (const a of filtered) {
      const list = map.get(a.category);
      if (list) list.push(a);
      else map.set(a.category, [a]);
    }
    return categories
      .map((cat) => ({
        category: cat,
        items: map.get(cat.id) ?? [],
      }))
      .filter((g) => g.items.length > 0);
  }, [categories, filtered]);

  const countByCat = useMemo(() => {
    const m = new Map<CamNangCategoryId, number>();
    for (const a of articles) m.set(a.category, (m.get(a.category) ?? 0) + 1);
    return m;
  }, [articles]);

  return (
    <div className="flex flex-col gap-6">
      {/* Thanh tìm kiếm & bộ lọc 5 nhóm lĩnh vực */}
      <div className="card flex flex-col gap-3.5 p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo thủ tục, từ khóa Đức hoặc điều luật (vd: Anmeldung, § 16b, đổi bằng lái, thuế…)"
            aria-label="Tìm bài cẩm nang"
            className="input w-full pl-10 pr-10 text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Xoá từ khoá tìm kiếm"
              className="absolute top-1/2 right-2.5 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <nav aria-label="Lọc theo lĩnh vực" className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat("ALL")}
            aria-pressed={selectedCat === "ALL"}
            className={`chip hit-44 cursor-pointer text-xs ${selectedCat === "ALL" ? "border-accent bg-accent-soft font-bold text-accent-text" : ""}`}
          >
            Tất cả <span className="tabular-nums opacity-75">{articles.length}</span>
          </button>
          {categories.map((cat) => {
            const cnt = countByCat.get(cat.id) ?? 0;
            if (!cnt) return null;
            const active = selectedCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                aria-pressed={active}
                className={`chip hit-44 cursor-pointer text-xs ${active ? "border-accent bg-accent-soft font-bold text-accent-text" : ""}`}
              >
                {cat.title} <span className="tabular-nums opacity-75">{cnt}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Kết quả theo từng nhóm lĩnh vực */}
      {grouped.length === 0 ? (
        <div className="card empty py-10">
          <p className="text-base font-semibold text-foreground">Không tìm thấy bài cẩm nang phù hợp.</p>
          <p className="text-sm text-muted">Hãy thử từ khoá ngắn hơn như “cư trú”, “thuế”, “bằng lái” hoặc xoá bộ lọc.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setSelectedCat("ALL");
            }}
            className="btn mt-2"
          >
            Xem tất cả {articles.length} bài cẩm nang
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {grouped.map(({ category, items }) => (
            <section key={category.id} id={`nhom-${category.id}`} aria-labelledby={`cat-${category.id}`} className="flex scroll-mt-20 flex-col gap-3.5">
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                    <h2 id={`cat-${category.id}`} className="section-title">
                      <Link href={`/cam-nang/chu-de/${category.id}`} className="hover:text-accent-text hover:underline">
                        {category.order}. {category.title}
                      </Link>
                    </h2>
                    <span lang="de" className="text-xs font-medium text-muted">
                      {category.germanTitle}
                    </span>
                    <span className="badge badge-muted font-mono tabular-nums">{items.length}</span>
                  </div>
                  <Link
                    href={`/cam-nang/chu-de/${category.id}`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline"
                  >
                    Xem chuyên mục <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
                <p className="text-sm text-muted">{category.description}</p>
              </div>

              <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((a) => (
                  <li key={a.id} className="flex">
                    <Link
                      href={`/cam-nang/${a.id}`}
                      className="group card card-link flex w-full flex-col gap-3 p-4 sm:p-5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base leading-snug font-bold text-foreground transition-colors group-hover:text-accent-text">
                          {a.title}
                        </h3>
                        <ArrowRight className="mt-1 size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none" aria-hidden />
                      </div>

                      <p className="line-clamp-3 text-xs leading-relaxed text-muted sm:text-[13px]">{a.summary}</p>

                      <div className="mt-auto flex flex-col gap-2.5 border-t border-line pt-3">
                        {a.laws.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {a.laws.slice(0, 3).map((law) => (
                              <span
                                key={law}
                                lang="de"
                                className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted"
                              >
                                {law}
                              </span>
                            ))}
                            {a.laws.length > 3 && (
                              <span className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted">
                                +{a.laws.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2 text-xs text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Scale className="size-3.5" aria-hidden />
                            {a.laws.length > 0 ? `${a.laws.length} điều luật` : "Nguồn chính thức"}
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="size-3.5" aria-hidden />
                            ~{a.readingMinutes} phút đọc
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
