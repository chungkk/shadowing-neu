"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  FileText,
  RotateCcw,
  Scale,
  Sparkles,
} from "lucide-react";
import {
  NEWCOMER_PHASES,
  NEWCOMER_REMINDERS,
  NEWCOMER_SOURCES,
  NEWCOMER_TOTAL_TASKS,
  NEWCOMER_UI,
  type NewcomerLang,
} from "@/lib/cam-nang-newcomer";

const STORAGE_KEY = "hallovn_newcomer_checklist_v1";
const EVENT_NAME = "hallovn:newcomer-checklist";

function subscribeChecked(cb: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) cb();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT_NAME, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT_NAME, cb);
  };
}

function readCheckedRaw(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function writeChecked(ids: string[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
    window.dispatchEvent(new Event(EVENT_NAME));
  } catch {}
}

type Filter = "all" | "todo" | "done";

export default function NewcomerChecklist() {
  const [lang, setLang] = useState<NewcomerLang>("vi");
  const [filter, setFilter] = useState<Filter>("all");
  const checkedRaw = useSyncExternalStore(subscribeChecked, readCheckedRaw, () => "[]");

  const checkedSet = useMemo(() => {
    try {
      const arr = JSON.parse(checkedRaw);
      return new Set<string>(Array.isArray(arr) ? arr.filter((x): x is string => typeof x === "string") : []);
    } catch {
      return new Set<string>();
    }
  }, [checkedRaw]);

  const ui = NEWCOMER_UI[lang];
  const doneCount = checkedSet.size;
  const pct = Math.round((doneCount / NEWCOMER_TOTAL_TASKS) * 100);

  function toggleTask(id: string) {
    const next = new Set(checkedSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    writeChecked([...next]);
  }

  function resetAll() {
    writeChecked([]);
  }

  const tierLabel = (tier?: string) => {
    if (tier === "law") return ui.tierLaw;
    if (tier === "trusted") return ui.tierTrusted;
    return ui.tierOfficial;
  };

  const tierClass = (tier?: string) => {
    if (tier === "law") return "border-accent/30 bg-accent-soft text-accent-text";
    if (tier === "trusted") return "border-gold/30 bg-gold-soft text-gold-text";
    return "border-ok/30 bg-ok-soft text-ok-text";
  };

  const filteredPhases = NEWCOMER_PHASES.map((phase) => ({
    phase,
    items: phase.tasks.filter((t) => {
      const isDone = checkedSet.has(t.id);
      if (filter === "todo") return !isDone;
      if (filter === "done") return isDone;
      return true;
    }),
  })).filter((entry) => entry.items.length > 0);

  const visibleTasks = filteredPhases.reduce((sum, entry) => sum + entry.items.length, 0);

  return (
    <div className="flex flex-col gap-7">
      {/* Thanh điều khiển: Tiến độ + Ngôn ngữ VI/EN/DE + Lọc */}
      <section aria-label="Tiến độ checklist" className="card flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <p className="text-base font-bold text-foreground tabular-nums">{ui.progress(doneCount, NEWCOMER_TOTAL_TASKS)}</p>
            <p className="text-xs text-muted">{ui.savedLocally}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Language switcher */}
            <div className="inline-flex rounded-lg border border-line bg-sidebar p-0.5" role="group" aria-label="Ngôn ngữ">
              {(["vi", "en", "de"] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  aria-pressed={lang === code}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold uppercase transition-colors ${
                    lang === code ? "bg-card text-accent-text shadow-xs" : "text-muted hover:text-foreground"
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            {doneCount > 0 && (
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-card px-2.5 py-1.5 text-xs font-semibold text-muted hover:text-foreground"
              >
                <RotateCcw className="size-3.5" aria-hidden />
                {ui.reset}
              </button>
            )}
          </div>
        </div>

        {/* Progress bar */}
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-sidebar" role="progressbar" aria-valuenow={doneCount} aria-valuemin={0} aria-valuemax={NEWCOMER_TOTAL_TASKS}>
          <div
            className="h-full rounded-full bg-ok transition-all duration-300 motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
          />
        </div>

        {/* Filter pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["all", ui.filterAll, NEWCOMER_TOTAL_TASKS],
              ["todo", ui.filterTodo, NEWCOMER_TOTAL_TASKS - doneCount],
              ["done", ui.filterDone, doneCount],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              aria-pressed={filter === id}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                filter === id
                  ? "border-accent bg-accent-soft text-accent-text"
                  : "border-line bg-card text-muted hover:text-foreground"
              }`}
            >
              <span>{label}</span>
              <span className="font-mono text-[11px] tabular-nums">{count}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 4 giai đoạn — 14 đầu việc */}
      {filteredPhases.map(({ phase, items }) => {
        const phaseDone = phase.tasks.filter((t) => checkedSet.has(t.id)).length;

        return (
          <section key={phase.id} aria-labelledby={`phase-${phase.id}`} className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 id={`phase-${phase.id}`} className="section-title text-lg">
                {phase.title[lang]}
              </h2>
              <span className="badge badge-muted font-mono text-xs tabular-nums">
                {phaseDone}/{phase.tasks.length}
              </span>
            </div>

            <ol className="flex flex-col gap-3">
              {items.map((task) => {
                const isDone = checkedSet.has(task.id);
                const idx = phase.tasks.findIndex((x) => x.id === task.id) + 1;
                return (
                  <li
                    key={task.id}
                    className={`card flex flex-col gap-3 p-4 transition-colors sm:p-5 ${
                      isDone ? "border-ok/35 bg-ok-soft/30" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={isDone}
                        aria-label={task.title[lang]}
                        onClick={() => toggleTask(task.id)}
                        className={`mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                          isDone
                            ? "border-ok bg-ok text-white"
                            : "border-line-strong bg-card text-transparent hover:border-accent"
                        }`}
                      >
                        <Check className="size-4" strokeWidth={2.75} aria-hidden />
                      </button>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-2">
                          <span className="font-mono text-xs font-bold text-muted">{idx}.</span>
                          <h3
                            className={`text-base font-bold leading-snug ${
                              isDone ? "text-muted line-through" : "text-foreground"
                            }`}
                          >
                            {task.title[lang]}
                          </h3>
                        </div>

                        {task.laws.length > 0 && (
                          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                            <span className="font-semibold">{ui.legalBasis}</span>
                            {task.laws.map((law) => (
                              <span
                                key={law}
                                lang="de"
                                className="rounded bg-sidebar px-1.5 py-0.5 font-mono text-[11px] font-medium text-foreground/85"
                              >
                                {law}
                              </span>
                            ))}
                          </p>
                        )}

                        <p className="mt-2 text-sm leading-relaxed text-foreground/85">{task.detail[lang]}</p>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <Link
                            href={`/cam-nang/${task.articleId}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-sidebar px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent-text"
                          >
                            <BookOpen className="size-3.5 shrink-0" aria-hidden />
                            <span>
                              {ui.readGuide}: {task.guideLabel[lang]}
                            </span>
                          </Link>

                          {task.templateId && task.templateLabel && (
                            <Link
                              href={`/cam-nang/mau-thu/${task.templateId}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:border-accent hover:text-accent-text"
                            >
                              <FileText className="size-3.5 shrink-0" aria-hidden />
                              <span>{task.templateLabel[lang]}</span>
                            </Link>
                          )}

                          <Link
                            href={`/cam-nang/tro-ly?tab=hoi-dap&q=${encodeURIComponent(task.aiQuestion[lang])}`}
                            rel="nofollow"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-accent/25 bg-accent-soft/60 px-3 py-1.5 text-xs font-semibold text-accent-text hover:bg-accent-soft"
                          >
                            <Sparkles className="size-3.5 shrink-0" aria-hidden />
                            <span>{ui.askAi}</span>
                          </Link>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}

      {visibleTasks === 0 && <p className="card p-5 text-sm text-muted">{ui.emptyFilter}</p>}

      {/* Cần nhớ — 5 nguyên tắc sống còn */}
      <section aria-labelledby="newcomer-reminders" className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 id="newcomer-reminders" className="section-title flex items-center gap-2 text-lg">
          <AlertTriangle className="size-5 text-gold-text" aria-hidden />
          {ui.remindersHeading}
        </h2>

        <ul className="grid gap-3 md:grid-cols-2">
          {NEWCOMER_REMINDERS.map((r) => (
            <li key={r.id} className="surface flex flex-col justify-between gap-2.5 p-4">
              <div className="flex flex-col gap-1.5">
                <p className="text-sm leading-relaxed text-foreground/90">{r.text[lang]}</p>
                {r.laws.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {r.laws.map((law) => (
                      <span
                        key={law}
                        lang="de"
                        className="rounded bg-card px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted"
                      >
                        {law}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link href={r.href} className="inline-flex items-center gap-1 text-xs font-bold text-link hover:underline">
                  {r.actionLabel[lang]} <ArrowRight className="size-3.5" aria-hidden />
                </Link>
                {r.secondaryHref && r.secondaryLabel && (
                  <a
                    href={r.secondaryHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-link hover:underline"
                  >
                    {r.secondaryLabel[lang]} <ExternalLink className="size-3" aria-hidden />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-xs leading-relaxed text-muted">{ui.disclaimer}</p>
          <Link
            href="/cam-nang/tro-ly?tab=hoi-dap"
            rel="nofollow"
            className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-bold text-white hover:opacity-95"
          >
            <Sparkles className="size-3.5" aria-hidden />
            {ui.askAiCta}
          </Link>
        </div>
      </section>

      {/* 30 nguồn luật & cơ quan chính thức */}
      <details className="card group p-5">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-foreground [&::-webkit-details-marker]:hidden">
          <span className="flex items-center gap-2">
            <Scale className="size-4 text-accent-text" aria-hidden />
            {ui.sourcesHeading} ({NEWCOMER_SOURCES.length})
          </span>
          <span className="text-xs font-semibold text-link group-open:hidden">Xem tất cả</span>
          <span className="hidden text-xs font-semibold text-link group-open:inline">Thu gọn</span>
        </summary>

        <ul className="mt-4 grid gap-2 border-t border-line pt-4 sm:grid-cols-2">
          {NEWCOMER_SOURCES.map((src) => (
            <li key={src.url} className="flex items-start gap-2 text-xs">
              <span className={`mt-0.5 shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${tierClass(src.tier)}`}>
                {tierLabel(src.tier)}
              </span>
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 leading-snug text-foreground/90 hover:text-link hover:underline"
              >
                <span>{src.title}</span>
                <ExternalLink className="size-3 shrink-0 text-muted" aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
