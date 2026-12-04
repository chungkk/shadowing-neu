"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, ClipboardList, FileSearch, FileText, Mail, PenLine, PenTool, Search, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { LetterTemplateMeta, MauThuCategory, MauThuCategoryId, MauThuFormat } from "@/lib/mau-thu";
import { MAU_THU_UI, setMauThuLang, useMauThuLang, type MauThuUiLang } from "@/lib/mau-thu/ui-lang";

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

const LANGS: { id: MauThuUiLang; label: string }[] = [
  { id: "vi", label: "VI" },
  { id: "en", label: "EN" },
  { id: "de", label: "DE" },
];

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
  const lang = useMauThuLang();
  const ui = MAU_THU_UI[lang];
  const [query, setQuery] = useState("");
  const [selectedCat, setSelectedCat] = useState<MauThuCategoryId | "ALL">("ALL");
  const [selectedFormat, setSelectedFormat] = useState<MauThuFormat | "ALL">("ALL");

  const catMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const catLabel = (cat: MauThuCategory) =>
    lang === "en" ? cat.englishTitle : lang === "de" ? cat.germanTitle : cat.title;

  const tplTitle = (t: LetterTemplateMeta) =>
    lang === "en" ? (t.englishTitle ?? t.title) : lang === "de" ? t.germanTitle : t.title;

  const filtered = useMemo(() => {
    const q = normalizeVi(query.trim());
    return templates.filter((t) => {
      if (selectedCat !== "ALL" && t.category !== selectedCat) return false;
      if (selectedFormat !== "ALL" && t.format !== selectedFormat) return false;
      if (!q) return true;
      const cat = catMap.get(t.category);
      const hay = normalizeVi(
        `${t.title} ${t.englishTitle ?? ""} ${t.germanTitle} ${t.summary} ${t.keywords.join(" ")} ${t.laws.join(" ")} ${cat?.title ?? ""} ${cat?.englishTitle ?? ""} ${cat?.germanTitle ?? ""}`,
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
      {/* Thanh chuyển nhanh 3 công cụ Thư từ (Quét thư · Mẫu thư · Viết với AI) + nút ngôn ngữ VI/EN/DE */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/cam-nang/tro-ly?tab=quet-thu" className="chip hit-44 text-xs">
            <FileSearch className="size-3.5 text-accent-text" aria-hidden />
            {ui.quickScan}
          </Link>
          <span className="chip hit-44 text-xs" aria-current="page" data-active="true">
            <FileText className="size-3.5 text-accent-text" aria-hidden />
            {ui.quickTemplates} ({templates.length})
          </span>
          <Link href="/cam-nang/tro-ly?tab=viet-thu" className="chip hit-44 text-xs">
            <PenLine className="size-3.5 text-accent-text" aria-hidden />
            {ui.quickWrite}
          </Link>
        </div>

        <div role="group" aria-label={ui.langLabel} className="inline-flex items-center gap-1 rounded-lg border border-line bg-sidebar p-1">
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={lang === l.id}
              onClick={() => setMauThuLang(l.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                lang === l.id ? "bg-card text-foreground shadow-xs" : "text-muted hover:text-foreground"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Thanh tìm kiếm + lọc 5 nhóm + lọc định dạng */}
      <div className="card flex flex-col gap-3.5 p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={ui.searchPlaceholder}
            aria-label={ui.searchPlaceholder}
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
            {ui.all} <span className="tabular-nums opacity-75">{templates.length}</span>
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
                {catLabel(cat)} <span className="tabular-nums opacity-75">{cnt}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <span className="text-xs font-semibold text-muted">{ui.formatLabel}</span>
          {(
            [
              ["ALL", ui.formatAll],
              ["din5008", ui.formatDin],
              ["email", ui.formatEmail],
              ["bewerbung", ui.formatCv],
              ["form-guide", ui.formatForm],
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
          <p className="text-base font-semibold text-foreground">{ui.emptyTitle}</p>
          <p className="text-sm text-muted">{ui.emptyHint}</p>
          <Button
            className="mt-2"
            onClick={() => {
              setQuery("");
              setSelectedCat("ALL");
              setSelectedFormat("ALL");
            }}
          >
            {ui.resetFilters} ({templates.length})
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
                    {catLabel(category)}
                  </h2>
                  {lang !== "de" && (
                    <span lang="de" className="text-xs font-medium text-muted">
                      {category.germanTitle}
                    </span>
                  )}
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
                              {ui.wetSigBadge}
                            </span>
                          )}
                        </div>

                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <h3 className="text-base leading-snug font-bold text-foreground transition-colors group-hover:text-accent-text">
                              {tplTitle(t)}
                            </h3>
                            <p lang="de" className="mt-0.5 text-xs font-medium text-muted">
                              {lang === "de" ? t.title : t.germanTitle}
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
                            {t.format === "form-guide" ? ui.openFormGuide : ui.openTemplate}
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
