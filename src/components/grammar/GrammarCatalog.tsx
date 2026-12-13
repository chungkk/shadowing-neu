"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Check, Search } from "lucide-react";
import { LoginLink } from "@/components/auth/LoginDialog";
import { GRAMMAR_ROADMAP, nextInRoadmap } from "@/content/grammar/roadmap";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import type { GrammarCategory, GrammarLessonSummary } from "@/lib/grammar";
import { useGrammarDone } from "@/lib/grammar-progress";

function normalizeVi(str: string): string {
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/ß/g, "ss");
}

/** roadmap = theo trình độ, đúng thứ tự nên học · chapters = theo 9 chương */
type View = "chapters" | "roadmap";

/** Một nhóm bài ở cột trái; `hash` là neo trên địa chỉ (#a1, #chuong-verben) nên bấm Quay lại vẫn đúng nhóm */
type Group = { hash: string; mark: string; title: string; note: string; items: GrammarLessonSummary[] };

const PICK_EVENT = "grammar-pick";
const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  window.addEventListener(PICK_EVENT, cb);
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener(PICK_EVENT, cb);
  };
};
const setHash = (hash: string) => {
  window.history.replaceState(null, "", hash ? `#${hash}` : window.location.pathname);
  window.dispatchEvent(new Event(PICK_EVENT));
};

