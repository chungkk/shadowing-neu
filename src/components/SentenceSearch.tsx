"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  ExternalLink,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  Tv,
  X,
} from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import SentencePlayer, { type Track } from "@/components/SentencePlayer";
import { Button } from "@/components/ui/Button";
import { clientApi } from "@/lib/client-api";
import { lessonPath } from "@/lib/slug";

/** Kết quả GET /sentences/search (lib/lesson-search.ts → SentenceSearch): mọi câu có `start` / `end` để phát */
type Timed = { start: number; end: number; de: string };
type LessonSentence = Timed & { idx: number };
type LessonItem = { type: "lesson"; lessonId: number; slug: string; title: string; level: string; videoId: string; audioUrl: string | null; count: number; more: LessonSentence[] } & LessonSentence;
type CorpusItem = { type: "youtube" | "podcast"; sourceId: string; title: string; channel: string; audioUrl: string | null; count: number; more: Timed[] } & Timed;
type Item = LessonItem | CorpusItem;
type Result = { word: string; sources: number; sentences: number; items: Item[] };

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
    return all.map((s) => ({ key: `${itemKey(it)}@${s.start}`, ...media, start: s.start, end: s.end, item: it, s }));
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

/** Nút tròn của thanh điều khiển */
function Ctl({ label, onClick, disabled, primary, children }: { label: string; onClick: () => void; disabled?: boolean; primary?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors disabled:cursor-default disabled:opacity-40 ${
        primary ? "size-12 bg-accent text-on-accent hover:brightness-110" : "size-10 bg-card-2 text-foreground hover:bg-card-hover"
      }`}
    >
      {children}
    </button>
  );
}

/** Trình phát dính trên đầu danh sách: video / audio + câu đang phát + điều khiển lần lượt */
function NowPlaying({
  line,
  pos,
  total,
  status,
  round,
  rate,
  auto,
  trOn,
  tr,
  hasPrev,
  hasNext,
  set,
}: {
  line: Line;
  pos: number;
  total: number;
  status: "playing" | "paused" | "ended";
  round: number;
  rate: number;
  auto: boolean;
  trOn: boolean;
  tr: { text?: string; error?: string };
  hasPrev: boolean;
  hasNext: boolean;
  set: {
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
}) {
  const { item, s } = line;
  const track = useMemo<Track>(() => ({ key: line.key, yt: line.yt, audio: line.audio, start: line.start, end: line.end }), [line]);
  return (
    <section aria-label="Phát lần lượt các câu" className="sticky top-14 z-30 -mx-1 flex flex-col gap-2.5 bg-background px-1 pt-1 pb-3">
      <SentencePlayer track={track} round={round} paused={status !== "playing"} rate={rate} title={item.title} onDone={set.done} onPaused={set.paused} />
      <div className="flex items-center gap-3">
        <span className="min-w-0 flex-1">
          <Source item={item} />
        </span>
        <span className="shrink-0 font-mono text-xs text-muted tabular-nums">
          {pos} / {total}
        </span>
        <button type="button" onClick={set.close} aria-label="Đóng trình phát" className="hit-44 -mr-1 inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted hover:text-foreground">
          <X className="size-4" />
        </button>
      </div>
      <div aria-live="polite" className="flex flex-col gap-1">
        <p lang="de" className="text-[17px] leading-[26px] font-semibold text-foreground">
          <Sentence de={s.de} />
        </p>
        {trOn && <p className={`min-h-5 text-sm leading-5 ${tr.error ? "text-red-dark" : "text-muted"}`}>{tr.error ?? tr.text ?? "…"}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <Ctl label="Câu trước" onClick={() => set.step(-1)} disabled={!hasPrev}>
            <SkipBack className="size-4" aria-hidden />
          </Ctl>
          <Ctl label="Nghe lại câu này" onClick={set.again}>
            <RotateCcw className="size-4" aria-hidden />
          </Ctl>
          <Ctl label={status === "playing" ? "Tạm dừng" : "Phát"} onClick={set.toggle} primary>
            {status === "playing" ? <Pause className="size-5 fill-current" aria-hidden /> : <Play className="size-5 fill-current" aria-hidden />}
          </Ctl>
          <Ctl label="Câu tiếp" onClick={() => set.step(1)} disabled={!hasNext}>
            <SkipForward className="size-4" aria-hidden />
          </Ctl>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          <button type="button" onClick={set.rate} aria-label="Tốc độ phát" className="chip min-h-9 cursor-pointer px-2.5 font-mono tabular-nums">
            {rate === 1 ? "1×" : `${rate}×`}
          </button>
          <button type="button" role="switch" aria-checked={auto} onClick={set.auto} className={`chip min-h-9 cursor-pointer px-2.5 ${auto ? "border-accent text-accent-text" : ""}`}>
            Tự chuyển câu {auto ? "✓" : ""}
          </button>
          <button type="button" role="switch" aria-checked={trOn} onClick={set.tr} className={`chip min-h-9 cursor-pointer px-2.5 ${trOn ? "border-accent text-accent-text" : ""}`}>
            Dịch {trOn ? "✓" : ""}
          </button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 text-xs font-bold">
        {item.type === "lesson" ? (
          <Link href={lessonHref(item, s.idx ?? item.idx)} prefetch={false} className="inline-flex min-h-9 items-center gap-1 text-link hover:underline">
            <BookOpen className="size-3.5" aria-hidden /> Học bài này từ câu {(s.idx ?? item.idx) + 1}
          </Link>
        ) : item.type === "youtube" ? (
          <a href={`https://www.youtube.com/watch?v=${item.sourceId}&t=${Math.floor(s.start)}s`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-1 text-link hover:underline">
            Xem cả video trên YouTube <ExternalLink className="size-3" aria-hidden />
          </a>
        ) : null}
      </div>
    </section>
  );
}

