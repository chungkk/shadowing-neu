"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronDown, ChevronRight, ExternalLink, Headphones, Loader2, Play, RotateCcw, Search, Tv, X } from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import { Button } from "@/components/ui/Button";
import { clientApi } from "@/lib/client-api";
import { lessonPath } from "@/lib/slug";

/** Kết quả GET /sentences/search (lib/lesson-search.ts → SentenceSearch) */
type Timed = { start: number; end: number; de: string };
type LessonItem = { type: "lesson"; lessonId: number; slug: string; title: string; level: string; idx: number; de: string; count: number; more: { idx: number; de: string }[] };
type CorpusItem = { type: "youtube" | "podcast"; sourceId: string; title: string; channel: string; audioUrl: string | null; count: number; more: Timed[] } & Timed;
type Item = LessonItem | CorpusItem;
type Result = { word: string; sources: number; sentences: number; items: Item[] };

const SAMPLES = ["eigentlich", "Bescheid", "aufpassen", "Feierabend", "auf jeden Fall", "zum Beispiel"];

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

/** Phát đúng đoạn của câu: video YouTube nhúng (start / end) hoặc file audio của tập podcast */
function Clip({ item, at }: { item: CorpusItem; at: Timed }) {
  const [round, setRound] = useState(0);
  const audio = useRef<HTMLAudioElement>(null);
  const start = Math.max(0, Math.floor(at.start - 0.3));
  const end = Math.ceil(at.end + 0.6);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const stop = () => {
      if (a.currentTime >= end) a.pause();
    };
    const go = () => {
      a.currentTime = start;
      void a.play().catch(() => {});
    };
    a.addEventListener("timeupdate", stop);
    if (a.readyState >= 1) go();
    else a.addEventListener("loadedmetadata", go, { once: true });
    return () => {
      a.removeEventListener("timeupdate", stop);
      a.removeEventListener("loadedmetadata", go);
    };
  }, [start, end, round]);

  const again = (
    <Button size="sm" variant="ghost" onClick={() => setRound((n) => n + 1)}>
      <RotateCcw className="size-3.5" aria-hidden /> Nghe lại
    </Button>
  );

  if (item.type === "podcast") {
    return (
      <div className="flex flex-col gap-2 px-3.5 pb-3">
        <audio ref={audio} src={item.audioUrl ?? undefined} controls preload="metadata" className="w-full" />
        <div className="flex items-center gap-2">{again}</div>
      </div>
    );
  }
  const src = `https://www.youtube-nocookie.com/embed/${item.sourceId}?start=${start}&end=${end}&autoplay=1&rel=0&playsinline=1&modestbranding=1`;
  return (
    <div className="flex flex-col gap-2 px-3.5 pb-3">
      <iframe
        key={`${src}#${round}`}
        src={src}
        title={item.title}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        className="aspect-video w-full rounded-[var(--radius)] border border-line bg-black"
      />
      <div className="flex flex-wrap items-center gap-2">
        {again}
        <a
          href={`https://www.youtube.com/watch?v=${item.sourceId}&t=${start}s`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-9 items-center gap-1 text-xs font-bold text-link hover:underline"
        >
          Xem cả video trên YouTube <ExternalLink className="size-3" aria-hidden />
        </a>
      </div>
    </div>
  );
}

