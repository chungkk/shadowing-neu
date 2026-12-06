"use client";

import { startTransition, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Keyboard, Lock, Play, X } from "lucide-react";
import { ChristmasMicIcon as Mic } from "./FestiveIcons";
import { SectionHeader } from "./LessonGrid";
import LevelBadge from "./LevelBadge";
import { IconButton } from "@/components/ui/Button";
import { clientApi } from "@/lib/client-api";
import { DICTATION_MAX_CONCURRENT, DICTATION_MIN_PERCENT } from "@/lib/lesson-lock";

export type ContinueItem = {
  source: string;
  href: string;
  title: string;
  videoId: string;
  level: string | null;
  mode: "shadow" | "dictation";
  completedRounds: number;
  done: number;
  total: number;
  percent: number;
  sentence: number;
  updatedAt: number;
  dictBlocking?: boolean;
  dictNeedMore?: number;
};

const SHOWN = 4;

function relativeTime(at: number, now: number): string | null {
  if (!at || now <= 0) return null;
  const mins = Math.floor(Math.max(0, now - at) / 60_000);
  if (mins < 1) return "Vừa học";
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "Hôm qua";
  return `${days} ngày trước`;
}

/** Danh sách thẻ "Tiếp tục học" có vuốt ngang trên mobile và nút ẩn từng bài */
export default function ContinueLearningCards({
  items,
  activeDictCount = 0,
  renderedAt,
}: {
  items: ContinueItem[];
  activeDictCount?: number;
  renderedAt: number;
}) {
  const [dismissed, setDismissed] = useState<string[]>([]);
  const router = useRouter();

  const visible = items.filter((it) => !dismissed.includes(it.source)).slice(0, SHOWN);
  if (!visible.length) return null;

  const dismiss = (source: string) => {
    setDismissed((prev) => (prev.includes(source) ? prev : [...prev, source]));
    clientApi(`/progress?source=${encodeURIComponent(source)}`, { method: "DELETE" })
      .then(() => startTransition(() => router.refresh()))
      .catch(() => {});
  };

  const needFinishLessons =
    activeDictCount >= DICTATION_MAX_CONCURRENT ? activeDictCount - DICTATION_MAX_CONCURRENT + 1 : 0;
  const dictSub =
    activeDictCount <= 0
      ? undefined
      : activeDictCount >= DICTATION_MAX_CONCURRENT
        ? `${activeDictCount > DICTATION_MAX_CONCURRENT ? `Đang dở ${activeDictCount} bài Chính tả (tối đa ${DICTATION_MAX_CONCURRENT})` : `Đang mở tối đa ${DICTATION_MAX_CONCURRENT}/${DICTATION_MAX_CONCURRENT} bài Chính tả cùng lúc`} — đạt ≥ ${DICTATION_MIN_PERCENT}% ở ${needFinishLessons === 1 ? `1 trong ${DICTATION_MAX_CONCURRENT} bài` : `${needFinishLessons} bài`} để mở Chính tả bài mới (Shadowing vẫn mở tự do)`
        : `Đang luyện Chính tả ${activeDictCount}/${DICTATION_MAX_CONCURRENT} bài cùng lúc · còn mở thêm được ${DICTATION_MAX_CONCURRENT - activeDictCount} bài mới`;

  return (
    <section className="flex flex-col gap-4" aria-label="Tiếp tục học" data-sec="de">
      <SectionHeader title="Tiếp tục học" sub={dictSub} />
      <div
        className={`gap-3.5 sm:grid sm:grid-cols-2 xl:grid-cols-4 ${
          visible.length > 1
            ? "max-sm:-mx-4 max-sm:flex max-sm:snap-x max-sm:snap-mandatory max-sm:scroll-px-4 max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:px-4 max-sm:pb-1 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden"
            : "flex flex-col"
        }`}
      >
        {visible.map((item, i) => {
          const isLatest = i === 0;
          const ago = relativeTime(item.updatedAt, renderedAt);
          const modeLabel = `${item.completedRounds > 0 ? "Học lại · " : ""}${
            item.mode === "dictation" ? "Chính tả" : "Shadowing"
          }`;
          return (
            <article
              key={item.source}
              className={`group card card-link relative flex flex-col overflow-hidden p-0 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent ${
                visible.length > 1 ? "max-sm:w-[78vw] max-sm:max-w-[280px] max-sm:shrink-0 max-sm:snap-start" : ""
              }`}
            >
              <Link
                href={item.href}
                className="flex flex-1 flex-col focus-visible:outline-none after:absolute after:inset-0 after:z-0"
              >
                <div className="relative aspect-video overflow-hidden bg-sidebar">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`}
                    alt=""
                    className="size-full object-cover transition duration-300 group-hover:scale-[1.03] motion-reduce:transition-none"
                  />
                  <span className="badge absolute top-2 left-2 border border-line bg-card/95 text-xs text-foreground shadow-xs backdrop-blur-xs">
                    {item.mode === "dictation" ? (
                      <Keyboard className="size-3 text-link" aria-hidden />
                    ) : (
                      <Mic className="size-3 text-accent-text" aria-hidden />
                    )}
                    {modeLabel}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40">
                    <div
                      className="progress-bar rounded-none"
                      style={{ width: `${Math.max(item.percent, 4)}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2 p-3.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span className="flex min-w-0 items-center gap-1.5">
                      {item.level && <LevelBadge level={item.level} className="px-1.5 py-0 text-[11px]" />}
                      {ago && <span className="truncate">{ago}</span>}
                    </span>
                    <span className="shrink-0 font-mono font-semibold text-accent-text tabular-nums">
                      {item.percent > 0 ? `${item.percent}%` : "Đang dở"}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 min-h-[2.6em] text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-accent-text">
                    {item.title}
                  </h3>

                  {item.dictBlocking && (
                    <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-text tabular-nums">
                      <Lock className="size-3 shrink-0" aria-hidden />
                      Suất Chính tả ({Math.min(activeDictCount, DICTATION_MAX_CONCURRENT)}/{DICTATION_MAX_CONCURRENT}) · Cần ≥ {DICTATION_MIN_PERCENT}% (còn {item.dictNeedMore} câu)
                    </p>
                  )}

                  <span
                    className={`mt-auto inline-flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs transition-colors ${
                      isLatest
                        ? "border-accent/35 bg-accent-soft text-accent-text group-hover:border-accent/55"
                        : "border-line bg-sidebar text-foreground group-hover:border-accent/40 group-hover:bg-accent-soft group-hover:text-accent-text"
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Play className="size-3 fill-current" aria-hidden /> Tiếp câu {item.sentence}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono tabular-nums ${
                        isLatest ? "text-accent-text/85" : "text-muted group-hover:text-accent-text"
                      }`}
                    >
                      {item.done}/{item.total} câu
                      <ArrowRight
                        className="size-3.5 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                        aria-hidden
                      />
                    </span>
                  </span>
                </div>
              </Link>

              {!item.dictBlocking && (
                <IconButton
                  aria-label={`Bỏ "${item.title}" khỏi Tiếp tục học`}
                  title="Bỏ khỏi Tiếp tục học"
                  onClick={() => dismiss(item.source)}
                  className="hit-44 absolute top-2 right-2 z-10 size-7 rounded-lg border border-white/15 bg-black/65 text-white/90 backdrop-blur-xs hover:bg-black/85 focus-visible:opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
                >
                  <X className="size-3.5" aria-hidden />
                </IconButton>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
