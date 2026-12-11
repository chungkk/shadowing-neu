"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, ExternalLink, Lightbulb, PenLine, Sparkles, Volume2 } from "lucide-react";
import type { SentenceWriting, StarredSentence } from "@/lib/db";
import type { SentencePattern, WritingResult } from "@/lib/sentence-practice";
import { clientApi } from "@/lib/client-api";
import { speakGerman } from "@/lib/speak";
import { Button, IconButton } from "@/components/ui/Button";

const VERDICT: Record<WritingResult["verdict"], { label: string; cls: string }> = {
  correct: { label: "Chính xác", cls: "badge-ok" },
  close: { label: "Gần đúng", cls: "badge-gold" },
  wrong: { label: "Cần sửa", cls: "badge-red" },
};

const parse = (w: SentenceWriting): WritingResult | null => {
  try {
    return JSON.parse(w.result) as WritingResult;
  } catch {
    return null;
  }
};

/** Kết quả AI chấm 1 câu người học viết */
function ResultCard({ text, result }: { text: string; result: WritingResult }) {
  const v = VERDICT[result.verdict];
  return (
    <div className="surface flex flex-col gap-2.5 p-3.5">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`badge ${v.cls}`}>{v.label}</span>
        <span className="font-display text-lg font-bold tabular-nums text-foreground">{result.score}/10</span>
        {!result.usesPattern && <span className="badge badge-muted">Chưa dùng đúng mẫu</span>}
      </div>
      <p className="text-sm text-muted">
        Bạn viết: <span className="text-foreground">{text}</span>
      </p>
      {result.errors.length > 0 && (
        <>
          <p className="flex items-start gap-2 font-medium text-ok-text">
            <span className="shrink-0">✓</span>
            <span lang="de">{result.corrected}</span>
          </p>
          <ul className="flex flex-col gap-1.5 text-sm">
            {result.errors.map((e, i) => (
              <li key={i} className="flex flex-col gap-0.5">
                <span>
                  {e.wrong && <span className="text-red-400 line-through">{e.wrong}</span>}
                  {e.wrong && e.right && " → "}
                  {e.right && <span className="font-semibold text-ok-text">{e.right}</span>}
                </span>
                {e.explain && <span className="text-muted">{e.explain}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      {result.translation && <p className="text-sm text-muted">{result.translation}</p>}
      {result.feedback && <p className="text-sm text-foreground">{result.feedback}</p>}
      {result.better && (
        <p className="flex items-start gap-2 text-sm">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
          <span>
            <span className="text-muted">Tự nhiên hơn: </span>
            <span lang="de" className="font-medium text-foreground">
              {result.better}
            </span>
          </span>
        </p>
      )}
    </div>
  );
}

/** 1 câu ⭐: mở ra → mẫu câu + ô tự đặt câu + kết quả + lịch sử */
function StarCard({ star, initial, autoOpen }: { star: StarredSentence; initial: SentenceWriting[]; autoOpen?: boolean }) {
  const [open, setOpen] = useState(false);
  const [pattern, setPattern] = useState<SentencePattern | null>(null);
  const [writings, setWritings] = useState(initial);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState<"load" | "grade" | null>(null);
  const [error, setError] = useState("");
  const [latest, setLatest] = useState<{ text: string; result: WritingResult } | null>(null);
  const [left, setLeft] = useState<number | null>(null);
  const best = writings.reduce((m, w) => Math.max(m, w.score), -1);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next || pattern || busy) return;
    setBusy("load");
    setError("");
    try {
      const r = await clientApi<{ pattern: SentencePattern; writings: SentenceWriting[] }>(`/stars/${star.id}/practice`);
      setPattern(r.pattern);
      setWritings(r.writings);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const grade = async () => {
    if (busy || !text.trim()) return;
    setBusy("grade");
    setError("");
    try {
      const r = await clientApi<{ writing: SentenceWriting; result: WritingResult; left: number | null }>(`/stars/${star.id}/practice`, {
        method: "POST",
        body: { text },
      });
      setLatest({ text: r.writing.text, result: r.result });
      setWritings((ws) => [r.writing, ...ws]);
      setLeft(r.left);
      setText("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  // Mở từ nút "Đặt câu" ở màn Shadowing (?star=id) → mở sẵn + cuộn tới câu này
  const ref = useRef<HTMLLIElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (!autoOpen || opened.current) return;
    opened.current = true;
    ref.current?.scrollIntoView({ block: "center" });
    void toggle();
  });

  const history = latest ? writings.slice(1) : writings; // câu vừa chấm đã hiện ở trên

  return (
    <li ref={ref} className="card flex flex-col gap-3 p-4">
      <div className="flex items-start gap-2">
        <p lang="de" className="min-w-0 flex-1 font-medium text-foreground">
          {star.text}
        </p>
        <IconButton aria-label="Nghe câu" onClick={() => void speakGerman(star.text)}>
          <Volume2 className="size-4" />
        </IconButton>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
        {star.sourceUrl && (
          <Link href={star.sourceUrl} className="inline-flex min-w-0 items-center gap-1 hover:text-accent-text">
            <ExternalLink className="size-3.5 shrink-0" />
            <span className="truncate">{star.sourceTitle || "Bài học"}</span>
          </Link>
        )}
        {writings.length > 0 && (
          <span className="tabular-nums">
            Đã viết {writings.length} câu · cao nhất {best}/10
          </span>
        )}
        <Button size="sm" variant={open ? "ghost" : "soft"} className="ml-auto" onClick={() => void toggle()} aria-expanded={open}>
          <PenLine className="size-4" /> Đặt câu ví dụ {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </Button>
      </div>

      {open && (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          {busy === "load" && <div className="skeleton min-h-16 rounded-lg" />}
          {pattern && (
            <div className="flex flex-col gap-1 text-sm">
              <p className="text-muted">{pattern.translation}</p>
              <p>
                <span className="text-muted">Mẫu cần luyện: </span>
                <span lang="de" className="font-semibold text-accent-text">
                  {pattern.pattern}
                </span>
              </p>
              <p className="text-foreground">{pattern.explain}</p>
              {pattern.idea && (
                <p className="flex items-start gap-1.5 text-muted">
                  <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden /> Gợi ý: {pattern.idea}
                </p>
              )}
            </div>
          )}
          {pattern && (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void grade();
              }}
            >
              <textarea
                className="input min-h-20 text-base"
                lang="de"
                rows={2}
                maxLength={300}
                placeholder="Viết một câu tiếng Đức của bạn theo mẫu trên…"
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void grade();
                  }
                }}
                spellCheck={false}
                autoCapitalize="sentences"
                autoCorrect="off"
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" variant="primary" disabled={!!busy || text.trim().split(/\s+/).length < 3}>
                  {busy === "grade" ? "AI đang chấm…" : "Gửi AI chấm"}
                </Button>
                {left !== null && <span className="text-xs text-muted tabular-nums">Còn {left} lượt chấm hôm nay</span>}
              </div>
            </form>
          )}
          {error && <p className="alert alert-err text-sm">{error}</p>}
          {latest && <ResultCard text={latest.text} result={latest.result} />}
          {history.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer text-muted">Các câu đã viết ({history.length})</summary>
              <ul className="mt-2 flex flex-col gap-2">
                {history.map((w) => {
                  const r = parse(w);
                  return <li key={w.id}>{r ? <ResultCard text={w.text} result={r} /> : <p>{w.text}</p>}</li>;
                })}
              </ul>
            </details>
          )}
        </div>
      )}
    </li>
  );
}

export default function SentencePractice({ stars, writings, openId }: { stars: StarredSentence[]; writings: SentenceWriting[]; openId?: number }) {
  if (!stars.length) {
    return (
      <div className="card flex flex-col items-start gap-3 p-5 text-sm text-muted">
        <p>Chưa có câu nào. Khi học Shadowing, bấm ⭐ cạnh câu hay để lưu lại, rồi quay về đây tự đặt câu theo mẫu và nhờ AI chấm.</p>
        <Link href="/tieng-duc" className="font-medium text-accent-text">
          Chọn bài học →
        </Link>
      </div>
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {[...stars].reverse().map((s) => (
        <StarCard key={s.id} star={s} initial={writings.filter((w) => w.starId === s.id)} autoOpen={s.id === openId} />
      ))}
    </ul>
  );
}