function Source({ item }: { item: Item }) {
  if (item.type === "lesson") {
    return (
      <span className="flex min-w-0 items-center gap-2 text-xs text-muted">
        <LevelBadge level={item.level} />
        <span className="shrink-0 font-semibold text-ok-text">Bài học</span>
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

/** 1 bài học / video / tập: câu tiêu biểu, bấm để mở bài hoặc nghe; có nhiều câu thì mở ra xem hết */
function Row({ item, playing, onPlay }: { item: Item; playing: string | null; onPlay: (key: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const rowCls = "flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-card-2/60";

  if (item.type === "lesson") {
    const href = (idx: number) => `${lessonPath(item.slug)}?cau=${idx + 1}`;
    return (
      <li>
        <Link href={href(item.idx)} prefetch={false} className={rowCls}>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span lang="de" className="text-[15px] leading-[22px] font-semibold text-foreground">
              <Sentence de={item.de} />
            </span>
            <Source item={item} />
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
        </Link>
        {item.more.length > 0 && <MoreToggle open={open} setOpen={setOpen} n={item.count - 1} />}
        {open && (
          <ul className="flex flex-col pb-2">
            {item.more.map((s) => (
              <li key={s.idx}>
                <Link href={href(s.idx)} prefetch={false} className="flex gap-3 px-3.5 py-2 text-sm leading-relaxed transition-colors hover:bg-card-2/60">
                  <span className="w-9 shrink-0 pt-px text-right font-mono text-xs leading-[inherit] text-muted tabular-nums">{s.idx + 1}</span>
                  <span lang="de" className="min-w-0">
                    <Sentence de={s.de} />
                  </span>
                </Link>
              </li>
            ))}
            <Rest n={item.count - 1 - item.more.length} />
          </ul>
        )}
      </li>
    );
  }

  const keyOf = (t: Timed) => `${item.sourceId}@${t.start}`;
  const toggle = (t: Timed) => onPlay(playing === keyOf(t) ? null : keyOf(t));
  const mainOn = playing === keyOf(item);
  return (
    <li>
      <button type="button" aria-expanded={mainOn} onClick={() => toggle(item)} className={rowCls}>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span lang="de" className="text-[15px] leading-[22px] font-semibold text-foreground">
            <Sentence de={item.de} />
          </span>
          <Source item={item} />
        </span>
        <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${mainOn ? "bg-accent text-on-accent" : "bg-card-2 text-foreground"}`}>
          <Play className="size-3.5" aria-hidden />
          <span className="sr-only">{mainOn ? "Đóng" : "Nghe câu này"}</span>
        </span>
      </button>
      {mainOn && <Clip item={item} at={item} />}
      {item.more.length > 0 && <MoreToggle open={open} setOpen={setOpen} n={item.count - 1} />}
      {open && (
        <ul className="flex flex-col pb-2">
          {item.more.map((s) => {
            const on = playing === keyOf(s);
            return (
              <li key={s.start}>
                <button
                  type="button"
                  aria-expanded={on}
                  onClick={() => toggle(s)}
                  className="flex w-full cursor-pointer gap-3 px-3.5 py-2 text-left text-sm leading-relaxed transition-colors hover:bg-card-2/60"
                >
                  <span className="w-9 shrink-0 pt-px text-right font-mono text-xs leading-[inherit] text-muted tabular-nums">{fmt(s.start)}</span>
                  <span lang="de" className="min-w-0">
                    <Sentence de={s.de} />
                  </span>
                </button>
                {on && <Clip item={item} at={s} />}
              </li>
            );
          })}
          <Rest n={item.count - 1 - item.more.length} />
        </ul>
      )}
    </li>
  );
}

function MoreToggle({ open, setOpen, n }: { open: boolean; setOpen: (v: boolean) => void; n: number }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={() => setOpen(!open)}
      className="-mt-1.5 flex min-h-9 cursor-pointer items-center gap-1 px-3.5 pb-2 text-xs font-bold text-link hover:underline"
    >
      {open ? "Thu gọn" : `Thêm ${n} câu cùng nguồn`}
      <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
    </button>
  );
}

const Rest = ({ n }: { n: number }) => (n > 0 ? <li className="px-3.5 py-1 text-xs text-muted">… và {n} câu nữa.</li> : null);

/** Trang /tra-cau: gõ từ / cụm từ → mọi câu chứa nó trong bài học và kho câu. Từ khoá giữ trên địa chỉ (?q=) để chia sẻ được */
export default function SentenceSearch() {
  const params = useSearchParams();
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const q = query.trim();
  const active = q.length >= 2;
  const [res, setRes] = useState<{ q: string; data?: Result; error?: string } | null>(null);
  const [extra, setExtra] = useState<{ q: string; items: Item[] }>({ q: "", items: [] });
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (active) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
    if (!active) return;
    let alive = true;
    const timer = setTimeout(() => {
      clientApi<Result>(`/sentences/search?q=${encodeURIComponent(q)}`)
        .then((data) => alive && setRes({ q, data }))
        .catch((e: Error) => alive && setRes({ q, error: e.message }));
    }, 300);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, active]);

  const current = active && res?.q === q ? res : null;
  const data = current?.data;
  const items = data ? [...data.items, ...(extra.q === q ? extra.items : [])] : [];
  const loading = active && !current;

  const more = async () => {
    setBusy(true);
    try {
      const r = await clientApi<Result>(`/sentences/search?q=${encodeURIComponent(q)}&offset=${items.length}`);
      setExtra((x) => ({ q, items: [...(x.q === q ? x.items : []), ...r.items] }));
    } catch {
      // giữ danh sách đang có; bấm lại để thử
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Tra câu" className="flex flex-col gap-4">
      <form role="search" onSubmit={(e) => e.preventDefault()} className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          type="text"
          inputMode="search"
          name="q"
          enterKeyHint="search"
          autoFocus
          lang="de"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPlaying(null);
          }}
          placeholder="Gõ một từ hoặc cụm từ tiếng Đức"
          aria-label="Từ hoặc cụm từ tiếng Đức cần tìm"
          className="input w-full pl-10 pr-10"
        />
        {loading ? (
          <Loader2 className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 animate-spin text-muted" aria-hidden />
        ) : query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Xoá từ khoá"
            className="hit-44 absolute top-1/2 right-1 inline-flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </form>

      {!active && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-muted">Thử:</span>
          {SAMPLES.map((s) => (
            <button key={s} type="button" lang="de" onClick={() => setQuery(s)} className="chip cursor-pointer px-2.5 py-1 text-xs">
              {s}
            </button>
          ))}
        </div>
      )}

      <div aria-live="polite" className="flex flex-col gap-3">
        {current?.error && <p className="alert alert-err text-sm">{current.error}</p>}
        {data && !items.length && (
          <div className="surface flex flex-col gap-1 p-4 text-sm">
            <p className="font-semibold text-foreground">Chưa có câu nào chứa “{q}”.</p>
            <p className="text-xs text-muted">Thử dạng nguyên mẫu (vd. “aufpassen” thay vì “passt auf”) hoặc một cụm ngắn hơn.</p>
          </div>
        )}
        {data && items.length > 0 && (
          <>
            <p className="text-xs text-muted tabular-nums">
              {data.word.toLowerCase() !== q.toLowerCase() && (
                <>
                  Tìm cả các dạng của <b lang="de" className="text-foreground">{data.word}</b> ·{" "}
                </>
              )}
              {data.sentences.toLocaleString("vi-VN")} câu trong {data.sources.toLocaleString("vi-VN")} bài học / video
            </p>
            <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-background/60">
              {items.map((it) => (
                <Row key={it.type === "lesson" ? `l${it.lessonId}` : it.sourceId} item={it} playing={playing} onPlay={setPlaying} />
              ))}
            </ul>
            {data.sources > items.length && (
              <Button size="sm" className="self-center" disabled={busy} onClick={more}>
                Xem thêm (còn {data.sources - items.length})
              </Button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
