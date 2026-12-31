"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  Headphones,
  Languages,
  Loader2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  Tv,
  X,
  type LucideIcon,
} from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import Mascot from "@/components/Mascot";
import SentencePlayer, { MEDIA_BOX, type Track } from "@/components/SentencePlayer";
import { SoundMark } from "@/components/SoundBars";
import { Button, IconButton } from "@/components/ui/Button";
import { clientApi } from "@/lib/client-api";
import { lessonPath } from "@/lib/slug";

/** Kết quả GET /sentences/search (lib/lesson-search.ts → SentenceSearch): `from` / `until` = đoạn cần phát */
type Timed = { start: number; end: number; from: number; until: number; de: string };
type LessonSentence = Timed & { idx: number };
type LessonItem = { type: "lesson"; lessonId: number; slug: string; title: string; level: string; videoId: string; audioUrl: string | null; count: number; more: LessonSentence[] } & LessonSentence;
type CorpusItem = { type: "youtube" | "podcast"; sourceId: string; title: string; channel: string; audioUrl: string | null; count: number; more: Timed[] } & Timed;
type Item = LessonItem | CorpusItem;
type Result = { word: string; sources: number; sentences: number; items: Item[] };
type Found = { q: string; data: Result };

/** Một câu trong danh sách phát lần lượt: câu tiêu biểu của nguồn trước, rồi các câu khác cùng nguồn */
type Line = Track & { item: Item; s: Timed & { idx?: number } };

const AHEAD = 6; // dịch sẵn câu đang phát + vài câu sau (một lần gọi; server lưu bản dịch theo câu)
const plain = (de: string) => de.replace(/\*\*/g, "");

/** Bản dịch tiếng Việt của câu `at` (POST /translate — câu đã dịch rồi server trả ngay, không tính hạn mức) */
function useLineTranslation(lines: Line[], at: number | null, on: boolean): { text?: string; error?: string } {
  const [tr, setTr] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<Record<string, string>>({});
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!on || at === null) return;
    const want = [...new Set(lines.slice(at, at + AHEAD).map((l) => plain(l.s.de)))].filter((x) => !asked.current.has(x));
    if (!want.length) return;
    want.forEach((x) => asked.current.add(x));
    clientApi<{ translations: string[] }>("/translate", { method: "POST", body: { sentences: want } })
      .then((r) => setTr((prev) => ({ ...prev, ...Object.fromEntries(want.map((x, k) => [x, r.translations[k] ?? ""])) })))
      .catch((e: Error) => {
        want.forEach((x) => asked.current.delete(x)); // lần chuyển câu sau thử lại
        setFailed((prev) => ({ ...prev, ...Object.fromEntries(want.map((x) => [x, e.message])) }));
      });
  }, [lines, at, on]);
  const key = at !== null && lines[at] ? plain(lines[at].s.de) : "";
  return { text: tr[key], error: tr[key] === undefined ? failed[key] : undefined };
}

const SAMPLES = ["eigentlich", "Bescheid", "aufpassen", "Feierabend", "auf jeden Fall", "zum Beispiel"];
const GAP_MS = 600; // nghỉ giữa hai câu khi tự chuyển
const itemKey = (it: Item) => (it.type === "lesson" ? `l${it.lessonId}` : it.sourceId);

function linesOf(items: Item[]): Line[] {
  return items.flatMap((it) => {
    const media = it.type === "lesson" ? (it.audioUrl ? { audio: it.audioUrl } : { yt: it.videoId }) : it.type === "podcast" ? { audio: it.audioUrl ?? "" } : { yt: it.sourceId };
    if (!media.yt && !media.audio) return []; // tập podcast mất file audio
    const all: (Timed & { idx?: number })[] = [it, ...it.more];
    // from / until thiếu: kết quả trình duyệt còn nhớ từ bản web cũ
    return all.map((s) => ({ key: `${itemKey(it)}@${s.start}`, ...media, from: s.from ?? s.start, until: s.until ?? s.end, item: it, s }));
  });
}

/** Câu có chỗ khớp bọc **…** → tô đậm */
function Sentence({ de }: { de: string }) {
  return de.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 ? (
      <b key={i} className="font-extrabold text-accent-text">
        {part}
      </b>
    ) : (
      part
    ),
  );
}

const fmt = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;
const lessonHref = (it: LessonItem, idx: number) => `${lessonPath(it.slug)}?cau=${idx + 1}`;

function Source({ item }: { item: Item }) {
  if (item.type === "lesson") {
    return (
      <span className="flex min-w-0 items-center gap-2 text-xs text-muted">
        <LevelBadge level={item.level} />
        <span className="min-w-0 truncate">{item.title}</span>
      </span>
    );
  }
  const Icon = item.type === "podcast" ? Headphones : Tv;
  return (
    <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
      <Icon className="size-3.5 shrink-0" aria-hidden />
      <span className="shrink-0 font-semibold">{item.channel}</span>
      <span aria-hidden>·</span>
      <span className="min-w-0 truncate">{item.title}</span>
    </span>
  );
}

