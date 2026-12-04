"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardList, FileText, Mail, PenTool, Search, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { LetterTemplateMeta, MauThuCategory, MauThuCategoryId, MauThuFormat } from "@/lib/mau-thu";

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

const FORMAT_META: Record<MauThuFormat, { label: string; badgeClass: string }> = {
  din5008: { label: "DIN 5008", badgeClass: "badge-accent" },
  email: { label: "E-MAIL", badgeClass: "badge-link" },
  bewerbung: { label: "CV & THƯ", badgeClass: "badge-grape" },
  "form-guide": { label: "TỜ KHAI", badgeClass: "badge-coral" },
};

function FormatIcon({ format }: { format: MauThuFormat }) {
  if (format === "email") return <Mail className="size-3" aria-hidden />;
  if (format === "form-guide") return <ClipboardList className="size-3" aria-hidden />;
  return <FileText className="size-3" aria-hidden />;
}

export default function LetterCatalog({
  categories,
  templates,
}: {
  categories: readonly MauThuCategory[];
  templates: LetterTemplateMeta[];
}) {
  const [query, setQuery] = useState("");
  const [selectedCat, setSelectedCat] = useState<MauThuCategoryId | "ALL">("ALL");
  const [selectedFormat, setSelectedFormat] = useState<MauThuFormat | "ALL">("ALL");

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const q = normalizeVi(query.trim());
    return templates.filter((t) => {
      if (selectedCat !== "ALL" && t.category !== selectedCat) return false;
      if (selectedFormat !== "ALL" && t.format !== selectedFormat) return false;
      if (!q) return true;
      const cat = catMap.get(t.category);
      const hay = normalizeVi(
        `${t.title} ${t.germanTitle} ${t.summary} ${t.keywords.join(" ")} ${t.laws.join(" ")} ${cat?.title ?? ""} ${cat?.germanTitle ?? ""}`,
      );
      return hay.includes(q);
    });
  }, [templates, query, selectedCat, selectedFormat, catMap]);

  const grouped = useMemo(() => {
    const map = new Map<MauThuCategoryId, LetterTemplateMeta[]>();
    for (const t of filtered) {
      const list = map.get(t.category);
      if (list) list.push(t);
      else map.set(t.category, [t]);
    }
    return categories
      .map((cat) => ({ category: cat, items: map.get(cat.id) ?? [] }))
      .filter((g) => g.items.length > 0);
  }, [categories, filtered]);

  const countByCat = useMemo(() => {
    const m = new Map<MauThuCategoryId, number>();
    for (const t of templates) m.set(t.category, (m.get(t.category) ?? 0) + 1);
    return m;
  }, [templates]);

  return (
    <div className="flex flex-col gap-6">
      {/* Thanh tìm kiếm + lọc 5 nhóm + lọc định dạng */}
      <div className="card flex flex-col gap-3.5 p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm mẫu thư hoặc tờ khai (vd: báo ốm, Kündigung, gia hạn thẻ, thuê nhà, SCHUFA, Anmeldung…)"
            aria-label="Tìm mẫu thư tiếng Đức"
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

        <nav aria-label="Lọc theo 5 nhóm lĩnh vực" className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedCat("ALL")}
            aria-pressed={selectedCat === "ALL"}
            className="chip hit-44 text-xs"
          >
            Tất cả <span className="tabular-nums opacity-75">{templates.length}</span>
          </button>
          {categories.map((cat) => {
            const cnt = countByCat.get(cat.id) ?? 0;
            if (!cnt) return null;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCat(cat.id)}
                aria-pressed={selectedCat === cat.id}
                className="chip hit-44 text-xs"
              >
                {cat.title} <span className="tabular-nums opacity-75">{cnt}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <span className="text-xs font-semibold text-muted">Định dạng:</span>
          {(
            [
              ["ALL", "Tất cả"],
              ["din5008", "Thư DIN 5008"],
              ["email", "Email"],
              ["bewerbung", "CV & Thư xin việc"],
              ["form-guide", "Hướng dẫn tờ khai"],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setSelectedFormat(val)}
              aria-pressed={selectedFormat === val}
              className="chip text-xs"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách mẫu thư theo từng nhóm */}
      {grouped.length === 0 ? (
        <div className="card empty py-10">
          <p className="text-base font-semibold text-foreground">Không tìm thấy mẫu thư hoặc tờ khai phù hợp.</p>
          <p className="text-sm text-muted">Thử từ khoá ngắn hơn như “Kündigung”, “ốm”, “thuê nhà”, “Anmeldung” hoặc xoá bộ lọc.</p>
          <Button
            className="mt-2"
            onClick={() => {
              setQuery("");
              setSelectedCat("ALL");
              setSelectedFormat("ALL");
            }}
          >
            Xem tất cả {templates.length} mẫu
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-8">
          {grouped.map(({ category, items }) => (
            <section
              key={category.id}
              id={`nhom-${category.id}`}
              aria-labelledby={`mt-cat-${category.id}`}
              className="flex scroll-mt-20 flex-col gap-3.5"
            >
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <h2 id={`mt-cat-${category.id}`} className="section-title">
                    {category.title}
                  </h2>
                  <span lang="de" className="text-xs font-medium text-muted">
                    {category.germanTitle}
                  </span>
                  <span className="badge badge-muted font-mono tabular-nums">{items.length}</span>
                </div>
                <p className="text-sm text-muted">{category.description}</p>
              </div>

              <ul className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((t) => {
                  const fm = FORMAT_META[t.format];
                  return (
                    <li key={t.id} className="flex">
                      <Link
                        href={`/cam-nang/mau-thu/${t.id}`}
                        className="group card card-link flex w-full flex-col gap-3 p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`badge ${fm.badgeClass} font-mono text-[11px]`}>
                            <FormatIcon format={t.format} />
                            {fm.label}
                          </span>
                          {t.requiresWetSignature && (
                            <span className="badge badge-gold text-[11px]">
                              <PenTool className="size-3" aria-hidden />
                              Ký tay gốc
                            </span>
                          )}
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <h3 className="text-base leading-snug font-bold text-foreground transition-colors group-hover:text-accent-text">
                              {t.title}
                            </h3>
                            <p lang="de" className="mt-0.5 text-xs font-medium text-muted">
                              {t.germanTitle}
                            </p>
                          </div>
                          <ArrowRight
                            className="mt-1 size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none"
                            aria-hidden
                          />
                        </div>

                        <p className="line-clamp-3 text-xs leading-relaxed text-muted sm:text-[13px]">{t.summary}</p>

                        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                          <div className="flex flex-wrap gap-1.5">
                            {t.laws.slice(0, 2).map((law) => (
                              <span
                                key={law}
                                lang="de"
                                className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted"
                              >
                                {law}
                              </span>
                            ))}
                          </div>
                          <span className="text-xs font-semibold text-accent-text">
                            {t.format === "form-guide" ? "Xem cách điền" : "Điền & tải PDF"}
                          </span>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