/** 1 bài học / video / tập: câu tiêu biểu + các câu khác cùng nguồn. Bấm câu nào → trình phát chuyển tới câu đó */
function Row({ item, current, onPick }: { item: Item; current: string | null; onPick: (key: string) => void }) {
  const [open, setOpen] = useState(false);
  const k = itemKey(item);
  const keyOf = (t: Timed) => `${k}@${t.start}`;
  const mainOn = current === keyOf(item);
  const inMore = !!current && !mainOn && item.more.some((s) => keyOf(s) === current);
  const expanded = open || inMore; // đang phát một câu ở trong → tự mở ra cho thấy
  const on = "bg-accent-soft";

  return (
    <li>
      <div className={`flex items-center gap-1 pr-1.5 transition-colors ${mainOn ? on : "hover:bg-card-2/60"}`}>
        <button type="button" aria-current={mainOn || undefined} onClick={() => onPick(keyOf(item))} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-3 pl-3.5 text-left">
          <span className={`inline-flex size-8 shrink-0 items-center justify-center rounded-full ${mainOn ? "bg-accent text-on-accent" : "bg-card-2 text-foreground"}`}>
            <Play className="size-3.5 fill-current" aria-hidden />
            <span className="sr-only">Nghe câu này</span>
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span lang="de" className="text-[15px] leading-[22px] font-semibold text-foreground">
              <Sentence de={item.de} />
            </span>
            <Source item={item} />
          </span>
        </button>
        {item.type === "lesson" && (
          <Link
            href={lessonHref(item, item.idx)}
            prefetch={false}
            title="Học bài này từ câu này"
            aria-label={`Học bài “${item.title}” từ câu ${item.idx + 1}`}
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-md text-muted hover:text-link"
          >
            <BookOpen className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      {item.more.length > 0 && <MoreToggle open={expanded} setOpen={setOpen} n={item.count - 1} />}
      {expanded && (
        <ul className="flex flex-col pb-2">
          {item.more.map((s) => {
            const sOn = current === keyOf(s);
            const label = item.type === "lesson" ? String((s as LessonSentence).idx + 1) : fmt(s.start);
            return (
              <li key={s.start}>
                <button
                  type="button"
                  aria-current={sOn || undefined}
                  onClick={() => onPick(keyOf(s))}
                  className={`flex w-full cursor-pointer gap-3 px-3.5 py-2 text-left text-sm leading-relaxed transition-colors ${sOn ? on : "hover:bg-card-2/60"}`}
                >
                  <span className={`w-9 shrink-0 pt-px text-right font-mono text-xs leading-[inherit] tabular-nums ${sOn ? "text-accent-text" : "text-muted"}`}>{label}</span>
                  <span lang="de" className="min-w-0">
                    <Sentence de={s.de} />
                  </span>
                </button>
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

/** Tìm câu có từ / cụm từ `q` (bài học + kho câu). q dưới 2 ký tự = chưa tìm */
export function useSentenceSearch(q: string, delay = 300) {
  const active = q.length >= 2;
  const [res, setRes] = useState<{ q: string; data?: Result; error?: string } | null>(null);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timer = setTimeout(() => {
      clientApi<Result>(`/sentences/search?q=${encodeURIComponent(q)}`)
        .then((data) => alive && setRes({ q, data }))
        .catch((e: Error) => alive && setRes({ q, error: e.message }));
    }, delay);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [q, active, delay]);
  const current = active && res?.q === q ? res : null;
  return { data: current?.data, error: current?.error, loading: active && !current };
}

const RATES = [1, 0.75, 0.5];

/**
 * Danh sách nguồn có câu chứa từ + trình phát lần lượt từng câu (YouGlish). Đặt `key={q}` để đổi từ khoá thì làm lại từ đầu.
 * `limit` = chỉ hiện / phát chừng ấy nguồn rồi dẫn sang /tra-cau (ô tra từ vựng); không có thì phát hết trang này
 * sẽ tự tải tiếp trang sau ("Xem thêm" cũng tải tại chỗ).
 */
export function SentenceList({ q, data, limit }: { q: string; data: Result; limit?: number }) {
  const [extra, setExtra] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const all = [...data.items, ...extra];
  const items = limit ? all.slice(0, limit) : all;
  const lines = useMemo(() => linesOf(items), [items.length]); // eslint-disable-line react-hooks/exhaustive-deps -- items chỉ dài thêm
  const canMore = !limit && data.sources > items.length;

  const [at, setAt] = useState<number | null>(null); // null = chưa mở trình phát
  const [status, setStatus] = useState<"playing" | "paused" | "ended">("playing");
  const [round, setRound] = useState(0);
  const [rate, setRate] = useState(1);
  const [auto, setAuto] = useState(true);
  const [trOn, setTrOn] = useState(true);
  const next = useRef(0); // hẹn giờ chuyển câu
  const line = at === null ? null : lines[at];
  const tr = useLineTranslation(lines, at, trOn);

  const more = async () => {
    if (busy) return false;
    setBusy(true);
    try {
      const r = await clientApi<Result>(`/sentences/search?q=${encodeURIComponent(q)}&offset=${all.length}`);
      setExtra((x) => [...x, ...r.items]);
      return r.items.length > 0;
    } catch {
      return false; // giữ danh sách đang có; bấm lại để thử
    } finally {
      setBusy(false);
    }
  };

  const gen = useRef(0); // mỗi lần chọn câu = một lượt; tải trang xong mà người dùng đã chọn câu khác thì không tự chuyển nữa
  const go = (i: number) => {
    window.clearTimeout(next.current);
    gen.current++;
    setAt(i);
    setStatus("playing");
    setRound((n) => n + 1);
  };
  const pick = (key: string) => {
    const i = lines.findIndex((l) => l.key === key);
    if (i >= 0) go(i);
  };
  useEffect(() => () => window.clearTimeout(next.current), []);

  const done = () => {
    if (at === null) return;
    if (!auto) return setStatus("ended");
    if (at + 1 < lines.length) {
      next.current = window.setTimeout(() => go(at + 1), GAP_MS);
      return;
    }
    if (!canMore) return setStatus("ended");
    // Hết trang này → tải trang sau rồi phát tiếp
    const g = gen.current;
    void more().then((ok) => {
      if (g !== gen.current) return;
      if (ok) next.current = window.setTimeout(() => go(at + 1), GAP_MS);
      else setStatus("ended");
    });
  };

  return (
    <>
      {line && at !== null ? (
        <NowPlaying
          line={line}
          pos={at + 1}
          total={lines.length}
          status={status}
          round={round}
          rate={rate}
          auto={auto}
          trOn={trOn}
          tr={tr}
          hasPrev={at > 0}
          hasNext={at + 1 < lines.length}
          set={{
            done,
            paused: (p) => setStatus((s) => (s === "ended" ? s : p ? "paused" : "playing")),
            toggle: () => {
              window.clearTimeout(next.current);
              if (status === "ended") go(at);
              else setStatus(status === "playing" ? "paused" : "playing");
            },
            again: () => go(at),
            step: (d) => go(Math.min(lines.length - 1, Math.max(0, at + d))),
            rate: () => setRate((r) => RATES[(RATES.indexOf(r) + 1) % RATES.length]),
            auto: () => setAuto((a) => !a),
            tr: () => setTrOn((v) => !v),
            close: () => {
              window.clearTimeout(next.current);
              setAt(null);
            },
          }}
        />
      ) : (
        lines.length > 0 && (
          <Button size="sm" className="self-start" onClick={() => go(0)}>
            <Play className="size-3.5 fill-current" aria-hidden /> Phát lần lượt {lines.length.toLocaleString("vi-VN")} câu
          </Button>
        )
      )}
      <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-background/60">
        {items.map((it) => (
          <Row key={itemKey(it)} item={it} current={line?.key ?? null} onPick={pick} />
        ))}
      </ul>
      {limit ? (
        <Link href={`/tra-cau?q=${encodeURIComponent(q)}`} className="inline-flex min-h-9 items-center gap-1 self-start text-xs font-bold text-link hover:underline">
          {data.sources > items.length ? `Xem cả ${data.sources.toLocaleString("vi-VN")} bài học / video ở trang Tra câu` : "Mở ở trang Tra câu"}
          <ChevronDown className="size-3.5 -rotate-90" aria-hidden />
        </Link>
      ) : (
        canMore && (
          <Button size="sm" className="self-center" disabled={busy} onClick={() => void more()}>
            {busy && <Loader2 className="size-3.5 animate-spin" aria-hidden />} Xem thêm (còn {data.sources - items.length})
          </Button>
        )
      )}
    </>
  );
}

/** Trang /tra-cau: gõ từ / cụm từ → mọi câu chứa nó trong bài học và kho câu. Từ khoá giữ trên địa chỉ (?q=) để chia sẻ được */
export default function SentenceSearch() {
  const params = useSearchParams();
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const q = query.trim();
  const active = q.length >= 2;
  const { data, error, loading } = useSentenceSearch(active ? q : "");

  useEffect(() => {
    const url = new URL(window.location.href);
    if (active) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url);
  }, [q, active]);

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
          onChange={(e) => setQuery(e.target.value)}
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
        {error && <p className="alert alert-err text-sm">{error}</p>}
        {data && !data.items.length && (
          <div className="surface flex flex-col gap-1 p-4 text-sm">
            <p className="font-semibold text-foreground">Chưa có câu nào chứa “{q}”.</p>
            <p className="text-xs text-muted">Thử dạng nguyên mẫu (vd. “aufpassen” thay vì “passt auf”) hoặc một cụm ngắn hơn.</p>
          </div>
        )}
        {data && data.items.length > 0 && (
          <>
            <p className="text-xs text-muted tabular-nums">
              {data.word.toLowerCase() !== q.toLowerCase() && (
                <>
                  Tìm cả các dạng của <b lang="de" className="text-foreground">{data.word}</b> ·{" "}
                </>
              )}
              {data.sentences.toLocaleString("vi-VN")} câu trong {data.sources.toLocaleString("vi-VN")} bài học / video
            </p>
            <SentenceList key={q} q={q} data={data} />
          </>
        )}
      </div>
    </section>
  );
}
