"use client";

import { useEffect, useMemo, useState } from "react";
import { Crosshair, Minus, Pause, Play, Plus, TriangleAlert } from "lucide-react";
import type { useLessonPreview } from "./LessonPreview";
import { Button } from "@/components/ui/Button";

/**
 * Thẻ "Chỉnh thời gian" của ô phụ đề: sửa mốc bắt đầu / kết thúc từng dòng SRT mà không phải gõ tay chuỗi
 * `00:00:01,234 --> …`. Chỉ thay dòng thời gian trong từng khối — chữ, số thứ tự, dấu `>>`… giữ nguyên y hệt
 * (không parse rồi xuất lại SRT, vì làm vậy sẽ chuẩn hoá / làm mất dấu lượt người nói).
 */

type Block = { raw: string; time?: { line: number; start: number; end: number; rest: string; text: string } };

const STEP = 0.1;

function parseTs(ts: string): number | null {
  const t = ts.trim().replace(",", ".");
  if (!/^\d+(:\d+){0,2}(\.\d+)?$/.test(t)) return null;
  return t.split(":").reduce((acc, p) => acc * 60 + parseFloat(p), 0);
}

function srtTs(t: number): string {
  const ms = Math.max(0, Math.round(t * 1000));
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor((ms % 3600000) / 60000))}:${pad(Math.floor((ms % 60000) / 1000))},${pad(ms % 1000, 3)}`;
}

/** "1:02.345" — dễ đọc, đủ chính xác tới mili giây */
function shortTs(t: number): string {
  const ms = Math.max(0, Math.round(t * 1000));
  const m = Math.floor(ms / 60000);
  return `${m}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
}

function parseBlocks(srt: string): Block[] {
  return srt
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((raw) => {
      const lines = raw.split("\n");
      const line = lines.findIndex((l) => l.includes("-->"));
      if (line === -1) return { raw };
      const [a, b = ""] = lines[line].split("-->");
      const [endTok = "", ...restToks] = b.trim().split(/(\s+)/);
      const start = parseTs(a);
      const end = parseTs(endTok);
      if (start === null || end === null) return { raw };
      return { raw, time: { line, start, end, rest: restToks.join(""), text: lines.slice(line + 1).join(" ").trim() } };
    });
}

function withTime(b: Block, start: number, end: number): Block {
  if (!b.time) return b;
  const lines = b.raw.split("\n");
  lines[b.time.line] = `${srtTs(start)} --> ${srtTs(end)}${b.time.rest}`;
  return { raw: lines.join("\n"), time: { ...b.time, start: Math.max(0, start), end: Math.max(0, end) } };
}

const serialize = (blocks: Block[]) => blocks.map((b) => b.raw).join("\n\n");

function TimeField({ label, value, onChange }: { label: string; value: number; onChange: (t: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const t = parseTs(draft);
    if (t !== null && Math.abs(t - value) > 0.0005) onChange(t);
    setDraft(null);
  };
  return (
    <span className="inline-flex items-center gap-0.5">
      <Button type="button" size="sm" className="px-1.5" title={`${label} sớm hơn ${STEP}s`} onClick={() => onChange(Math.max(0, value - STEP))}>
        <Minus className="size-3" aria-hidden />
      </Button>
      <input
        aria-label={label}
        className="input w-[6.5rem] px-1.5 py-1 text-center font-mono text-base tabular-nums text-foreground md:text-xs"
        value={draft ?? shortTs(value)}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") setDraft(null);
          else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            setDraft(null);
            onChange(Math.max(0, value + (e.key === "ArrowUp" ? STEP : -STEP)));
          }
        }}
        spellCheck={false}
        inputMode="decimal"
      />
      <Button type="button" size="sm" className="px-1.5" title={`${label} muộn hơn ${STEP}s`} onClick={() => onChange(value + STEP)}>
        <Plus className="size-3" aria-hidden />
      </Button>
    </span>
  );
}

