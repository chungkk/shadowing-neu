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
import { lessonThumb } from "@/lib/media";
import { DICTATION_MAX_CONCURRENT, DICTATION_MIN_PERCENT } from "@/lib/lesson-lock";

export type ContinueItem = {
  source: string;
  href: string;
  title: string;
  videoId: string;
  coverUrl?: string | null; // ảnh bìa bài podcast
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

/** Danh sách "Tiếp tục học": thẻ ngang nhỏ (ảnh trái · chữ phải), điện thoại 1 cột / màn rộng 2 cột, có nút bỏ từng bài */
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
      {/* Thẻ ngang nhỏ (ảnh trái · chữ phải) — khác hẳn thẻ ảnh lớn của Thư viện bên dưới */}
      <div className="grid gap-2.5 md:grid-cols-2">
        {visible.map((item, i) => {
          const isLatest = i === 0;
          const ago = relativeTime(item.updatedAt, renderedAt);
          const modeLabel = `${item.completedRounds > 0 ? "Học lại · " : ""}${
            item.mode === "dictation" ? "Chính tả" : "Shadowing"
          }`;
          return (
            <article
              key={item.source}
              className={`group card card-link relative flex min-w-0 overflow-hidden p-0 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent ${
                isLatest ? "border-accent/60 bg-accent-soft/20 ring-1 ring-accent/20" : ""
              }`}
            >
              <Link
                href={item.href}
                className="flex min-w-0 flex-1 items-stretch gap-3 p-2.5 pr-10 focus-visible:outline-none after:absolute after:inset-0 after:z-0"
              >
                <div className="relative aspect-video w-28 shrink-0 self-center overflow-hidden rounded-lg bg-sidebar sm:w-32">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={lessonThumb(item)}
                    alt=""
                    className="size-full object-cover transition duration-300 group-hover:scale-[1.04] motion-reduce:transition-none"
                  />
                  <span className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden>
                    <span className="flex size-8 items-center justify-center rounded-full bg-black/60 text-white">
                      <Play className="size-3.5 translate-x-px fill-current" />
                    </span>
                  </span>
                  <div className="absolute inset-x-0 bottom-0 h-1 bg-black/45">
                    <div className="progress-bar rounded-none" style={{ width: `${Math.max(item.percent, 4)}%` }} />
                  </div>
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
                  <h3 className="line-clamp-2 text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-accent-text">
                    {item.title}
                  </h3>
                  <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted">
                    {isLatest && (
                      <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11px] leading-none font-bold text-accent-text">
                        Tiếp theo
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-semibold text-foreground/85">
                      {item.mode === "dictation" ? (
                        <Keyboard className="size-3 text-link" aria-hidden />
                      ) : (
                        <Mic className="size-3 text-accent-text" aria-hidden />
                      )}
                      {modeLabel}
                    </span>
                    {item.level && <LevelBadge level={item.level} className="px-1 py-0 text-[10px]" />}
                    <span className="font-mono tabular-nums">
                      {item.done}/{item.total} câu
                    </span>
                    {ago && <span className="truncate">· {ago}</span>}
                  </p>
                  {item.dictBlocking && (
                    <p
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-text tabular-nums"
                      title={`Bài đang chiếm 1 suất Chính tả (tối đa ${DICTATION_MAX_CONCURRENT}) — đạt ${DICTATION_MIN_PERCENT}% để nhả suất`}
                    >
                      <Lock className="size-3 shrink-0" aria-hidden />
                      Còn {item.dictNeedMore} câu tới {DICTATION_MIN_PERCENT}%
                    </p>
                  )}
                </div>
              </Link>

              {/* Phải: mũi tên "học tiếp"; nút bỏ (×) thay chỗ khi rê chuột — bài đang giữ suất Chính tả thì không bỏ được */}
              <ArrowRight
                className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted transition group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none"
                aria-hidden
              />
              {!item.dictBlocking && (
                <IconButton
                  aria-label={`Bỏ "${item.title}" khỏi Tiếp tục học`}
                  title="Bỏ khỏi Tiếp tục học"
                  onClick={() => dismiss(item.source)}
                  className="hit-44 absolute top-1.5 right-1.5 z-10 size-6 rounded-md text-muted hover:bg-card-2 hover:text-foreground focus-visible:opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100"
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