export default function GrammarCatalog({
  categories,
  lessons,
}: {
  categories: GrammarCategory[];
  lessons: GrammarLessonSummary[];
}) {
  const { signedIn, doneSlugs, best } = useGrammarDone();
  const [savedView, saveView] = useLocalStorage<View>("grammar-view", "roadmap");
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash.slice(1), () => "");
  const [query, setQuery] = useState("");

  const doneSet = useMemo(() => new Set(doneSlugs), [doneSlugs]);
  const catTitle = useMemo(() => new Map(categories.map((c) => [c.id, c.title])), [categories]);

  const groups = useMemo<Record<View, Group[]>>(() => {
    const bySlug = new Map(lessons.map((l) => [l.slug, l]));
    return {
      roadmap: GRAMMAR_ROADMAP.map((s) => ({
        hash: s.level.toLowerCase(),
        mark: s.level,
        title: s.title,
        note: s.goal,
        items: s.slugs.flatMap((slug) => bySlug.get(slug) ?? []),
      })),
      chapters: categories.map((c) => ({
        hash: `chuong-${c.id}`,
        mark: String(c.order),
        title: c.title,
        note: c.description,
        items: lessons.filter((l) => l.categoryId === c.id),
      })),
    };
  }, [categories, lessons]);

  // Địa chỉ có neo hợp lệ thì theo neo; không thì cách xem đã lưu + nhóm chứa bài nên học tiếp
  const nextSlug = nextInRoadmap(doneSet);
  const next = lessons.find((l) => l.slug === nextSlug);
  const hashView = (["roadmap", "chapters"] as const).find((v) => groups[v].some((g) => g.hash === hash));
  const view: View = hashView ?? (savedView === "chapters" ? "chapters" : "roadmap");
  const shown = groups[view];
  const active =
    shown.find((g) => g.hash === hash) ?? shown.find((g) => g.items.some((l) => l.slug === nextSlug)) ?? shown[0];

  const q = normalizeVi(query.trim());
  const found = q
    ? lessons.filter((l) =>
        normalizeVi(`${l.code} ${l.title} ${l.germanTitle} ${l.summary} ${l.level} ${catTitle.get(l.categoryId)}`).includes(q),
      )
    : null;

  const pickView = (v: View) => {
    saveView(v);
    setHash("");
    setQuery("");
  };

  const row = (lesson: GrammarLessonSummary, n: number | null) => {
    const done = doneSet.has(lesson.slug);
    const run = best[lesson.slug];
    const isNext = lesson.slug === nextSlug;
    return (
      <li key={lesson.slug}>
        <Link
          href={`/ngu-phap/${lesson.slug}`}
          className="group flex items-center gap-4 rounded-2xl px-3 py-3.5 transition-colors hover:bg-card-2 sm:gap-5 sm:px-4"
        >
          <span
            className={`inline-flex size-10 shrink-0 items-center justify-center rounded-full font-display text-sm font-bold tabular-nums ${
              done ? "bg-accent-dark text-white" : isNext ? "bg-accent-soft text-accent-text ring-2 ring-accent" : "bg-card-2 text-muted"
            }`}
          >
            {done ? <Check className="size-4.5" strokeWidth={3} aria-label="Đã học xong" /> : (n ?? lesson.level)}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-base leading-snug font-bold tracking-[-0.01em] text-foreground">{lesson.title}</span>
            <span className="text-[13px] text-muted">
              {view === "roadmap" && !found ? catTitle.get(lesson.categoryId) : `Trình độ ${lesson.level}`}
              {run && ` · đúng ${run.correct}/${run.total}`}
            </span>
          </span>
          <ArrowRight
            className="size-4.5 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none"
            aria-hidden
          />
        </Link>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div role="group" aria-label="Cách xem danh sách bài" className="tabs self-start">
          {(
            [
              ["roadmap", "Theo trình độ"],
              ["chapters", "Theo chương"],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => pickView(id)} className={`tab min-h-10 px-4 ${view === id ? "tab-on" : ""}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm bài, vd: Dativ"
            aria-label="Tìm bài ngữ pháp"
            className="h-12 w-full rounded-xl border border-line bg-card pr-3 pl-10 text-base text-foreground placeholder:text-muted focus:border-accent focus:outline-none sm:text-sm"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start lg:gap-6">
        {/* Chọn trình độ / chương */}
        <div className={`flex min-w-0 flex-col gap-4 lg:sticky lg:top-20 ${found ? "max-lg:hidden" : ""}`}>
          <div
            role="group"
            aria-label={view === "roadmap" ? "Chọn trình độ" : "Chọn chương"}
            className={`max-lg:gap-2 lg:flex lg:flex-col lg:gap-1 ${view === "roadmap" ? "max-lg:grid max-lg:grid-cols-4" : "max-lg:grid max-lg:grid-cols-9 max-sm:grid-cols-5"}`}
          >
            {shown.map((g) => {
              const on = !found && g.hash === active.hash;
              const done = g.items.filter((l) => doneSet.has(l.slug)).length;
              return (
                <button
                  key={g.hash}
                  type="button"
                  aria-pressed={on}
                  aria-label={`${view === "roadmap" ? "Trình độ" : "Chương"} ${g.mark}: ${g.title}, xong ${done}/${g.items.length} bài`}
                  onClick={() => {
                    setQuery("");
                    setHash(g.hash);
                  }}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl text-left transition-colors max-lg:justify-center max-lg:border lg:px-2.5 lg:py-2.5 ${
                    on
                      ? "bg-accent-soft max-lg:border-accent"
                      : "hover:bg-card-2 max-lg:border-line max-lg:bg-card"
                  }`}
                >
                  <span
                    className={`inline-flex shrink-0 items-center justify-center font-display font-extrabold lg:size-11 lg:rounded-xl ${
                      on ? "text-accent-text lg:bg-accent-dark lg:text-white" : "text-muted lg:bg-card-2"
                    }`}
                  >
                    {g.mark}
                  </span>
                  <span className="flex min-w-0 flex-col max-lg:hidden">
                    <span className="text-sm leading-snug font-bold text-foreground">{g.title}</span>
                    <span className="text-xs text-muted tabular-nums">
                      {done}/{g.items.length} bài
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {signedIn === false && (
            <p className="px-2.5 text-[13px] leading-relaxed text-muted max-lg:hidden">
              <LoginLink href="/login?next=/ngu-phap" className="font-semibold text-accent-text underline-offset-4 hover:underline">
                Đăng nhập
              </LoginLink>{" "}
              để giữ tiến độ trên mọi máy.
            </p>
          )}
        </div>

        {/* Danh sách bài. Nhóm không chọn chỉ ẩn đi (không gỡ) để máy tìm kiếm vẫn thấy link của cả 58 bài */}
        <div className="flex min-w-0 flex-col gap-4">
          {next && !found && (
            <Link
              href={`/ngu-phap/${next.slug}`}
              className="on-band group flex items-center gap-4 rounded-[var(--radius-lg)] bg-[var(--band)] px-5 py-4 transition-colors hover:bg-[var(--band-deep)] sm:px-7 sm:py-5"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm font-semibold text-accent-text">{doneSet.size ? "Học tiếp" : "Bắt đầu từ đây"}</span>
                <span className="font-display text-lg leading-snug font-bold tracking-[-0.02em] text-foreground sm:text-xl">{next.title}</span>
              </span>
              <ArrowRight className="size-5 shrink-0 text-foreground transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden />
            </Link>
          )}

          <div className="card p-3 sm:p-4">
            {found && (
              <section aria-label="Kết quả tìm kiếm">
                <p role="status" className="px-3 pt-2 pb-2 text-sm text-muted sm:px-4">
                  {found.length ? `${found.length} bài khớp với “${query.trim()}”` : `Không có bài nào khớp với “${query.trim()}”. Thử từ ngắn hơn, như “Perfekt” hay “giới từ”.`}
                </p>
                <ul>{found.map((l) => row(l, null))}</ul>
              </section>
            )}
            {shown.map((g) => (
              <section key={g.hash} aria-labelledby={`nhom-${g.hash}`} hidden={!!found || g.hash !== active.hash}>
                <div className="flex flex-col gap-1 px-3 pt-3 pb-4 sm:px-4">
                  <h2 id={`nhom-${g.hash}`} className="section-title">
                    {view === "roadmap" && `${g.mark} · `}
                    {g.title}
                  </h2>
                  <p className="max-w-[60ch] text-sm leading-relaxed text-muted">{g.note}</p>
                </div>
                <ol>{g.items.map((l, i) => row(l, i + 1))}</ol>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
