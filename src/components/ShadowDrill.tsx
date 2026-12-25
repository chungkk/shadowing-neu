"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronRight, CircleCheck, Eye, EyeOff, Headphones, Mic, Pause, Play, RotateCcw, Square, Volume2 } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import { emitPoints } from "@/lib/points";
import { SHADOW_MIN_DURATION_MS } from "@/lib/milestones";
import { pickShadow, SHADOW_PICK_COUNT } from "@/lib/shadow-pick";
import { compareSpeech, speechPassed } from "@/lib/speech-check";
import { transcribeRecording } from "@/lib/speech-client";
import { blobSpeechMs, paceOf, type Pace } from "@/lib/speech-time";
import type { Segment } from "@/lib/subtitles";
import { useRecorder } from "@/hooks/useRecorder";
import { SpeakResult, type SpeakCheck } from "./DictationPanel";
import Mascot from "./Mascot";
import { Button, IconButton } from "@/components/ui/Button";

/** done: hết câu · stopped: người học / trang dừng · blocked: chưa thấy chạy (quảng cáo, trình duyệt chặn) — lượt phát vẫn còn hiệu lực */
export type DrillPlayEvent = "done" | "stopped" | "blocked";

type Step = 1 | 2 | 3 | 4;
const STEPS: Record<Step, { title: string; hint: string; plays: number }> = {
  1: { title: "Nghe và hiểu", hint: "Nghe câu, xem nghĩa. Bấm vào từ để tra.", plays: 1 },
  2: { title: "Nhìn chữ, nói cùng lúc", hint: "Nói đè lên tiếng trong video, không cần chờ hết câu. Bước này không ghi âm.", plays: 3 },
  3: { title: "Ẩn chữ, nói cùng lúc", hint: "Chỉ nghe và nói theo. Bước này không ghi âm.", plays: 2 },
  4: { title: "Tự nói lại", hint: "Nhìn nghĩa tiếng Việt, nói lại câu tiếng Đức.", plays: 0 },
};
const PACE_TEXT: Record<Pace, string> = {
  fast: "Bạn nói nhanh hơn bản gốc.",
  match: "Nhịp nói gần với bản gốc.",
  slow: "Bạn nói chậm hơn bản gốc một chút.",
  "very-slow": "Bạn nói chậm hơn bản gốc khá nhiều. Thử nói liền các từ hơn.",
};
const GAP_MS = 700; // nghỉ lấy hơi giữa 2 lần phát
const SLOW = 0.75;
const MIN_SCORE_MS = 800;
const MIC_ERROR = "Chưa dùng được micro. Hãy cho phép micro trong trình duyệt rồi thử lại.";

/**
 * Shadowing › "Luyện 5 câu": app chọn vài câu trong bài, mỗi câu qua 4 bước — nghe hiểu → nhìn chữ nói cùng lúc →
 * ẩn chữ nói cùng lúc → tự nói lại (chỉ bước này ghi âm và chấm).
 * Kết quả chỉ giữ trong lúc mở: không đụng tiến độ Chính tả, Exp hay luật xong bài. Bản ghi chỉ tính vào chuỗi ngày học.
 */
