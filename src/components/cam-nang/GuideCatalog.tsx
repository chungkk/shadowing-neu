"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Search, X } from "lucide-react";
import GuideCard from "@/components/cam-nang/GuideCard";
import { Button } from "@/components/ui/Button";
import { buildSearchHaystack, tokenizeSearchQuery } from "@/lib/cam-nang-fold";
import type { CamNangCategory, CamNangCategoryId, CamNangSummary } from "@/lib/cam-nang-types";

function syncFilterUrl(nextQuery: string, nextCat: CamNangCategoryId | "ALL") {
  if (typeof window === "undefined") return;
  const params = new URLSearchParams(window.location.search);
  const trimmed = nextQuery.trim();
  if (trimmed) params.set("q", trimmed);
  else params.delete("q");
  if (nextCat !== "ALL") params.set("nhom", nextCat);
  else params.delete("nhom");
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
  window.history.replaceState(window.history.state, "", nextUrl);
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

  // Đọc bộ lọc từ URL sau hydration (không dùng useSearchParams để giữ nguyên 38 link bài trong HTML tĩnh)
  useEffect(() => {
    const syncFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const q = params.get("q") ?? "";
      const nhom = params.get("nhom") ?? "";
      setQuery(q);
      setSelectedCat(categories.some((c) => c.id === nhom) ? (nhom as CamNangCategoryId) : "ALL");
    };
    syncFromUrl();
    window.addEventListener("popstate", syncFromUrl);
    return () => window.removeEventListener("popstate", syncFromUrl);
  }, [categories]);

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const haystackById = useMemo(() => {
    const m = new Map<string, string>();
    for (const a of articles) {
      const cat = catMap.get(a.category);
      m.set(
        a.id,
        buildSearchHaystack(
          `${a.title} ${a.summary} ${a.factShort ?? ""} ${a.keywords.join(" ")} ${a.laws.join(" ")} ${cat?.title ?? ""} ${cat?.germanTitle ?? ""}`,
        ),
      );
    }
    return m;
  }, [articles, catMap]);

  const filtered = useMemo(() => {
    const tokens = tokenizeSearchQuery(query);
    return articles.filter((a) => {
      if (selectedCat !== "ALL" && a.category !== selectedCat) return false;
      if (tokens.length === 0) return true;
      const hay = haystackById.get(a.id) ?? "";
      return tokens.every((tok) => hay.includes(tok));
    });
  }, [articles, query, selectedCat, haystackById]);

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

  const handleQueryChange = (next: string) => {
    setQuery(next);
    syncFilterUrl(next, selectedCat);
  };

  const handleCategoryChange = (next: CamNangCategoryId | "ALL") => {
    setSelectedCat(next);
    syncFilterUrl(query, next);
  };

  const handleReset = () => {
    setQuery("");
    setSelectedCat("ALL");
    syncFilterUrl("", "ALL");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Thanh tìm kiếm & bộ lọc 5 nhóm lĩnh vực */}
      <div className="card flex flex-col gap-3.5 p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Tìm thủ tục, từ khoá hoặc điều luật"
            aria-label="Tìm bài cẩm nang"
            className="input w-full pl-10 pr-10 text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => handleQueryChange("")}
              aria-label="Xoá từ khoá tìm kiếm"
              className="absolute top-1/2 right-2.5 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <nav
          aria-label="Lọc theo lĩnh vực"
          className="-mx-1 flex flex-nowrap gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)] max-md:[-webkit-mask-image:linear-gradient(to_right,#000_calc(100%-2rem),transparent)] max-md:after:w-6 max-md:after:shrink-0 max-md:after:content-[''] md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:py-0"
        >
          <button
            type="button"
            onClick={() => handleCategoryChange("ALL")}
            aria-pressed={selectedCat === "ALL"}
            className={`chip hit-44 shrink-0 cursor-pointer text-xs ${selectedCat === "ALL" ? "border-accent bg-accent-soft font-bold text-accent-text" : ""}`}
          >
            Tất cả
          </button>
          {categories.map((cat) => {
            const cnt = countByCat.get(cat.id) ?? 0;
            if (!cnt) return null;
            const active = selectedCat === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.id)}
                aria-pressed={active}
                className={`chip hit-44 shrink-0 cursor-pointer text-xs ${active ? "border-accent bg-accent-soft font-bold text-accent-text" : ""}`}
              >
                {cat.title}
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
          <Button onClick={handleReset} className="mt-2">
            Xem tất cả {articles.length} bài cẩm nang
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {grouped.map(({ category, items }) => (
            <section key={category.id} id={`nhom-${category.id}`} aria-labelledby={`cat-${category.id}`} className="flex scroll-mt-20 flex-col gap-3.5">
              <h2 id={`cat-${category.id}`} className="section-title">
                <Link href={`/cam-nang/chu-de/${category.id}`} className="group inline-flex items-center gap-2 hover:text-accent-text">
                  {category.title}
                  <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none" aria-hidden />
                </Link>
              </h2>

              <ul className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((a) => (
                  <li key={a.id} className="flex">
                    <GuideCard article={a} Heading="h3" />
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