/** Nút tròn của thanh điều khiển */
function Ctl({ label, primary, className = "", children, ...props }: { label: string; primary?: boolean } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-default disabled:opacity-40 ${
        primary ? "size-12 bg-accent-dark text-on-accent hover:brightness-110" : "size-11 bg-card-2 text-foreground hover:bg-card-hover"
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/** Nút bật / tắt của thanh điều khiển: điện thoại chỉ biểu tượng, từ sm có chữ */
function Toggle({ on, label, title, icon: Icon, onClick }: { on: boolean; label: string; title: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={title}
      title={title}
      onClick={onClick}
      className={`chip size-11 justify-center px-0 text-xs sm:w-auto sm:px-3 ${on ? "chip-on" : ""}`}
    >
      <Icon className="size-4" aria-hidden />
      <span className="max-sm:hidden">{label}</span>
    </button>
  );
}

/** Lối sang bài học / video gốc của câu */
function LineLink({ item, s }: Pick<Line, "item" | "s">) {
  const cls = "inline-flex min-h-9 items-center gap-1 text-xs font-bold text-link hover:underline";
  if (item.type === "lesson") {
    const idx = s.idx ?? item.idx;
    return (
      <Link href={lessonHref(item, idx)} prefetch={false} className={cls}>
        <BookOpen className="size-3.5" aria-hidden /> Học bài này từ câu {idx + 1}
      </Link>
    );
  }
  if (item.type === "podcast") return null;
  return (
    <a href={`https://www.youtube.com/watch?v=${item.sourceId}&t=${Math.floor(s.start)}s`} target="_blank" rel="noreferrer" className={cls}>
      Xem cả video trên YouTube <ExternalLink className="size-3" aria-hidden />
    </a>
  );
}

type Status = "playing" | "paused" | "ended";

/** Câu đang phát (hoặc câu đầu khi chưa phát) và trạng thái phát */
type Playback = {
  line: Line;
  pos: number;
  total: number;
  started: boolean;
  status: Status;
  round: number;
  rate: number;
  auto: boolean;
  trOn: boolean;
  tr: { text?: string; error?: string };
  hasPrev: boolean;
  hasNext: boolean;
};
type Controls = {
  done: () => void;
  paused: (p: boolean) => void;
  toggle: () => void;
  again: () => void;
  step: (d: 1 | -1) => void;
  rate: () => void;
  auto: () => void;
  tr: () => void;
  close: () => void;
};

function Media({ p, set, className }: { p: Playback; set: Controls; className: string }) {
  const { line } = p;
  const track = useMemo<Track>(() => ({ key: line.key, yt: line.yt, audio: line.audio, from: line.from, until: line.until }), [line]);
  return (
    <SentencePlayer track={track} round={p.round} paused={p.status !== "playing"} rate={p.rate} title={line.item.title} className={className} onDone={set.done} onPaused={set.paused} />
  );
}

const PlayIcon = ({ playing, className }: { playing: boolean; className: string }) =>
  playing ? <Pause className={`fill-current ${className}`} aria-hidden /> : <Play className={`fill-current ${className}`} aria-hidden />;

/** Trình phát gọn cho chỗ nhúng (ô tra từ vựng, bài blog): khối dính trên danh sách */
function MiniPlayer({ p, set, ref }: { p: Playback; set: Controls; ref: React.Ref<HTMLElement> }) {
  const { line } = p;
  const playing = p.status === "playing";
  return (
    <section ref={ref} aria-label="Phát lần lượt các câu" className="sticky top-14 z-30 -mx-1 flex flex-col gap-3 bg-background px-1 pt-1 pb-3">
      <Media p={p} set={set} className="mx-auto max-w-[min(28rem,60vh)] rounded-[var(--radius)] border border-line" />
      <div className="flex items-start gap-2">
        <div aria-live="polite" className="flex min-w-0 flex-1 flex-col gap-1">
          <p lang="de" className="max-h-[78px] overflow-y-auto text-[17px] leading-[26px] font-semibold text-foreground">
            <Sentence de={line.s.de} />
          </p>
          {p.trOn && <Translation tr={p.tr} />}
        </div>
        <button type="button" onClick={set.close} aria-label="Đóng trình phát" className="hit-44 -mr-1 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:text-foreground">
          <X className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
        <Ctl label="Câu trước" onClick={() => set.step(-1)} disabled={!p.hasPrev}>
          <SkipBack className="size-4" aria-hidden />
        </Ctl>
        <Ctl label={playing ? "Tạm dừng" : "Phát"} onClick={set.toggle} primary data-toggle>
          <PlayIcon playing={playing} className="size-5" />
        </Ctl>
        <Ctl label="Câu tiếp" onClick={() => set.step(1)} disabled={!p.hasNext}>
          <SkipForward className="size-4" aria-hidden />
        </Ctl>
        <Ctl label="Nghe lại câu này" onClick={set.again}>
          <RotateCcw className="size-4" aria-hidden />
        </Ctl>
        <span className="ml-auto flex items-center gap-1 sm:gap-1.5">
          <button type="button" onClick={set.rate} aria-label={`Tốc độ phát ${p.rate}×, bấm để đổi`} title="Tốc độ phát" className="chip h-11 w-12 justify-center px-0 font-mono text-xs tabular-nums">
            {p.rate}×
          </button>
          <Toggle on={p.auto} label="Tự chuyển" title="Tự chuyển câu" icon={Repeat} onClick={set.auto} />
          <Toggle on={p.trOn} label="Dịch" title="Hiện bản dịch" icon={Languages} onClick={set.tr} />
        </span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <LineLink item={line.item} s={line.s} />
        <span className="font-mono text-xs text-muted tabular-nums">
          {p.pos + 1} / {p.total}
        </span>
      </div>
    </section>
  );
}

const Translation = ({ tr, className = "text-sm leading-5" }: { tr: Playback["tr"]; className?: string }) => (
  <p className={`min-h-5 ${className} ${tr.error ? "text-red-400" : "text-muted"}`}>{tr.error ?? tr.text ?? "…"}</p>
);

/** Công tắc trong nhóm .tabs ở đầu cột, như màn Shadowing */
function TabToggle({ on, label, title, icon: Icon, onClick }: { on: boolean; label: string; title: string; icon: LucideIcon; onClick: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} title={title} onClick={onClick} className="tab tab-toggle">
      <Icon className="size-4" aria-hidden /> {label}
    </button>
  );
}

/** Cột 1 (như màn Shadowing): video + điều khiển. Điện thoại: chỉ còn video, dính trên đầu khi đang phát */
function VideoPane({ p, set, start }: { p: Playback; set: Controls; start: React.ReactNode }) {
  const { line, started } = p;
  const playing = started && p.status === "playing";
  return (
    <section aria-label="Phát lần lượt các câu" className="card flex flex-col gap-4 self-start max-md:contents xl:self-stretch">
      <div className="pane-head max-md:hidden">
        <h2 className="label flex min-w-0 items-center gap-1.5 text-foreground">
          {line.audio ? <Headphones className="size-4 shrink-0 text-muted" aria-hidden /> : <Film className="size-4 shrink-0 text-muted" aria-hidden />}
          {line.audio ? "Audio" : "Video"}
        </h2>
        <div role="group" aria-label="Tuỳ chọn phát" className="tabs tabs-sm">
          <button type="button" onClick={set.rate} aria-label={`Tốc độ phát ${p.rate}×, bấm để đổi`} title="Tốc độ phát, bấm để đổi" className={`tab tabular-nums ${p.rate !== 1 ? "tab-on" : ""}`}>
            {p.rate}×
          </button>
          <TabToggle on={p.auto} label="Tự chuyển" title="Hết câu thì tự sang câu sau" icon={Repeat} onClick={set.auto} />
        </div>
      </div>
      <div data-media className={`max-md:sticky max-md:top-14 max-md:z-20 max-md:-mx-3 sm:max-md:-mx-4 ${started ? "" : "max-md:hidden"}`}>
        {started ? (
          <Media p={p} set={set} className="border-line md:rounded-ui md:border" />
        ) : (
          <div className={`${MEDIA_BOX} flex items-center justify-center rounded-ui border border-line bg-card-2`}>{start}</div>
        )}
      </div>
      <div className="flex gap-3 max-md:hidden">
        <Button size="lg" variant={started ? "primary" : undefined} className="flex-1" title="Phát / dừng (Space)" onClick={set.toggle} data-toggle>
          <PlayIcon playing={playing} className="size-5" /> {playing ? "Dừng" : "Phát"}
        </Button>
        <Button size="lg" className="flex-1" onClick={set.again}>
          <RotateCcw className="size-5" aria-hidden /> Nghe lại
        </Button>
      </div>
    </section>
  );
}

/** Cột 2: câu đang phát chữ lớn, bản dịch, nguồn, chuyển câu. Điện thoại ẩn: bản dịch và link nằm ngay trong danh sách */
function CurrentPane({ p, set }: { p: Playback; set: Controls }) {
  const { line } = p;
  return (
    <section aria-label="Câu đang nghe" className="card flex min-w-0 flex-col gap-4 max-md:hidden">
      <div className="pane-head">
        <h2 className="label text-foreground tabular-nums">
          Câu {p.pos + 1} / {p.total}
        </h2>
        <div className="tabs tabs-sm">
          <TabToggle on={p.trOn} label="Dịch" title="Hiện bản dịch" icon={Languages} onClick={set.tr} />
        </div>
      </div>
      <div aria-live={p.started ? "polite" : undefined} className="flex min-h-40 flex-1 flex-col gap-3">
        <p lang="de" className="font-display text-[1.375rem] leading-snug font-bold tracking-[-0.01em] text-foreground xl:text-[1.65rem]">
          <Sentence de={line.s.de} />
        </p>
        {p.trOn && p.started && <Translation tr={p.tr} className="text-base" />}
      </div>
      <div className="flex min-h-14 flex-col items-start gap-1">
        <span className="w-full min-w-0">
          <Source item={line.item} />
        </span>
        <LineLink item={line.item} s={line.s} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button size="lg" disabled={!p.hasPrev} onClick={() => set.step(-1)}>
          <ChevronLeft className="size-5" aria-hidden /> Câu trước
        </Button>
        <Button size="lg" disabled={!p.hasNext} onClick={() => set.step(1)}>
          Câu tiếp <ChevronRight className="size-5" aria-hidden />
        </Button>
      </div>
    </section>
  );
}

/** Điện thoại, đang phát: thanh điều khiển dưới đáy thay thanh điều hướng, ngón cái với tới */
function BottomBar({ p, set }: { p: Playback; set: Controls }) {
  const playing = p.status === "playing";
  return (
    <div
      role="group"
      aria-label="Điều khiển phát"
      className="fixed inset-x-0 bottom-0 z-50 flex h-[calc(4rem+env(safe-area-inset-bottom))] items-center justify-between border-t border-line bg-card px-2 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <IconButton aria-label="Đóng trình phát" className="size-11" onClick={set.close}>
        <X className="size-5" />
      </IconButton>
      <IconButton aria-label={`Tốc độ phát ${p.rate}×, bấm để đổi`} className="size-11 font-mono text-xs font-bold tabular-nums" onClick={set.rate}>
        {p.rate}×
      </IconButton>
      <IconButton aria-label="Câu trước" className="size-11" disabled={!p.hasPrev} onClick={() => set.step(-1)}>
        <SkipBack className="size-5" />
      </IconButton>
      <Ctl label={playing ? "Tạm dừng" : "Phát"} onClick={set.toggle} primary data-toggle>
        <PlayIcon playing={playing} className="size-5" />
      </Ctl>
      <IconButton aria-label="Câu tiếp" className="size-11" disabled={!p.hasNext} onClick={() => set.step(1)}>
        <SkipForward className="size-5" />
      </IconButton>
      <IconButton role="switch" aria-checked={p.auto} aria-label="Tự chuyển câu" className={`size-11 ${p.auto ? "text-accent-text" : "text-muted"}`} onClick={set.auto}>
        <Repeat className="size-5" />
      </IconButton>
      <IconButton role="switch" aria-checked={p.trOn} aria-label="Hiện bản dịch" className={`size-11 ${p.trOn ? "text-accent-text" : "text-muted"}`} onClick={set.tr}>
        <Languages className="size-5" />
      </IconButton>
    </div>
  );
}

/**
 * 1 bài học / video / tập: câu tiêu biểu + các câu khác cùng nguồn, dòng kiểu transcript của màn Shadowing.
 * Bấm câu nào → trình phát chuyển tới câu đó. `current` + `detail` chỉ truyền cho nguồn đang phát → chuyển câu không
 * vẽ lại cả danh sách. `detail` = bản dịch + link gốc dưới câu đang phát (điện thoại, vì cột câu hiện tại ẩn ở đó).
 */
const Row = memo(function Row({ item, current, detail, onPick }: { item: Item; current: string | null; detail?: React.ReactNode; onPick: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const k = itemKey(item);
  const keyOf = (t: Timed) => `${k}@${t.start}`;
  const mainOn = current === keyOf(item);
  const inner = current && !mainOn ? item.more.find((s) => keyOf(s) === current) : undefined;
  const expanded = open || !!inner; // đang phát một câu ở trong → tự mở ra cho thấy
  const rest = item.count - 1 - item.more.length;
  const under = detail && <div className="flex flex-col pr-2.5 pb-1 pl-11 md:hidden">{detail}</div>;

  return (
    <li className="trow-m flex flex-col rounded-lg border border-transparent max-md:!p-1">
      <div className={`rounded-lg ${mainOn ? "trow-on" : ""}`}>
        <div className="relative">
          <button type="button" data-line={keyOf(item)} aria-current={mainOn || undefined} onClick={() => onPick(keyOf(item))} className="trow w-full text-left">
            <span className={`trow-dot ${mainOn ? "!border-accent-dark !bg-accent-dark !text-on-accent" : ""}`}>
              <Play className="size-3 fill-current" aria-hidden />
              <span className="sr-only">Nghe câu này</span>
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1">
              <span lang="de" className={`text-[15px] leading-snug text-foreground max-md:text-lg max-md:leading-normal ${mainOn ? "font-bold" : ""}`}>
                <Sentence de={item.de} />
              </span>
              <span className={`flex min-h-[22px] min-w-0 items-center ${item.more.length ? "pr-20" : ""}`}>
                <Source item={item} />
              </span>
            </span>
          </button>
          {item.more.length > 0 && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={`${item.count - 1} câu khác cùng nguồn`}
              onClick={() => setOpen(!expanded)}
              className="absolute right-0 bottom-0 inline-flex min-h-10 cursor-pointer items-center gap-1 px-2.5 text-xs font-bold text-link tabular-nums hover:underline"
            >
              +{item.count - 1} câu
              <ChevronDown className={`size-3.5 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden />
            </button>
          )}
        </div>
        {mainOn && under}
      </div>
      {expanded && (
        <ul className="flex flex-col">
          {item.more.map((s) => {
            const sOn = s === inner;
            const label = item.type === "lesson" ? String((s as LessonSentence).idx + 1) : fmt(s.start);
            return (
              <li key={s.start} className={`rounded-lg ${sOn ? "trow-on" : ""}`}>
                <button type="button" data-line={keyOf(s)} aria-current={sOn || undefined} onClick={() => onPick(keyOf(s))} className="trow w-full text-left text-sm leading-relaxed">
                  <span className={`w-9 shrink-0 pt-0.5 text-right font-mono text-xs tabular-nums ${sOn ? "text-accent-text" : "text-muted"}`}>{label}</span>
                  <span lang="de" className="min-w-0 max-md:text-base">
                    <Sentence de={s.de} />
                  </span>
                </button>
                {sOn && under}
              </li>
            );
          })}
          {rest > 0 && <li className="px-2.5 py-1 text-xs text-muted">… và {rest} câu nữa.</li>}
        </ul>
      )}
    </li>
  );
});

/**
 * Tìm câu có từ / cụm từ `q` (bài học + kho câu). q dưới 2 ký tự = chưa tìm. `initial` = kết quả server đã tìm sẵn cho q đó.
 * `data` chỉ có khi đúng với `q` đang gõ; `shown` = kết quả gần nhất kèm từ khoá của nó, giữ lại trong lúc tải để màn hình không trống.
 */
export function useSentenceSearch(q: string, delay = 300, initial?: Found) {
  const active = q.length >= 2;
  const [res, setRes] = useState<{ q: string; data?: Result; error?: string } | null>(initial ?? null);
  if (!active && res) setRes(null); // xoá từ khoá → quên kết quả cũ
  const ready = initial?.q === q || (res?.q === q && !!res.data);
  useEffect(() => {
    if (!active || ready) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      clientApi<Result>(`/sentences/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((data) => !ctrl.signal.aborted && setRes({ q, data }))
        .catch((e: Error) => !ctrl.signal.aborted && setRes({ q, error: e.message }));
    }, delay);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [q, active, ready, delay]);
  const current = !active ? null : res?.q === q ? res : initial?.q === q ? initial : null;
  const last = current ?? (active ? res : null);
  const shown: Found | null = last?.data ? { q: last.q, data: last.data } : null;
  return { data: current?.data, error: current && "error" in current ? current.error : undefined, loading: active && !current, shown };
}

const RATES = [1, 0.75, 0.5];
const HANDS_OFF_MS = 4000; // người dùng vừa tự cuộn → không kéo danh sách về câu đang phát

/**
 * Danh sách nguồn có câu chứa từ + trình phát lần lượt từng câu (YouGlish). Đặt `key={q}` để đổi từ khoá thì làm lại từ đầu.
 * `limit` = chỉ hiện / phát chừng ấy nguồn rồi dẫn sang /tra-cau (ô tra từ vựng, bài blog), một cột; không có thì là trang
 * /tra-cau: khung ba cột như màn Shadowing, phát hết trang này sẽ tự tải tiếp trang sau ("Xem thêm" cũng tải tại chỗ).
 */
export function SentenceList({ q, data, limit }: { q: string; data: Result; limit?: number }) {
  const wide = !limit;
  const [extra, setExtra] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const items = useMemo(() => [...data.items, ...extra].slice(0, limit), [data.items, extra, limit]);
  const lines = useMemo(() => linesOf(items), [items]);
  const canMore = wide && data.sources > items.length;

  const [at, setAt] = useState<number | null>(null); // null = chưa phát
  const [status, setStatus] = useState<Status>("playing");
  const [round, setRound] = useState(0);
  const [rate, setRate] = useState(1);
  const [auto, setAuto] = useState(true);
  const [trOn, setTrOn] = useState(true);
  const next = useRef(0); // hẹn giờ chuyển câu
  const waiting = useRef<number | null>(null); // câu đã phát xong, đang chờ sang câu này (nghỉ giữa hai câu / tải trang sau)
  const gen = useRef(0); // mỗi lần chọn câu = một lượt; tải trang xong mà người dùng đã chọn câu khác thì không tự chuyển nữa
  const root = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLElement>(null); // khối dính của chỗ nhúng
  const list = useRef<HTMLDivElement>(null); // khung cuộn bên trong (trang /tra-cau)
  const line = at === null ? null : (lines[at] ?? null);
  const tr = useLineTranslation(lines, at, trOn);

  // Một lượt tải trang sau tại một thời điểm ("Xem thêm" và hết câu khi tự chuyển dùng chung lượt đang chạy)
  const pending = useRef<Promise<boolean> | null>(null);
  const more = (): Promise<boolean> => {
    if (pending.current) return pending.current;
    setBusy(true);
    pending.current = clientApi<Result>(`/sentences/search?q=${encodeURIComponent(q)}&offset=${items.length}`)
      .then((r) => {
        setExtra((x) => [...x, ...r.items]);
        return linesOf(r.items).length > 0;
      })
      .catch(() => false) // giữ danh sách đang có; bấm lại để thử
      .finally(() => {
        pending.current = null;
        setBusy(false);
      });
    return pending.current;
  };

  /** Bỏ việc chuyển câu đang hẹn */
  const cancel = useCallback(() => {
    window.clearTimeout(next.current);
    waiting.current = null;
    gen.current++;
  }, []);
  const go = useCallback(
    (i: number) => {
      cancel();
      setAt(i);
      setStatus("playing");
      setRound((n) => n + 1);
    },
    [cancel],
  );
  const pick = useCallback(
    (key: string) => {
      const i = lines.findIndex((l) => l.key === key);
      if (i >= 0) go(i);
    },
    [lines, go],
  );
  // Rời trang → dừng hẳn, quay lại không tự phát tiếp
  useEffect(
    () => () => {
      cancel();
      setStatus((s) => (s === "playing" ? "paused" : s));
    },
    [cancel],
  );

  const done = () => {
    if (at === null) return;
    if (!auto) return setStatus("ended");
    const g = gen.current;
    const after = () => {
      next.current = window.setTimeout(() => go(at + 1), GAP_MS);
    };
    if (at + 1 >= lines.length && !canMore) return setStatus("ended");
    waiting.current = at + 1;
    if (at + 1 < lines.length) return after();
    // Hết trang này → tải trang sau rồi phát tiếp
    void more().then((ok) => {
      if (g !== gen.current) return;
      if (ok) return after();
      waiting.current = null;
      setStatus("ended");
    });
  };

  const toggle = () => {
    if (at === null) return go(0);
    if (status === "ended") return go(at);
    if (status === "playing") {
      window.clearTimeout(next.current);
      gen.current++;
      return setStatus("paused");
    }
    // Dừng đúng lúc nghỉ giữa hai câu: câu cũ đã xong → phát tiếp là sang câu sau
    if (waiting.current !== null && waiting.current < lines.length) return go(waiting.current);
    setStatus("playing");
    if (waiting.current !== null) done();
  };

  // Trang /tra-cau: Space = dừng / phát tiếp, kể cả khi vừa bấm chuột vào một câu hay một nút (con trỏ bàn phím còn nằm ở đó).
  // Đi bằng Tab tới nút khác thì Space vẫn bấm nút đó như thường.
  const onSpace = useRef(toggle);
  useEffect(() => {
    onSpace.current = toggle;
  });
  useEffect(() => {
    if (!wide) return;
    let tabbed = false;
    let ours = false; // lần nhấn này mình đã xử lý → chặn cả lúc nhả phím, không để nút đang chọn bị bấm theo
    const onPointer = () => void (tabbed = false);
    const onDown = (e: KeyboardEvent) => {
      if (e.key === "Tab") tabbed = true;
      if (e.code !== "Space" || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      const el = e.target as HTMLElement;
      if (el.closest("input, select, textarea, [contenteditable], dialog, [role=dialog], [role=menu]")) return;
      if (tabbed && el.closest("button, a, summary, [role=button]") && !el.closest("[data-line][aria-current]")) return;
      e.preventDefault(); // không cuộn trang, không bấm lại nút
      ours = true;
      if (!e.repeat) onSpace.current();
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code !== "Space" || !ours) return;
      ours = false;
      e.preventDefault();
    };
    window.addEventListener("pointerdown", onPointer, true);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("pointerdown", onPointer, true);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, [wide]);

  /** Bắt đầu từ nút: nút đó biến mất nên đưa con trỏ bàn phím sang nút Dừng; đóng thì trả về nút bắt đầu */
  const focusOn = (selector: string) =>
    requestAnimationFrame(() => {
      const els = root.current?.querySelectorAll<HTMLElement>(selector) ?? [];
      [...els].find((el) => el.getClientRects().length)?.focus({ preventScroll: true });
    });
  const begin = () => {
    go(0);
    focusOn("[data-toggle]");
  };

  // Giữ câu đang phát trong tầm nhìn: khuất thì cuộn tới, trừ khi người dùng vừa tự cuộn
  const touched = useRef(-HANDS_OFF_MS);
  useEffect(() => {
    const mark = (e: Event) => void (touched.current = e.timeStamp);
    window.addEventListener("wheel", mark, { passive: true });
    window.addEventListener("touchmove", mark, { passive: true });
    return () => {
      window.removeEventListener("wheel", mark);
      window.removeEventListener("touchmove", mark);
    };
  }, []);
  const lineKey = line?.key;
  useEffect(() => {
    const el = lineKey && root.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(lineKey)}"]`);
    if (el && !within(touched.current, HANDS_OFF_MS)) reveal(el.closest<HTMLElement>(".trow-on") ?? el, list.current, player.current ?? root.current?.querySelector<HTMLElement>("[data-media]"));
  }, [lineKey]);

  const show = line ?? (wide ? lines[0] : undefined);
  const pos = line && at !== null ? at : 0;
  const p: Playback | null = show
    ? {
        line: show,
        pos,
        total: lines.length,
        started: !!line,
        status,
        round,
        rate,
        auto,
        trOn,
        tr,
        hasPrev: pos > 0,
        hasNext: pos + 1 < lines.length,
      }
    : null;
  const set: Controls = {
    done,
    paused: (v) => setStatus((s) => (s === "ended" ? s : v ? "paused" : "playing")),
    toggle,
    again: () => go(pos),
    step: (d) => go(Math.min(lines.length - 1, Math.max(0, pos + d))),
    rate: () => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length]),
    auto: () => {
      setAuto(!auto);
      if (auto && waiting.current !== null) {
        cancel();
        setStatus("ended");
      }
    },
    tr: () => setTrOn((v) => !v),
    close: () => {
      cancel();
      setAt(null);
      focusOn("[data-start]");
    },
  };

  const detail = wide && line && (
    <>
      {trOn && <Translation tr={tr} />}
      <LineLink item={line.item} s={line.s} />
    </>
  );
  const rows = items.map((it) => {
    const on = line?.item === it;
    return <Row key={itemKey(it)} item={it} current={on ? line.key : null} detail={on ? detail : undefined} onPick={pick} />;
  });

  if (!wide) {
    return (
      <div ref={root} className="flex flex-col gap-3">
        {p ? <MiniPlayer p={p} set={set} ref={player} /> : lines.length > 0 && <StartButton n={lines.length} onClick={begin} className="self-start" />}
        <ul className="flex flex-col rounded-[var(--radius)] [--stage:var(--aqua)] md:border md:border-line md:bg-card md:p-1">{rows}</ul>
        <Link href={`/tra-cau?q=${encodeURIComponent(q)}`} className="inline-flex min-h-9 items-center gap-1 self-start text-xs font-bold text-link hover:underline">
          {data.sources > items.length ? `Xem cả ${data.sources.toLocaleString("vi-VN")} bài học / video ở trang Tra câu` : "Mở ở trang Tra câu"}
          <ChevronDown className="size-3.5 -rotate-90" aria-hidden />
        </Link>
      </div>
    );
  }

  return (
    // Cùng khung với màn Shadowing: video · câu hiện tại · danh sách (cuộn bên trong). Dưới md là cột flex để video dính được suốt danh sách
    <div ref={root} className={`${GRID} [--stage:var(--aqua)]`}>
      {p && <VideoPane p={p} set={set} start={<StartButton n={lines.length} onClick={begin} />} />}
      {p && <CurrentPane p={p} set={set} />}
      <div className="min-w-0 lg:col-span-2 xl:col-span-1 xl:flex xl:min-h-[30rem] xl:flex-col xl:[contain:size]">
        <section
          aria-label="Danh sách câu"
          className="card flex max-h-[75dvh] min-h-0 min-w-0 flex-col gap-2.5 max-md:max-h-none max-md:border-0 max-md:bg-transparent max-md:p-0 max-md:shadow-none xl:max-h-full"
        >
          <div className="pane-head max-md:border-0 max-md:pb-0">
            <h2 className="label flex min-w-0 items-center gap-1.5 text-foreground normal-case tabular-nums">
              <SoundMark className="text-base" />
              {data.sentences.toLocaleString("vi-VN")} câu trong {data.sources.toLocaleString("vi-VN")} bài học / video
            </h2>
            {data.word.toLowerCase() !== q.toLowerCase() && (
              <p className="text-xs text-muted">
                Tìm cả các dạng của <b lang="de" className="text-foreground">{data.word}</b>
              </p>
            )}
          </div>
          {!line && lines.length > 0 && <StartButton n={lines.length} onClick={begin} className="md:hidden" />}
          <div ref={list} className="relative -mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-1 pb-1 max-md:overflow-visible">
            <ul className="flex flex-col">{rows}</ul>
            {canMore && (
              <Button className="my-2 min-h-11 shrink-0 self-center" disabled={busy} onClick={() => void more()}>
                {busy && <Loader2 className="size-4 animate-spin" aria-hidden />} Xem thêm (còn {(data.sources - items.length).toLocaleString("vi-VN")})
              </Button>
            )}
          </div>
        </section>
      </div>
      {p?.started && <BottomBar p={p} set={set} />}
    </div>
  );
}

const GRID = "flex flex-col gap-4 md:grid md:grid-cols-1 lg:grid-cols-2 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,0.9fr)]";

function StartButton({ n, onClick, className = "" }: { n: number; onClick: () => void; className?: string }) {
  return (
    <Button variant="primary" data-start className={`min-h-11 ${className}`} onClick={onClick}>
      <Play className="size-4 fill-current" aria-hidden /> Phát lần lượt {n.toLocaleString("vi-VN")} câu
    </Button>
  );
}

const within = (stamp: number, ms: number) => performance.now() - stamp < ms;

/** Cuộn tới câu nếu đang khuất: trong khung danh sách (máy tính), hoặc cả trang, chừa phần dính trên đầu và thanh dưới (điện thoại) */
function reveal(el: HTMLElement, list: HTMLElement | null, sticky?: HTMLElement | null) {
  const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const r = el.getBoundingClientRect();
  if (list && getComputedStyle(list).overflowY === "auto") {
    const box = list.getBoundingClientRect();
    if (r.top < box.top || r.bottom > box.bottom) list.scrollBy({ top: r.top - box.top - box.height / 4, behavior });
    return;
  }
  const top = 56 + (sticky?.offsetHeight ?? 0);
  const bottom = window.innerHeight - (window.matchMedia("(min-width: 64rem)").matches ? 0 : 64);
  if ((r.top >= top && r.bottom <= bottom) || top + r.height > bottom) return;
  window.scrollBy({ top: r.top - top - 12, behavior });
}

/** Khung chờ cùng hình dạng với kết quả */
function ResultSkeleton() {
  return (
    <div className={GRID} aria-hidden>
      <div className="skeleton h-[30rem] rounded-[var(--radius-lg)] max-md:hidden" />
      <div className="skeleton h-[30rem] rounded-[var(--radius-lg)] max-md:hidden" />
      <div className="skeleton h-[30rem] rounded-[var(--radius-lg)] lg:max-xl:col-span-2" />
    </div>
  );
}

/** Tên trang, cùng hàng với ô tìm (cỡ chữ như tên bài ở màn Shadowing) */
export const SearchTitle = () => <h1 className="font-display text-xl leading-snug font-bold tracking-[-0.02em] text-foreground">Tra câu</h1>;

/** Trang /tra-cau: gõ từ / cụm từ → mọi câu chứa nó trong bài học và kho câu. Từ khoá giữ trên địa chỉ (?q=) để chia sẻ được */
export default function SentenceSearch({ initial, totals }: { initial?: Found; totals?: React.ReactNode }) {
  const urlQ = useSearchParams().get("q") ?? "";
  const [query, setQuery] = useState(urlQ);
  const [delay, setDelay] = useState(0); // mở link / bấm từ mẫu: tìm ngay; đang gõ: chờ ngừng tay
  const input = useRef<HTMLInputElement>(null);
  const q = query.trim();
  const active = q.length >= 2;
  const { data, error, loading, shown } = useSentenceSearch(active ? q : "", delay, initial);
  const choose = (v: string, wait = 0) => {
    setQuery(v);
    setDelay(wait);
  };

  // Địa chỉ đổi không phải do mình ghi (bấm link ?q= khác, nút Quay lại; trang này còn được giữ sống sau khi rời đi) → tìm theo địa chỉ
  const known = useRef(urlQ);
  useEffect(() => {
    const now = new URLSearchParams(window.location.search).get("q") ?? "";
    if (now === known.current) return;
    known.current = now;
    setQuery(now);
    setDelay(0);
  }, [urlQ]);

  // Tìm xong mới ghi từ khoá lên địa chỉ, không ghi từng chữ
  const settled = !active ? "" : loading ? null : q;
  const written = useRef<string | null>(urlQ.trim());
  useEffect(() => {
    if (settled === null || settled === written.current) return;
    written.current = known.current = settled;
    const url = new URL(window.location.href);
    if (settled) url.searchParams.set("q", settled);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }, [settled]);

  const samples = (
    <div className="flex flex-wrap items-center gap-2">
      {SAMPLES.map((s) => (
        <button key={s} type="button" lang="de" onClick={() => choose(s)} className="chip min-h-11 px-3.5">
          {s}
        </button>
      ))}
    </div>
  );

  return (
    <section aria-label="Tra câu" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <SearchTitle />
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setDelay(0);
          input.current?.blur(); // điện thoại: cất bàn phím cho thấy kết quả
        }}
        className="relative min-w-[min(100%,18rem)] flex-1"
      >
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          ref={input}
          type="text"
          inputMode="search"
          name="q"
          enterKeyHint="search"
          autoFocus={!urlQ}
          lang="de"
          value={query}
          onChange={(e) => choose(e.target.value, 300)}
          placeholder="Gõ một từ hoặc cụm từ tiếng Đức"
          aria-label="Từ hoặc cụm từ tiếng Đức cần tìm"
          className="input min-h-11 w-full pl-10 pr-10"
        />
        {loading ? (
          <Loader2 className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" aria-hidden />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              choose("");
              input.current?.focus();
            }}
            aria-label="Xoá từ khoá"
            className="hit-44 absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </form>
      </div>

      {/* Trình đọc màn hình chỉ nghe tóm tắt, không đọc lại cả danh sách */}
      <p role="status" className="sr-only">
        {data && (data.items.length ? `Tìm thấy ${data.sentences.toLocaleString("vi-VN")} câu` : `Chưa có câu nào chứa “${q}”`)}
      </p>

      {!active && (
        <div className="flex flex-col gap-3">
          <p className="max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted sm:text-base">Xem một từ tiếng Đức được nói trong câu thật, bấm câu để nghe đúng đoạn đó.</p>
          <h2 className="text-sm font-bold text-foreground">Thử các từ này</h2>
          {samples}
          {totals && <p className="text-sm text-muted">{totals}</p>}
        </div>
      )}
      {error && <p role="alert" className="alert alert-err text-sm">{error}</p>}
      {loading && !shown && <ResultSkeleton />}
      {shown && (
        <div aria-busy={loading} className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
          {shown.data.items.length ? (
            <SentenceList key={shown.q} q={shown.q} data={shown.data} />
          ) : (
            <div className="card empty">
              <Mascot className="size-20" />
              <p className="text-base font-semibold text-foreground">Chưa có câu nào chứa “{shown.q}”.</p>
              <p>Thử dạng nguyên mẫu (vd. “aufpassen” thay vì “passt auf”), một cụm ngắn hơn, hoặc một từ dưới đây.</p>
              <div className="*:justify-center">{samples}</div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