export default function ShadowDrill({
  segments,
  loggedIn,
  sourceUrl,
  ready,
  starred,
  hard,
  avoid,
  scope,
  dictLabel,
  lookupOpen,
  translations,
  translationError,
  requestTranslations,
  renderText,
  renderStar,
  play,
  pause,
  onBusy,
  onCover,
  onSpoken,
  onFree,
  onDictation,
}: {
  segments: Segment[];
  loggedIn: boolean;
  sourceUrl: string | null;
  ready: boolean; // đã tải xong tiến độ (câu khó lúc chép được ưu tiên chọn)
  starred: ReadonlySet<number>;
  hard: readonly number[]; // câu phải bấm xem từ lúc chép, khó nhất trước
  avoid?: ReadonlySet<number>; // câu chưa chép — luyện nói sẽ lộ đáp án, chỉ lấy khi thiếu câu
  scope?: { name: string; ids: number[] } | null; // chỉ luyện trong 1 đoạn vừa chép xong
  dictLabel?: string; // chữ trên nút quay lại Chính tả
  lookupOpen: boolean; // đang mở bảng tra từ → tắt phím tắt
  translations: Record<string, string>; // câu gốc → bản dịch ("" = không dịch được)
  translationError: string;
  requestTranslations: (texts: string[]) => void;
  renderText: (i: number) => ReactNode;
  renderStar?: (i: number) => ReactNode;
  play: (i: number, rate: number, onEvent: (e: DrillPlayEvent) => void) => boolean;
  pause: () => void;
  onBusy: (busy: boolean) => void;
  onCover: (cover: boolean) => void; // che hình (vẫn có tiếng): nhiều video in sẵn phụ đề trong hình
  onSpoken: (i: number) => void; // máy chấm đạt
  onFree: () => void;
  onDictation?: () => void;
}) {
  const [picks, setPicks] = useState<number[] | null>(null); // null = chưa bắt đầu
  const [used, setUsed] = useState<number[]>([]);
  const [pos, setPos] = useState(0);
  const [step, setStep] = useState<Step>(1);
  const [finished, setFinished] = useState(false);
  const [passed, setPassed] = useState<Set<number>>(new Set());
  const [slow, setSlow] = useState(false);
  // Phát chuỗi (bước 1–3)
  const [running, setRunning] = useState(false);
  const [plays, setPlays] = useState(0);
  const [heard, setHeard] = useState(false); // đã phát đủ số lần của bước này
  const [blocked, setBlocked] = useState(false);
  // Bước 4
  const [shown, setShown] = useState(false); // đang hiện câu tiếng Đức
  const [recorded, setRecorded] = useState(false);
  const [check, setCheck] = useState<SpeakCheck | null>(null);
  const [pace, setPace] = useState<Pace | null>(null);
  const [micError, setMicError] = useState("");

  const runRef = useRef(0); // lượt phát hiện tại — sự kiện của lượt cũ thì bỏ
  const gapRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const limitRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundRef = useRef(0); // lượt luyện hiện tại
  const attemptRef = useRef(0); // lần ghi hiện tại — kết quả chấm về muộn thì không hiện ở câu khác
  const blobRef = useRef<Blob | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  const seg = picks ? picks[pos] : undefined;
  const current = seg === undefined ? undefined : segments[seg];

  const pass = (i: number, ok: boolean) =>
    setPassed((s) => {
      if (s.has(i) === ok) return s;
      const n = new Set(s);
      if (ok) n.add(i);
      else n.delete(i);
      return n;
    });

  const score = (i: number, blob: Blob) => {
    const attempt = attemptRef.current;
    const round = roundRef.current;
    const target = segments[i].text;
    setCheck({ loading: true });
    transcribeRecording(blob)
      .then((text) => {
        const result = compareSpeech(target, text);
        const ok = speechPassed(result);
        // Đã sang câu khác vẫn ghi nhận câu nói đạt
        if (ok) {
          onSpoken(i);
          if (round === roundRef.current) pass(i, true);
        }
        if (attempt !== attemptRef.current) return;
        setCheck({ result });
        if (!ok) return;
        // Chỉ nhận xét nhịp khi đã nói đủ câu — nói thiếu từ thì ngắn hơn là đương nhiên
        void blobSpeechMs(blob).then((ms) => attempt === attemptRef.current && setPace(paceOf(ms, segments[i].end - segments[i].start)));
      })
      .catch((e: Error) => attempt === attemptRef.current && setCheck({ error: e.message || "Không chấm được" }));
  };

  const recorder = useRecorder(
    (i, durationMs, blob) => {
      if (limitRef.current) clearTimeout(limitRef.current);
      if (durationMs < MIN_SCORE_MS) {
        setCheck({ error: "Bản ghi quá ngắn, bạn nói lại nhé." });
        return;
      }
      blobRef.current = blob;
      setRecorded(true);
      setShown(true);
      if (!loggedIn) return;
      score(i, blob);
      if (sourceUrl && durationMs >= SHADOW_MIN_DURATION_MS)
        clientApi<{ dayStreak: number; studiedToday: boolean }>("/progress/shadow", {
          method: "POST",
          body: { source: sourceUrl, idx: i, durationMs, tz: new Date().getTimezoneOffset() },
        })
          .then((r) => emitPoints({ dayStreak: r.dayStreak, studiedToday: r.studiedToday }))
          .catch(() => {});
    },
    { releaseMic: true, onError: () => setMicError(MIC_ERROR) },
  );
  const recording = recorder.recordingKey !== null;
  const micBusy = recording || recorder.opening;

  const dropRun = useCallback(() => {
    runRef.current++;
    if (gapRef.current) clearTimeout(gapRef.current);
    gapRef.current = null;
  }, []);
  const stopRun = () => {
    dropRun();
    pause();
    setRunning(false);
    setBlocked(false);
  };

  /** Phát câu `i` liên tiếp `count` lần, nghỉ một nhịp giữa các lần */
  const run = (i: number, count: number, rate: number) => {
    dropRun();
    recorder.stopPlay();
    const id = runRef.current;
    setPlays(0);
    setBlocked(false);
    const once = (k: number) => {
      const ok = play(i, rate, (e) => {
        if (id !== runRef.current) return;
        if (e === "blocked") return setBlocked(true);
        setBlocked(false);
        if (e === "stopped") return setRunning(false);
        setPlays((n) => n + 1);
        if (k + 1 < count) gapRef.current = setTimeout(() => once(k + 1), GAP_MS);
        else {
          setRunning(false);
          setHeard(true);
        }
      });
      setRunning(ok);
    };
    once(0);
  };

  const clearAttempt = () => {
    attemptRef.current++;
    if (limitRef.current) clearTimeout(limitRef.current);
    recorder.cancel();
    blobRef.current = null;
    setRecorded(false);
    setCheck(null);
    setPace(null);
    setMicError("");
    setShown(false);
  };

  /** Vào bước `s` của câu thứ `p`. Bước 2, 3 của câu đầu chờ bấm phát để kịp đọc hướng dẫn; các câu sau tự phát */
  const enter = (list: number[], p: number, s: Step) => {
    stopRun();
    clearAttempt();
    setPos(p);
    setStep(s);
    setPlays(0);
    setHeard(false);
    if (s === 1) setSlow(false);
    if (s === 1 || (s < 4 && p > 0)) run(list[p], STEPS[s].plays, 1);
  };

  const begin = (list: number[]) => {
    roundRef.current++;
    setPicks(list);
    setFinished(false);
    setPassed(new Set());
    if (!list.length) return;
    setUsed((u) => [...u.filter((i) => !list.includes(i)), ...list]);
    requestTranslations(list.map((i) => segments[i].text));
    enter(list, 0, 1);
  };
  const beginNew = () => begin(pickShadow(segments, { starred, hard, avoid, within: scope?.ids, exclude: used }));

  const next = () => {
    if (!picks) return;
    if (step < 4) return enter(picks, pos, (step + 1) as Step);
    if (pos + 1 < picks.length) return enter(picks, pos + 1, 1);
    stopRun();
    clearAttempt();
    setFinished(true);
  };

  const toggleRun = () => {
    if (seg === undefined || micBusy) return;
    if (running) stopRun();
    else run(seg, STEPS[step].plays || 1, step === 2 && slow ? SLOW : 1);
  };
  const toggleRecord = () => {
    if (seg === undefined || recorder.opening) return;
    if (recording) return recorder.stop();
    stopRun();
    clearAttempt();
    void recorder.start(seg).then((started) => {
      if (!started) return;
      const sec = segments[seg].end - segments[seg].start;
      limitRef.current = setTimeout(recorder.stop, Math.min(30, 3 * sec + 4) * 1000);
    });
  };
  const playMine = () => {
    if (seg === undefined || !recorded || micBusy) return;
    stopRun();
    recorder.play(seg);
  };

  const busy = running || micBusy;
  useEffect(() => {
    onBusy(busy);
    return () => onBusy(false);
  }, [busy, onBusy]);

  useEffect(
    () => () => {
      dropRun();
      attemptRef.current++;
      if (limitRef.current) clearTimeout(limitRef.current);
    },
    [dropRun],
  );

  // Bước 3, 4: che hình khi chữ đang ẩn; video chưa chạy thì mở ra để người học bấm phát / chờ quảng cáo
  const cover = !!picks?.length && !finished && step >= 3 && !shown && !blocked;
  useEffect(() => {
    onCover(cover);
    return () => onCover(false);
  }, [cover, onCover]);

  // Sang bước mới → đưa tiêu điểm về tên bước: trình đọc màn hình đọc bước, Space / Enter không bấm nhầm nút cũ
  useEffect(() => {
    if (picks) titleRef.current?.focus({ preventScroll: true });
  }, [picks, pos, step, finished]);

  // Phím tắt: Space phát / dừng · R ghi âm · P nghe bản ghi · Enter tiếp tục
  const keys = useRef({ toggleRun, toggleRecord, playMine, next, active: false, step, micBusy });
  useEffect(() => {
    keys.current = { toggleRun, toggleRecord, playMine, next, active: !!current && !finished && !lookupOpen, step, micBusy };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = keys.current;
      if (!k.active || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if ((e.target as HTMLElement).closest("input, select, textarea")) return;
      const onButton = !!(e.target as HTMLElement).closest("button, a, [role=button]");
      if (e.code === "Space" && !onButton) {
        e.preventDefault();
        if (!k.micBusy) k.toggleRun();
      } else if (e.key === "Enter" && !onButton) {
        e.preventDefault();
        if (!k.micBusy) k.next();
      } else if (k.step === 4 && (e.key === "r" || e.key === "R")) k.toggleRecord();
      else if (k.step === 4 && !k.micBusy && (e.key === "p" || e.key === "P")) k.playMine();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // ---- Chưa bắt đầu / bài không có câu nói được ----
  if (!picks || !picks.length)
    return (
      <div className="flex flex-col items-center gap-4 py-4 text-center">
        <Mascot className="size-20" />
        <div className="max-w-md">
          <h2 className="font-display text-xl font-bold">{scope ? `Luyện nói ${scope.name}` : `Luyện ${SHADOW_PICK_COUNT} câu`}</h2>
          <p className="mt-1 text-muted">
            {picks ? "Bài này chưa có câu nào hợp để luyện nói." : (scope ? scope.ids : segments.map((_, i) => i)).some((i) => hard.includes(i)) ? "Ưu tiên câu bạn phải xem từ lúc chép. Nghe, nói cùng lúc với video, rồi tự nói lại từ trí nhớ." : "Nghe, nói cùng lúc với video, rồi tự nói lại từ trí nhớ."}
          </p>
        </div>
        {picks ? (
          <Button size="lg" onClick={onFree}>
            Xem cả bài
          </Button>
        ) : (
          <>
            <p className="flex items-center gap-1.5 text-sm text-muted">
              <Headphones className="size-4 shrink-0" aria-hidden /> Nên đeo tai nghe.
            </p>
            <Button variant="primary" size="lg" disabled={!ready} onClick={beginNew}>
              Bắt đầu <ChevronRight className="size-5" />
            </Button>
          </>
        )}
      </div>
    );

  // ---- Xong lượt ----
  if (finished) {
    const weak = picks.filter((i) => !passed.has(i));
    const more = pickShadow(segments, { avoid, within: scope?.ids, exclude: used }).some((i) => !used.includes(i));
    return (
      <div className="rise-in flex flex-col items-center gap-4 rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--ok)_35%,transparent)] bg-ok-soft p-4 text-center">
        <Mascot animated className="size-20" />
        <div>
          <h2 ref={titleRef} tabIndex={-1} className="font-display text-xl font-bold text-ok-text outline-none">
            Xong {picks.length} câu
          </h2>
          <p className="text-sm text-muted">
            Nói được {passed.size}/{picks.length} câu.
          </p>
        </div>
        <ul className="flex w-full flex-col gap-2 text-left">
          {picks.map((i) => (
            <li key={i} className="surface flex items-start gap-2 text-sm">
              {passed.has(i) ? (
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-ok-text" aria-label="Nói được" />
              ) : (
                <RotateCcw className="mt-0.5 size-4 shrink-0 text-amber" aria-label="Cần luyện lại" />
              )}
              <span className="min-w-0 flex-1">{segments[i].text}</span>
              {renderStar?.(i)}
            </li>
          ))}
        </ul>
        <div className="grid w-full gap-2 sm:grid-cols-2">
          {weak.length > 0 && (
            <Button variant="primary" size="lg" onClick={() => begin(weak)}>
              <RotateCcw className="size-5" /> Luyện lại {weak.length} câu
            </Button>
          )}
          {more && (
            <Button variant={weak.length || scope ? undefined : "primary"} size="lg" onClick={beginNew}>
              Luyện câu khác <ChevronRight className="size-5" />
            </Button>
          )}
          {onDictation && (
            <Button size="lg" variant={scope && !weak.length ? "primary" : undefined} onClick={onDictation}>
              {dictLabel}
            </Button>
          )}
        </div>
      </div>
    );
  }

  if (!current || seg === undefined) return null;
  const info = STEPS[step];
  const meaning = translations[current.text];
  const noMeaning = meaning === "" || (meaning === undefined && !!translationError);
  const textVisible = step < 3 || (step === 4 && shown);
  // Máy không chấm được (khách, lỗi mạng, hết lượt) hoặc chấm chưa đạt — máy hay nghe nhầm tên riêng → người học tự đánh giá
  const failed = !!check && "result" in check && !speechPassed(check.result);
  const selfRate = step === 4 && recorded && (!loggedIn || failed || (!!check && "error" in check));
  const isOk = passed.has(seg);
  const waiting = !!check && "loading" in check;
  const enough = step === 4 ? recorded && !waiting : heard;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="label text-link">
            Câu {pos + 1}/{picks.length}
          </span>
          <span className="text-xs font-semibold text-muted">Bước {step}/4</span>
        </div>
        <div className="grid grid-cols-4 gap-1" aria-hidden>
          {([1, 2, 3, 4] as const).map((s) => (
            <span key={s} className={`h-1.5 rounded-full ${s <= step ? "bg-accent" : "bg-card-2"}`} />
          ))}
        </div>
      </div>

      <div>
        <h2 ref={titleRef} tabIndex={-1} aria-describedby="drill-hint" className="font-display text-lg font-bold outline-none">
          <span className="sr-only">Bước {step}/4: </span>
          {info.title}
        </h2>
        <p id="drill-hint" className="text-sm text-muted">{info.hint}</p>
      </div>

      <div className="surface flex min-h-32 flex-col justify-center gap-2 p-4">
        {textVisible ? (
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 font-display text-[1.375rem] leading-snug font-bold">{renderText(seg)}</p>
            {renderStar?.(seg)}
          </div>
        ) : (
          step === 3 && (
            <p className="flex items-center gap-2 font-semibold text-muted">
              <EyeOff className="size-5 shrink-0" aria-hidden /> Chữ đang ẩn
            </p>
          )
        )}
        {step !== 2 &&
          (meaning ? (
            <p className={step === 4 && !shown ? "text-lg font-semibold" : "text-muted"}>{meaning}</p>
          ) : noMeaning ? (
            <div className="flex flex-col items-start gap-1 text-sm text-muted">
              <p>Chưa dịch được câu này.{step === 4 && !shown && ` Câu bắt đầu bằng: “${current.text.split(/\s+/).slice(0, 2).join(" ")} …”`}</p>
              {translationError && meaning === undefined && (
                <button className="cursor-pointer font-bold text-link hover:underline" onClick={() => requestTranslations(picks.map((i) => segments[i].text))}>
                  Dịch lại
                </button>
              )}
            </div>
          ) : (
            <span role="status">
              <span className="skeleton block h-3.5 w-4/5" aria-hidden />
              <span className="sr-only">Đang dịch…</span>
            </span>
          ))}
      </div>

      {blocked && (
        <p className="alert alert-warn" role="status">
          Video chưa chạy. Nếu đang có quảng cáo, bạn chờ hết nhé; nếu không, hãy bấm nút phát trên video.
        </p>
      )}

      {step < 4 ? (
        <div className="flex gap-2">
          <Button size="lg" variant={enough ? "soft" : "primary"} className="flex-1" title="Phát / dừng (Space)" onClick={toggleRun}>
            {running ? <Pause className="size-5" /> : heard || plays ? <RotateCcw className="size-5" /> : <Play className="size-5" />}
            {running ? (info.plays > 1 ? `Dừng (${(plays % info.plays) + 1}/${info.plays})` : "Dừng") : heard || plays ? "Nghe lại" : info.plays > 1 ? `Phát ${info.plays} lần` : "Phát"}
          </Button>
          {step === 2 && (
            <Button
              size="lg"
              variant={slow ? "soft" : undefined}
              aria-pressed={slow}
              title="Phát chậm khi câu khó"
              onClick={() => {
                setSlow(!slow);
                if (running) run(seg, info.plays, slow ? 1 : SLOW);
              }}
            >
              Chậm {SLOW}×
            </Button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Button size="lg" className="flex-1" variant={recording ? "recording" : recorded ? undefined : "record"} disabled={waiting || recorder.opening} title="Ghi âm / dừng (R)" onClick={toggleRecord}>
              {recording ? <Square className="size-5" /> : <Mic className="size-5" />}
              {recorder.opening ? "Đang mở micro…" : recording ? "Dừng ghi" : recorded ? "Nói lại" : "Ghi âm"}
            </Button>
            {!recorded && !micBusy && (
              <Button size="lg" aria-pressed={shown} onClick={() => setShown(!shown)}>
                {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />} {shown ? "Ẩn câu" : "Xem câu"}
              </Button>
            )}
          </div>
          {recorded && (
            <div className="grid grid-cols-2 gap-2">
              <Button onClick={toggleRun}>
                {running ? <Pause className="size-5" /> : <Play className="size-5" />} {running ? "Dừng" : "Nghe bản gốc"}
              </Button>
              <Button title="Nghe bản ghi (P)" onClick={playMine}>
                <Volume2 className="size-5" /> Nghe bản ghi
              </Button>
            </div>
          )}
          {micError && (
            <p className="alert alert-warn" role="alert">
              {micError}
            </p>
          )}
          <div aria-live="polite" className="flex flex-col gap-1 empty:hidden">
            {check && <SpeakResult check={check} target={current.text} />}
            {pace && <p className="text-sm text-muted">{PACE_TEXT[pace]}</p>}
          </div>
          {selfRate && (
            <div className="surface flex flex-col gap-2 text-sm">
              <p className="text-muted">
                {failed
                  ? "Máy có thể nghe nhầm. Bạn nghe lại, thấy mình nói đúng thì chọn “Nói được”."
                  : loggedIn
                    ? "Bạn nghe lại rồi tự đánh giá nhé."
                    : "Đăng nhập để máy kiểm tra câu bạn nói. Giờ bạn nghe lại rồi tự so sánh nhé."}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant={isOk ? "soft" : undefined} aria-pressed={isOk} onClick={() => pass(seg, true)}>
                  Nói được
                </Button>
                <Button size="sm" variant={isOk ? undefined : "soft"} aria-pressed={!isOk} onClick={() => pass(seg, false)}>
                  Chưa nhớ
                </Button>
                {loggedIn && !failed && (
                  <Button size="sm" variant="ghost" onClick={() => blobRef.current && score(seg, blobRef.current)}>
                    Chấm lại
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2">
        {step > 1 && (
          <IconButton className="size-12 shrink-0" title="Bước trước" aria-label="Bước trước" disabled={micBusy} onClick={() => enter(picks, pos, (step - 1) as Step)}>
            <ChevronRight className="size-5 rotate-180" />
          </IconButton>
        )}
        <Button size="lg" className="flex-1" variant={enough ? "primary" : undefined} disabled={micBusy} title="Tiếp tục (Enter)" onClick={next}>
          {step === 1 ? "Đã hiểu, nói theo" : step < 4 ? "Bước tiếp theo" : !recorded ? "Bỏ qua câu này" : pos + 1 < picks.length ? "Câu tiếp theo" : "Xem kết quả"}
          <ChevronRight className="size-5" />
        </Button>
      </div>
      <p className="text-xs text-muted max-md:hidden">
        <kbd>Space</kbd> phát / dừng{step === 4 && <> · <kbd>R</kbd> ghi âm · <kbd>P</kbd> nghe bản ghi</>} · <kbd>Enter</kbd> tiếp tục
      </p>
    </div>
  );
}
