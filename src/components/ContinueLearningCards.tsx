"use client";

import { startTransition, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Keyboard, Lock, Play, X } from "lucide-react";
import { SectionHeader } from "./LessonGrid";
import LevelBadge from "./LevelBadge";
import { IconButton, buttonVariants } from "@/components/ui/Button";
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
  completedRounds: number;
  done: number;
  total: number;
  percent: number;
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

/** "Tiếp tục học": bài Chính tả chép gần nhất là thẻ lớn (tiến độ rõ + nút Học tiếp), các bài dở khác là danh sách gọn; có nút bỏ từng bài */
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

  const [hero, ...rest] = visible;
  const heroAgo = relativeTime(hero.updatedAt, renderedAt);
  const heroLeft = Math.max(0, hero.total - hero.done);

  /** Nút bỏ (×) — bài đang giữ suất Chính tả thì không bỏ được */
  const dismissButton = (item: ContinueItem, className: string) =>
    !item.dictBlocking && (
      <IconButton
        aria-label={`Bỏ "${item.title}" khỏi Tiếp tục học`}
        title="Bỏ khỏi Tiếp tục học"
        onClick={() => dismiss(item.source)}
        className={`hit-44 absolute z-10 size-6 rounded-md text-muted hover:bg-card-2 hover:text-foreground focus-visible:opacity-100 sm:opacity-0 sm:group-focus-within:opacity-100 sm:group-hover:opacity-100 ${className}`}
      >
        <X className="size-3.5" aria-hidden />
      </IconButton>
    );

  /** Dòng "giữ suất": bài đang chiếm 1 trong 3 suất Chính tả, còn bao nhiêu câu tới 90% */
  const slotNote = (item: ContinueItem) =>
    item.dictBlocking && (
      <p
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-accent-text tabular-nums"
        title={`Bài đang chiếm 1 suất Chính tả (tối đa ${DICTATION_MAX_CONCURRENT}) — đạt ${DICTATION_MIN_PERCENT}% để nhả suất`}
      >
        <Lock className="size-3 shrink-0" aria-hidden />
        Giữ suất · còn {item.dictNeedMore} câu tới {DICTATION_MIN_PERCENT}%
      </p>
    );

  return (
    <section className="flex flex-col gap-4" aria-label="Tiếp tục học" data-sec="de">
      <SectionHeader title="Tiếp tục học" sub={dictSub} />
      {/* Bài chép gần nhất = thẻ lớn có nút "Học tiếp" (việc cần làm ngay) · các bài dở khác = danh sách gọn bên cạnh */}
      <div className={`grid gap-3 ${rest.length ? "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : ""}`}>
        <article
          className="group card card-link relative min-w-0 overflow-hidden border-accent/50 p-0 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-accent"
        >
          <Link
            href={hero.href}
            className="flex min-w-0 flex-col gap-3.5 p-3 focus-visible:outline-none after:absolute after:inset-0 after:z-0 sm:flex-row sm:items-stretch sm:gap-4"
          >
            <div className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-sidebar sm:w-56 sm:self-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lessonThumb(hero)}
                alt=""
                className="size-full object-cover transition duration-300 group-hover:scale-[1.04] motion-reduce:transition-none"
              />
              <span className="absolute inset-0 flex items-center justify-center bg-black/15 transition-colors group-hover:bg-black/30" aria-hidden>
                <span className="flex size-11 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/25 backdrop-blur-xs transition-transform group-hover:scale-110 motion-reduce:transition-none">
                  <Play className="size-4.5 translate-x-px fill-current" />
                </span>
              </span>
              {hero.level && <LevelBadge level={hero.level} className="absolute top-2 left-2 bg-card/95 text-[11px] shadow-xs backdrop-blur-xs" />}
            </div>

            <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:py-0.5 sm:pr-6">
              <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-accent-text uppercase">
                <Keyboard className="size-3.5" aria-hidden />
                {hero.completedRounds > 0 ? "Chép lại lượt mới" : "Chính tả đang dở"}
                {heroAgo && <span className="font-medium tracking-normal text-muted normal-case">· {heroAgo}</span>}
              </p>
              <h3 className="line-clamp-2 font-display text-base leading-snug font-bold text-foreground transition-colors group-hover:text-accent-text sm:text-lg">
                {hero.title}
              </h3>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2.5">
                  <div className="progress h-2 flex-1" role="progressbar" aria-valuenow={hero.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tiến độ Chính tả">
                    <div className="progress-bar" style={{ width: `${Math.max(hero.percent, 2)}%` }} />
                  </div>
                  <span className="shrink-0 font-mono text-sm font-bold text-accent-text tabular-nums">{hero.percent}%</span>
                </div>
                <p className="text-xs text-muted tabular-nums">
                  Đã chép <b className="font-semibold text-foreground">{hero.done}/{hero.total}</b> câu
                  {heroLeft > 0 && <> · còn {heroLeft} câu</>}
                </p>
                {slotNote(hero)}
              </div>

              <span className={`${buttonVariants({ variant: "primary", size: "sm" })} mt-auto self-start`} aria-hidden>
                Học tiếp <ArrowRight className="size-4" />
              </span>
            </div>
          </Link>
          {dismissButton(hero, "top-2 right-2")}
        </article>

        {rest.length > 0 && (
          <ul className="card flex min-w-0 flex-col gap-0.5 p-1.5" aria-label="Bài Chính tả khác đang dở">
            {rest.map((item) => {
              const ago = relativeTime(item.updatedAt, renderedAt);
              return (
                <li
                  key={item.source}
                  className="group relative flex min-w-0 rounded-lg transition-colors hover:bg-card-2 has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-accent"
                >
                  <Link
                    href={item.href}
                    className="flex min-w-0 flex-1 items-center gap-3 p-2 pr-9 focus-visible:outline-none after:absolute after:inset-0 after:z-0"
                  >
                    <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded-md bg-sidebar">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={lessonThumb(item)} alt="" loading="lazy" className="size-full object-cover" />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <h3 className="line-clamp-1 text-sm leading-snug font-semibold text-foreground transition-colors group-hover:text-accent-text" title={item.title}>
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs tabular-nums">
                        <div className="progress h-1.5 w-full max-w-36 flex-1" aria-hidden>
                          <div className="progress-bar" style={{ width: `${Math.max(item.percent, 3)}%` }} />
                        </div>
                        <span className="shrink-0 font-semibold text-accent-text">{item.percent}%</span>
                      </div>
                      <p className="flex min-w-0 items-center gap-1.5 text-[11px] text-muted tabular-nums">
                        {item.level && <LevelBadge level={item.level} className="px-1 py-0 text-[10px]" />}
                        <span className="font-mono">{item.done}/{item.total} câu</span>
                        {ago && <span className="truncate">· {ago}</span>}
                      </p>
                      {slotNote(item)}
                    </div>
                  </Link>
                  <ArrowRight
                    className={`pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted transition group-hover:text-accent-text motion-reduce:transition-none ${
                      // Có nút bỏ (×) cùng chỗ: điện thoại luôn hiện × nên ẩn mũi tên; màn rộng rê chuột thì × thay chỗ mũi tên
                      item.dictBlocking ? "group-hover:translate-x-0.5" : "max-sm:hidden sm:group-focus-within:opacity-0 sm:group-hover:opacity-0"
                    }`}
                    aria-hidden
                  />
                  {dismissButton(item, "top-1/2 right-2 -translate-y-1/2")}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