export default function SrtTimingEditor({
  srt,
  onChange,
  canPlay,
  preview,
}: {
  srt: string;
  onChange: (srt: string) => void;
  canPlay: boolean;
  preview: ReturnType<typeof useLessonPreview>;
}) {
  const blocks = useMemo(() => parseBlocks(srt), [srt]);
  const [playingRow, setPlayingRow] = useState<number | null>(null);
  const [shift, setShift] = useState("");
  const [now, setNow] = useState<number | null>(null);

  // Đồng hồ thời điểm đang phát → nút "lấy mốc đang phát" và tô sáng dòng đang nghe
  const { ready, currentTime } = preview;
  useEffect(() => {
    if (!ready) return;
    const timer = setInterval(() => setNow(currentTime()), 100);
    return () => {
      clearInterval(timer);
      setNow(null);
    };
  }, [ready, currentTime]);

  const setRow = (i: number, start: number, end: number) =>
    onChange(serialize(blocks.map((b, k) => (k === i ? withTime(b, start, end) : b))));

  const shiftAll = () => {
    const d = Number(shift.replace(",", "."));
    if (!d || !Number.isFinite(d)) return;
    onChange(serialize(blocks.map((b) => (b.time ? withTime(b, b.time.start + d, b.time.end + d) : b))));
    setShift("");
  };

  const rows = blocks.map((b, i) => ({ b, i })).filter((r) => r.b.time);
  if (!rows.length) return <p className="input text-muted">Chưa có dòng phụ đề nào để chỉnh thời gian.</p>;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <label className="inline-flex items-center gap-1.5">
          Dời tất cả
          <input
            className="input w-20 px-1.5 py-1 text-center font-mono text-base tabular-nums text-foreground md:text-xs"
            value={shift}
            onChange={(e) => setShift(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                shiftAll();
              }
            }}
            placeholder="-0.5"
            inputMode="decimal"
          />
          giây
        </label>
        <Button type="button" size="sm" disabled={!Number(shift.replace(",", "."))} onClick={shiftAll}>
          Áp dụng
        </Button>
        <span className="ml-auto font-mono tabular-nums">
          {now !== null ? `Đang phát: ${shortTs(now)}` : canPlay ? "Bấm ▶ ở một dòng để nghe thử" : ""}
        </span>
      </div>

      <ol className="input max-h-[30rem] overflow-y-auto p-1 text-foreground">
        {rows.map(({ b, i }, n) => {
          const t = b.time!;
          const next = rows[n + 1]?.b.time;
          const bad = t.end <= t.start ? "Kết thúc phải sau bắt đầu" : next && t.end > next.start + 0.0005 ? "Chồng lên dòng sau" : "";
          const isPlaying = preview.playing && playingRow === i;
          const isNow = now !== null && now >= t.start && now < t.end;
          return (
            <li
              key={i}
              className={`flex flex-col gap-1.5 border-b border-line px-2 py-2 last:border-0 ${isNow ? "rounded-md bg-accent-soft/60" : ""}`}
            >
              <div className="flex items-start gap-2">
                <span className="w-7 shrink-0 pt-0.5 text-right font-mono text-xs text-muted tabular-nums">{n + 1}</span>
                {canPlay && (
                  <button
                    type="button"
                    className="mt-0.5 shrink-0 cursor-pointer text-muted hover:text-accent"
                    title={isPlaying ? "Tạm dừng" : "Nghe dòng này"}
                    onClick={() => {
                      if (isPlaying) return preview.pause();
                      setPlayingRow(i);
                      preview.playRange(t.start, t.end);
                    }}
                  >
                    {isPlaying ? <Pause className="size-3.5 text-accent" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
                  </button>
                )}
                <span className="min-w-0 flex-1 text-sm">{t.text}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-9">
                <span className="inline-flex items-center gap-1">
                  <TimeField label="Bắt đầu" value={t.start} onChange={(v) => setRow(i, v, t.end)} />
                  {now !== null && (
                    <Button type="button" size="sm" className="px-1.5" title="Đặt bắt đầu = thời điểm đang phát" onClick={() => setRow(i, now, t.end)}>
                      <Crosshair className="size-3" aria-hidden />
                    </Button>
                  )}
                </span>
                <span className="text-muted" aria-hidden>
                  →
                </span>
                <span className="inline-flex items-center gap-1">
                  <TimeField label="Kết thúc" value={t.end} onChange={(v) => setRow(i, t.start, v)} />
                  {now !== null && (
                    <Button type="button" size="sm" className="px-1.5" title="Đặt kết thúc = thời điểm đang phát" onClick={() => setRow(i, t.start, now)}>
                      <Crosshair className="size-3" aria-hidden />
                    </Button>
                  )}
                </span>
                {bad && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber">
                    <TriangleAlert className="size-3.5" aria-hidden /> {bad}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <span className="field-hint">
        Ô thời gian nhận 1:02.5, 62.5 hoặc 00:01:02,500 · ↑/↓ chỉnh {STEP}s · Dòng đổi thời gian sẽ mất thời gian từng từ
        (người học gộp câu theo mốc dòng).
      </span>
    </div>
  );
}
