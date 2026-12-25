"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ChevronRight, Eye, Flame, Mic, RotateCcw, Square, Volume2 } from "lucide-react";
import { checkSlots, comboMilestone, comboPoints, dictationTier, dictationWordCount, givenWordIndices, isOpenWord, nextOpenSlot, slotForTyped, slotsFromInput, splitWords, type DictationLevel, type WordState } from "@/lib/dictation";
import { emitPoints } from "@/lib/points";
import { SPEAK_PASS_SCORE, liveMatch, missedWords, speechPassed, type SpeechCheck } from "@/lib/speech-check";
import { cue } from "@/lib/cues";
import { useIsTouchPhone, useKeyboardInset } from "@/hooks/useKeyboardInset";
import Mascot from "./Mascot";
import { ExpIcon } from "./PointsBadge";
import { Button, IconButton } from "@/components/ui/Button";

type BoxState = WordState | "hint";
const PRAISE = ["Tuyệt vời!", "Chính xác!", "Giỏi lắm!", "Xuất sắc!", "Quá chuẩn!"];
const SPARK_COLORS = ["var(--red)", "var(--gold)", "var(--accent)", "var(--gem)"];
const SPARKS = Array.from({ length: 12 }, (_, k) => ({ a: `${k * 30}deg`, d: `${k % 2 ? 26 : 38}px`, c: SPARK_COLORS[k % 4] }));

const HOP: Keyframe[] = [{ transform: "none" }, { transform: "translateY(-7px) rotate(-5deg)" }, { transform: "none" }];
const JUMP: Keyframe[] = [{ transform: "none" }, { transform: "translateY(-16px) scale(1.15) rotate(-8deg)" }, { transform: "translateY(-4px) rotate(6deg)" }, { transform: "none" }];
const NOPE: Keyframe[] = [{ transform: "none" }, { transform: "rotate(-9deg)" }, { transform: "rotate(8deg)" }, { transform: "rotate(-4deg)" }, { transform: "none" }];

/** Bản nháp 1 câu: chữ đã gõ + các từ đã bấm xem — giữ lại khi chuyển sang câu khác rồi quay về */
export type DictDraft = { input: string; revealed: number[] };
/** Kết quả chấm nói 1 bản ghi (Whisper nghe → so với câu gốc) */
export type SpeakCheck = { loading: true } | { result: SpeechCheck } | { error: string };
/**
 * Luyện nói câu đã chép xong: đang ghi / đã có bản ghi / bấm ghi / nghe bản ghi · `check` kết quả chấm lần ghi gần nhất ·
 * `passed` câu đã từng nói đạt (≥ SPEAK_PASS_SCORE) — luyện nói không bắt buộc, câu chép xong là xong (undefined = không chấm, vd. khách)
 */
export type DictSpeak = { recording: boolean; hasRec: boolean; onToggle: () => void; onPlay: () => void; check?: SpeakCheck; passed?: boolean };

/**
 * Nghe chép chính tả 1 câu. Mỗi từ là 1 ô, gõ thẳng vào ô đang chọn (ô nhập thật ẩn đi); gõ đúng thì tự nhảy ô — không cần dấu cách,
 * Space chỉ phát / dừng video. Từ sai thì bấm ô khác hoặc Tab / Shift+Tab để đổi ô, ← → để tua ±1 giây, ↑ ↓ để đổi câu; bấm "Kiểm tra" để xem từ sai / thiếu.
 * Remount theo câu (key); dựng lại từ `draft` (nháp lần trước) hoặc `saved` (câu đã làm xong → hiện đủ câu + điểm).
 * Câu đã xong: bấm vào từ để tra nghĩa (`onWord`), có bản dịch câu nếu đang bật dịch.
 * `onEarn` gọi mỗi lần gõ, trả về số điểm vừa được (+1 mỗi từ đúng mới) → huy hiệu điểm trên thanh trên cùng hiện "+N".
 * Linh vật học cùng: bong bóng thoại báo tiến độ, gõ đúng 1 từ thì nhảy, kiểm tra còn sai thì lắc đầu, vừa xong câu thì bật cao + các ô từ nảy.
 * `onHint(n)`: vừa bấm xem n từ (mỗi từ −2 điểm) — chỉ truyền khi có tài khoản (được tính điểm).
 * `speak`: câu đã xong → hiện hàng luyện nói (Shadowing): ghi âm nói theo, nghe lại bản ghi; phím R / P khi đang ở ô gõ.
 */

export default function DictationPanel({
  text,
  level,
  onReplay,
  onTogglePlay,
  onSeek,
  onNext,
  onPrevSentence,
  onNextSentence,
  onDone,
  hasNext,
  draft,
  saved,
  onDraft,
  onHint,
  onEarn,
  streak = 0,
  onBreakStreak,
  onWord,
  translation,
  onTyping,
  speak,
}: {
  text: string;
  level: DictationLevel;
  onReplay: () => void;
  onTogglePlay: () => void; // Space khi đang gõ: phát / dừng video
  onSeek: (delta: number) => void; // ← → khi đang gõ: tua đoạn đang phát ±1 giây
  onNext: () => void;
  onPrevSentence: () => void; // ↑ khi đang gõ: sang câu trước
  onNextSentence: () => void; // ↓ khi đang gõ: sang câu sau
  onDone: (correct: number, total: number) => void;
  onEarn?: (correct: number, total: number, input: string, revealed: number[]) => number; // input, revealed: câu đang chép + các từ đã xem, server chấm lại
  streak?: number; // chuỗi từ đúng liên tiếp hiện tại (xuyên qua các câu)
  onBreakStreak?: () => void; // đứt chuỗi: Kiểm tra còn sai, bấm xem từ, hoặc bỏ dở từ sai sang ô khác
  hasNext: boolean;
  draft?: DictDraft;
  saved?: { correct: number; total: number };
  onDraft: (d: DictDraft | null) => void;
  onHint?: (n: number) => void; // vừa bấm xem n từ → các từ đó không được Exp
  onWord?: (word: string) => void; // câu đã xong: bấm vào từ → bảng tra từ
  translation?: string; // bản dịch câu (chỉ hiện khi đã xong)
  onTyping?: (on: boolean) => void; // điện thoại: đang gõ (bàn phím mở) → player thu video lại
  speak?: DictSpeak; // luyện nói câu đã chép xong
}) {
  const refWords = useMemo(() => splitWords(text), [text]);
  const targetTotal = useMemo(() => dictationWordCount(text, level), [text, level]);
  const savedForLevel = saved && saved.total >= targetTotal ? saved : undefined;
  const [slots, setSlots] = useState(() => {
    const given = givenWordIndices(text, level);
    if (draft) {
      const s = slotsFromInput(text, draft.input);
      return savedForLevel ? s.map((v, k) => v || (given.has(k) ? "" : refWords[k])) : s;
    }
    return savedForLevel ? refWords.map((w, k) => (given.has(k) ? "" : w)) : refWords.map(() => "");
  });
  const [revealed, setRevealed] = useState<Set<number>>(() => new Set(draft?.revealed ?? []));
  const result = useMemo(() => checkSlots(text, slots, revealed, level), [text, slots, revealed, level]);
  const [checked, setChecked] = useState(() => !!savedForLevel || (!!draft && result.done));
  const [active, setActive] = useState(() => nextOpenSlot(result.words, result.words.length - 1)); // ô đang gõ
  const activeSlot = !result.done && result.words[active] && !isOpenWord(result.words[active]) ? nextOpenSlot(result.words, active) : active;
  const [reported, setReported] = useState(!!savedForLevel);
  const [score, setScore] = useState(savedForLevel); // điểm lần làm này, hoặc điểm đã lưu
  const [gained, setGained] = useState(0); // điểm vừa được ở câu này → chữ báo điểm
  const [lastGain, setLastGain] = useState(0); // điểm của từ đúng gần nhất (để báo thưởng combo)
  const [brokeCombo, setBrokeCombo] = useState(false); // vừa làm đứt chuỗi ≥ 2 ở câu này
  const [won, setWon] = useState(false); // vừa làm xong câu ngay lúc này (mở lại câu đã xong thì không ăn mừng lại)
  const [stuck, setStuck] = useState(-1); // ô vừa gõ đúng → hiệu ứng dán sticker
  // Chuỗi vừa vượt mốc 5 / 10 / 20 → chip 🔥 nảy mạnh một nhịp + âm thanh (không phủ lên câu). Mở câu với chuỗi sẵn có thì không báo lại
  const [milestone, setMilestone] = useState(0);
  const prevStreak = useRef(streak);
  useEffect(() => {
    const m = comboMilestone(prevStreak.current, streak);
    prevStreak.current = streak;
    if (!m) return;
    cue("combo");
    setMilestone(m);
    const t = setTimeout(() => setMilestone(0), 900);
    return () => clearTimeout(t);
  }, [streak]);
  const mascotRef = useRef<HTMLSpanElement>(null);
  const react = (frames: Keyframe[], duration: number) => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    mascotRef.current?.animate(frames, { duration, easing: "cubic-bezier(0.3, 1.4, 0.5, 1)" });
  };
  // Mở câu → con trỏ vào ô gõ luôn, nhưng không cuộn trang (autoFocus kéo cả trang tới ô gõ, các phần khác nhảy theo)
  const inputRef = useRef<HTMLInputElement>(null);
  const focusInput = () => inputRef.current?.focus({ preventScroll: true });
  useEffect(focusInput, []);
  const [focused, setFocused] = useState(false); // ô nhập ẩn đang nhận phím: chỉ khi đó mới hiện con trỏ
  // Chế độ "đang gõ" (điện thoại, bàn phím mở): ẩn linh vật, ghim hàng nút ngay trên bàn phím
  const touch = useIsTouchPhone();
  const typing = touch && focused;
  const kbInset = useKeyboardInset(typing);
  const typingRef = useRef(onTyping);
  useEffect(() => {
    typingRef.current = onTyping;
  });
  useEffect(() => typingRef.current?.(typing), [typing]);
  useEffect(() => () => typingRef.current?.(false), []);
  const keepFocus = (e: { preventDefault: () => void }) => e.preventDefault(); // bấm nút không làm đóng bàn phím
  const composing = useRef(false); // đang ghép chữ (bộ gõ, dấu ä…): chưa chấm, chưa nhảy ô
  // Lúc ô vừa tự nhảy sang từ kế (gõ đúng) — phím cách gõ theo thói quen ngay sau đó không được dừng / phát video
  const advancedAt = useRef(0);
  // Chỉ nuốt đúng 1 phím cách trong 0,8 giây đầu — lần bấm sau đó là cố ý, phát / dừng ngay
  const habitSpace = () => {
    const habit = !slots[activeSlot] && Date.now() - advancedAt.current < 800;
    if (habit) advancedAt.current = 0;
    return habit;
  };
  const revealedCount = result.words.filter((w) => w.state === "revealed").length; // số từ đã bấm xem
  const hintCost = onHint ? "từ đó không được Exp" : "tính là lỗi";

  const breakStreak = () => {
    if (streak >= 2) setBrokeCombo(true);
    setLastGain(0);
    onBreakStreak?.();
  };
  const moveSlot = (k: number) => {
    if (k !== activeSlot && slots[activeSlot] && isOpenWord(result.words[activeSlot])) breakStreak();
    setActive(k);
  };
  const hasWrongTyped = slots.some((s, k) => !!s && isOpenWord(result.words[k]));

  const finish = (r = result, baseSlots = slots) => {
    if (!reported) {
      setReported(true);
      setChecked(true);
      setScore({ correct: r.correct, total: r.total });
      setSlots(baseSlots);
      if (r.total > 0) {
        setWon(true);
        cue("done");
        react(JUMP, 620);
      }
      onDone(r.correct, r.total);
    }
  };
  const finishRef = useRef(finish);
  useEffect(() => {
    finishRef.current = finish;
  });
  useEffect(() => {
    if (result.done && !reported) finishRef.current();
  }, [result.done, reported]);

  /** Cập nhật các ô / từ đã xem; đúng hết thì tự tính là xong */
  const change = (nextSlots: string[], nextRevealed: Set<number>) => {
    const nextInput = nextSlots.join(" ");
    setSlots(nextSlots);
    setRevealed(nextRevealed);
    onDraft({ input: nextInput, revealed: [...nextRevealed] });
    const r = checkSlots(text, nextSlots, nextRevealed, level);
    const gain = onEarn?.(r.correct, r.total, nextInput, r.words.flatMap((w, k) => (w.state === "revealed" ? [k] : []))) ?? 0;
    if (gain > 0) {
      setGained((g) => g + gain);
      setLastGain(gain);
      setBrokeCombo(false);
      emitPoints({ delta: gain, earned: true });
    }
    setChecked(r.done);
    if (r.done) finish(r, nextSlots);
    return r;
  };
  /** Gõ vào ô đang chọn; từ gõ đúng → nhảy sang ô chưa xong kế tiếp */
  const type = (raw: string) => {
    if (result.done || !refWords.length) return;
    // Bàn phím ảo không báo phím Space qua keydown → nhận ra ở đây
    if (raw === `${slots[activeSlot]} `) return habitSpace() ? undefined : onTogglePlay();
    const value = raw.replace(/\s/g, "").replace(/^[^\p{L}\p{N}]+/u, ""); // dấu câu gõ theo thói quen ngay sau khi nhảy ô thì bỏ
    const next = [...slots];
    if (composing.current) {
      next[activeSlot] = value;
      return setSlots(next);
    }
    const at = slotForTyped(result.words, activeSlot, value);
    if (at !== activeSlot) {
      if (slots[activeSlot] && isOpenWord(result.words[activeSlot])) breakStreak();
      next[activeSlot] = "";
    }
    next[at] = value;
    const r = change(next, revealed);
    if (r.words[at].state === "correct") {
      setStuck(at);
      if (!r.done) {
        advancedAt.current = Date.now();
        cue("correct");
        react(HOP, 340);
      }
    }
    setActive(r.words[at].state === "correct" ? nextOpenSlot(r.words, at) : at);
  };
  const check = () => {
    setChecked(true);
    if (result.done) return finish();
    breakStreak();
    cue("wrong");
    react(NOPE, 460);
    setActive(nextOpenSlot(result.words, result.words.length - 1));
  };
  const submit = () => (result.done ? onNext() : check());
  /** Bấm xem các từ ks (bỏ qua từ đã gõ đúng / đã xem) → hiện từ, đứt chuỗi, từ đó không được Exp */
  const reveal = (ks: number[]) => {
    const fresh = ks.filter((k) => isOpenWord(result.words[k]));
    if (!fresh.length) return;
    breakStreak();
    const r = change(slots, new Set([...revealed, ...fresh]));
    if (!isOpenWord(r.words[activeSlot])) setActive(nextOpenSlot(r.words, activeSlot));
    onHint?.(fresh.length);
  };
  const revealAll = () => reveal(result.words.map((_, k) => k));
  const left = result.words.filter(isOpenWord).length;
  const scored = result.total - left; // số từ đã xong (đúng + đã xem)
  const shownScore = score ?? { correct: result.correct, total: result.total };
  // Xong câu: lời nhắn và màu thanh theo tỷ lệ đúng — điểm thấp thì khuyên nghe lại thay vì chúc mừng
  const ratio = shownScore.total ? shownScore.correct / shownScore.total : 1;
  const tier = dictationTier(shownScore.correct, shownScore.total);
  const tail = `${shownScore.correct}/${shownScore.total} từ${revealedCount ? ` · xem ${revealedCount} từ` : ""}`;
  // Kết quả nói (tách theo khoảng trắng) ↔ các ô từ (tách thêm ở gạch nối): gộp ô tới khi đủ từ → từ nói sai / bỏ sót gạch đỏ trên ô
  const said = speak?.check && "result" in speak.check && speak.check.result.heard ? speak.check.result.words : null;
  const speechBad = useMemo(() => {
    if (!said) return null;
    const nrm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    const list = said.filter((w) => nrm(w.word));
    const bad = new Set<number>();
    let j = 0;
    let acc = "";
    result.words.forEach((w, k) => {
      const cur = list[j];
      if (!cur) return;
      if (!cur.ok) bad.add(k);
      acc += nrm(w.text);
      if (acc.length >= nrm(cur.word).length) {
        j++;
        acc = "";
      }
    });
    return bad;
  }, [said, result.words]);
  const say = result.done
    ? shownScore.total === 0
      ? "Đã hiện sẵn tên riêng — bấm tiếp nhé!"
      : shownScore.correct === shownScore.total
        ? `${PRAISE[text.length % PRAISE.length]} ${shownScore.correct}/${shownScore.total} từ`
        : tier === "good"
          ? `Tốt lắm! Đúng ${tail}`
          : tier === "ok"
            ? `Khá rồi! Đúng ${tail}`
            : `Câu khó — đúng ${tail}. Nghe lại thêm lần nữa nhé.`
    : checked
      ? `Đúng ${result.correct}/${result.total} từ, cố lên!`
      : scored
        ? `Còn ${left} từ nữa!`
        : "Gõ những gì bạn nghe";

  return (
    <div data-dict={result.done ? "done" : checked ? "check" : "type"} className="relative flex flex-col gap-3">
      <p role="status" className="sr-only">
        {milestone ? `Combo ${milestone}!${onHint ? ` Mỗi từ đúng tiếp +${comboPoints(milestone)} Exp` : ""}` : ""}
      </p>
      <div className="flex flex-col gap-3">
        <div className="flex min-h-11 items-center gap-2">
          {/* Linh vật lật lại để nhìn và "nói" về phía bong bóng thoại */}
          <span ref={mascotRef} className={`relative -my-1.5 -ml-1 shrink-0 ${typing ? "hidden" : ""}`}>
            <Mascot animated className="size-14 -scale-x-100" />
            {won && (
              <span className="pt-burst left-1/2 top-1/2" aria-hidden>
                {SPARKS.map((p) => (
                  <span key={p.a} className="pt-spark" style={{ "--a": p.a, "--d": p.d, "--spark": p.c } as CSSProperties} />
                ))}
              </span>
            )}
          </span>
          <p role="status" className="dict-bubble ml-1 min-w-0 flex-1 px-3 py-1.5 text-sm leading-snug font-bold text-foreground">
            {say}
          </p>
          {streak >= 2 && (
            <span
              key={streak}
              title={`Chuỗi ${streak} từ đúng liên tiếp${onHint ? ` — từ đúng tiếp theo +${comboPoints(streak + 1)} Exp` : ""} (sai hoặc xem từ sẽ về 0)`}
              className={`dict-combo shrink-0 ${streak >= 10 ? "dict-combo-max" : streak >= 5 ? "dict-combo-hot" : ""} ${milestone ? "dict-combo-burst" : ""}`}
            >
              <Flame className="size-3.5 shrink-0" aria-hidden />
              {streak}
              {onHint && comboPoints(streak) > 1 && <span className="inline-flex items-center gap-0.5">· +{comboPoints(streak)}<ExpIcon className="size-3.5" /></span>}
            </span>
          )}
        </div>

        {/* Tiến độ câu */}
        <div className="progress h-2" aria-hidden>
          {/* Đang gõ: phần đã xong; xong câu: tỷ lệ đúng, đổi màu theo mức */}
          <div
            className="dict-progress h-full rounded-full"
            data-tier={result.done ? tier : undefined}
            style={{ width: `${result.done ? ratio * 100 : result.total ? (scored / result.total) * 100 : 0}%` }}
          />
        </div>

        {/* Ô từng từ: chưa gõ → gợi ý theo mức độ (đáp án ẩn), gõ tới đâu hiện trong ô tới đó; mắt phía trên ô để xem từ (tính là lỗi); xong → bấm để tra từ.
            mouseDown giữ focus ở ô nhập ẩn để gõ tiếp được ngay */}
        <div className="relative flex cursor-text flex-wrap gap-x-2 gap-y-4 pt-2" onClick={focusInput}>
          <input
            ref={inputRef}
            aria-label="Gõ từ đang chọn"
            lang="de"
            value={slots[activeSlot] ?? ""}
            readOnly={result.done}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => type(e.target.value)}
            onCompositionStart={() => (composing.current = true)}
            onCompositionEnd={(e) => {
              composing.current = false;
              type(e.currentTarget.value);
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return;
              const plain = !e.ctrlKey && !e.metaKey && !e.altKey;
              if (result.done && speak && plain && (e.key === "r" || e.key === "R")) {
                e.preventDefault(); // câu đã xong: R = ghi âm / dừng ghi
                speak.onToggle();
              } else if (result.done && speak && plain && (e.key === "p" || e.key === "P")) {
                e.preventDefault(); // P = nghe bản ghi
                if (speak.hasRec) speak.onPlay();
              } else if (e.key === "Enter" && e.shiftKey && !result.done) {
                e.preventDefault();
                reveal([activeSlot]); // Shift+Enter = xem từ ở ô đang gõ (như bấm mắt)
              } else if (e.key === "Enter") {
                e.preventDefault();
                submit();
              } else if (e.key === "Escape") {
                e.currentTarget.blur(); // thoát ô gõ (bàn phím / trình đọc màn hình không bị kẹt)
              } else if (e.key === "Tab" && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault(); // Tab / Shift+Tab = sang ô chưa xong kế tiếp / trước đó; Esc vẫn rời ô như bình thường
                moveSlot(nextOpenSlot(result.words, activeSlot, e.shiftKey ? -1 : 1));
              } else if (e.code === "Space" && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                if (e.shiftKey) onReplay(); // Shift+Space = nghe lại
                else if (!habitSpace()) onTogglePlay();
              } else if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && !e.ctrlKey && !e.metaKey && !e.altKey) {
                e.preventDefault();
                onSeek(e.key === "ArrowRight" ? 1 : -1);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (hasWrongTyped) breakStreak();
                onPrevSentence();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                if (hasWrongTyped) breakStreak();
                onNextSentence();
              } else if (e.key === "Backspace" && !slots[activeSlot] && activeSlot > 0) {
                // Ô trống → lùi về ô chưa xong gần nhất phía trước; bỏ qua ô đã gõ đúng / đã xem / hiện sẵn (xoá quá tay không làm hỏng từ đúng)
                e.preventDefault();
                for (let k = activeSlot - 1; k >= 0; k--) {
                  if (isOpenWord(result.words[k])) {
                    setActive(k);
                    break;
                  }
                }
              }
            }}
            className="absolute left-0 top-0 size-px text-base opacity-0"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
          />
          {result.words.map((w, k) => {
            const saidBad = result.done && !!speechBad?.has(k);
            const shown = w.state === "correct" || w.state === "revealed" || w.state === "given";
            const state: BoxState = shown || checked ? w.state : "hint";
            const isActive = k === activeSlot && !result.done;
            const typedNow = !!slots[k] && state === "hint";
            const box = `dict-box ${won ? "dict-win" : k === stuck ? "dict-stick" : ""} ${checked && !result.done && (w.state === "wrong" || w.state === "close") ? "shake" : ""}`;
            const boxAttrs = { "data-state": state, "data-typed": typedNow || undefined, "data-active": isActive || undefined, "data-said": saidBad ? "bad" : undefined };
            if (result.done && onWord)
              return (
                <button
                  key={k}
                  {...boxAttrs}
                  data-tap
                  className={`${box} cursor-pointer`}
                  style={{ "--i": k } as CSSProperties}
                  title={saidBad ? "Nói chưa đúng từ này · bấm để tra nghĩa" : "Tra nghĩa từ này"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onWord(w.text);
                  }}
                >
                  {w.text}
                </button>
              );
            if (w.state === "revealed" || w.state === "given" || result.done)
              return (
                <span key={k} {...boxAttrs} className={box}>
                  {w.text}
                </span>
              );
            const typed = slots[k];
            return (
              <span key={k} className="group relative max-w-full">
                <button
                  {...boxAttrs}
                  className={`${box} cursor-text`}
                  title={`Bấm để gõ vào ô này${checked && typed ? ` · Bạn gõ: ${typed}` : ""}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => moveSlot(k)}
                >
                  {w.state === "correct" ? w.text : typed || (isActive && focused ? "" : "\u00A0")}
                  {isActive && focused && <span className="ml-px inline-block h-4 w-0.5 translate-y-0.5 animate-pulse rounded-full bg-link motion-reduce:animate-none" />}
                </button>
                {w.state !== "correct" && (
                  <button
                    className={`dict-eye absolute -top-3.5 left-1/2 -translate-x-1/2 pointer-coarse:hidden ${isActive ? "" : "pointer-events-none opacity-0 group-hover:pointer-events-auto group-hover:opacity-100 focus-visible:pointer-events-auto focus-visible:opacity-100"}`}
                    title={`Xem từ này (${hintCost})`}
                    aria-label={`Xem từ này (${hintCost})`}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => reveal([k])}
                  >
                    <Eye className="size-3" />
                  </button>
                )}
              </span>
            );
          })}
        </div>
      </div>
      {result.done && translation && <p className="text-[15px] leading-relaxed text-muted">{translation}</p>}
      {/* Chép xong → luyện nói ngay câu này: nghe lại, ghi âm nói theo, nghe bản ghi để so */}
      {result.done && speak && (
        <div className="dict-speak surface flex flex-wrap items-center gap-2 p-2.5 sm:gap-3" data-rec={speak.recording || undefined}>
          <p className="min-w-0 flex-1 basis-44 text-sm leading-snug text-muted">
            <b className="text-foreground">Luyện nói</b>
            {speak.passed ? (
              <span className="ml-1.5 font-bold text-ok-text">✓ Đạt</span>
            ) : speak.passed === false ? (
              <> — không bắt buộc. Muốn luyện thêm thì ghi âm nói theo câu này.</>
            ) : (
              <> — nghe lại rồi ghi âm, nói theo câu này.</>
            )}
          </p>
          <div className="flex shrink-0 items-center gap-2 max-sm:w-full">
            <Button
              variant={speak.recording ? "recording" : speak.hasRec ? undefined : "record"}
              className="max-sm:flex-1"
              onMouseDown={keepFocus}
              onClick={speak.onToggle}
              title={speak.recording ? "Dừng ghi (R)" : "Ghi âm nói theo (R)"}
            >
              {speak.recording ? <Square className="size-5" /> : <Mic className="size-5" />}
              {speak.recording ? "Dừng ghi" : speak.hasRec ? "Ghi lại" : "Ghi âm"}
            </Button>
            <IconButton
              className="shrink-0"
              disabled={!speak.hasRec}
              onMouseDown={keepFocus}
              onClick={speak.onPlay}
              title="Nghe bản ghi (P)"
              aria-label="Nghe bản ghi"
            >
              <Volume2 className="size-5" />
            </IconButton>
          </div>
          {speak.check && <SpeakResult check={speak.check} target={text} />}
        </div>
      )}
      <p className="text-xs text-muted">
        {gained > 0 && (
          <span className="badge badge-gem mr-1.5">
            <ExpIcon className="size-3.5" /> +{gained} Exp{lastGain > 1 ? ` (combo +${lastGain})` : ""}
          </span>
        )}
        {brokeCombo && streak === 0 && (
          <span className="badge badge-muted mr-1.5">Đứt chuỗi đúng</span>
        )}
        {checked
          ? result.done
            ? [onWord && "Bấm vào từ để tra nghĩa.", speak && !touch && "R ghi âm · P nghe bản ghi · Enter sang câu tiếp."].filter(Boolean).join(" ")
            : "Sửa lại các ô đỏ / vàng rồi Enter để kiểm tra lại."
          : touch
            ? `Gõ đúng tự sang ô sau (ae/oe/ue/ss thay ä/ö/ü/ß cũng được). Bấm ô để đổi ô, "Xem từ" để hiện từ đang chọn (${hintCost}).`
            : `Gõ đúng tự sang ô sau (ae/oe/ue/ss thay ä/ö/ü/ß cũng được). Tab / Shift+Tab để đổi ô, ← → tua ±1 giây, ↑ ↓ để đổi câu, Space phát / dừng, Shift+Space nghe lại, Esc thoát ô, bấm mắt hoặc Shift+Enter để xem từ (${hintCost}).`}
      </p>

      {/* Nút chính (Kiểm tra / Câu tiếp theo) đứng trước và rộng hơn; "Hiện tất cả" (bỏ cuộc) chỉ là nút phụ cạnh bên
          — cùng một hàng để "Kiểm tra" không bị đẩy xuống dưới màn hình */}
      {typing && <div className="h-20" aria-hidden />}
      <div
        className={`flex gap-2 sm:gap-3 ${result.done ? "pointer-fine:hidden" : ""} ${typing ? "dict-dock fixed inset-x-0 z-40 px-3 py-2.5" : ""}`}
        style={typing ? { bottom: kbInset } : undefined}
      >
        {/* Cảm ứng, đang gõ: Enter trên bàn phím đã là "Kiểm tra" → nút chính thành "Nghe lại" cho dễ bấm */}
        {/* Đã chấm: vẫn giữ nút nghe lại (icon) để so với câu vừa chép — hàng Phát/Nghe lại phía trên ẩn trên điện thoại */}
        {result.done && (
          <Button
            size="lg"
            className="size-12 shrink-0 p-0 pointer-fine:hidden"
            onClick={onReplay}
            title="Nghe lại câu"
            aria-label="Nghe lại câu"
          >
            <RotateCcw className="size-5" />
          </Button>
        )}
        {!result.done && (
          <Button
            variant="primary"
            size="lg"
            className="min-w-0 flex-[1.4] whitespace-nowrap max-sm:gap-1.5 max-sm:px-2.5 pointer-fine:hidden"
            onMouseDown={keepFocus}
            onClick={() => {
              onReplay();
              focusInput();
            }}
          >
            <RotateCcw className="size-4" /> Nghe lại
          </Button>
        )}
        {/* Xong câu: màn có chuột chuyển câu bằng nút "Câu tiếp" dưới video (hoặc Enter); cảm ứng (hàng dưới video ẩn) giữ nút ở đây */}
        <Button
          variant="primary"
          size="lg"
          className={`flex-[2] ${result.done ? "pointer-fine:hidden" : "pointer-coarse:hidden"}`}
          onMouseDown={keepFocus}
          onClick={submit}
          disabled={result.done && !hasNext}
        >
          {result.done ? (
            <>
              Câu tiếp theo <ChevronRight className="size-5" />
            </>
          ) : (
            "Kiểm tra"
          )}
        </Button>
        {!result.done && (
          <>
          {/* Cảm ứng: mắt trên từng ô quá nhỏ và sát ô gõ (dễ bấm nhầm mất Exp của từ) → nút riêng xem từ đang chọn */}
          <Button size="lg" className="min-w-0 flex-1 whitespace-nowrap max-sm:gap-1.5 max-sm:px-2.5 pointer-fine:hidden" onMouseDown={keepFocus} onClick={() => reveal([activeSlot])} title={`Xem từ đang chọn (${hintCost})`}>
            <Eye className="size-4" /> Xem từ
          </Button>
          <Button size="lg" className="flex-1 whitespace-nowrap pointer-coarse:hidden" onMouseDown={keepFocus} onClick={revealAll} title={`Hiện cả câu (mỗi từ chưa gõ đúng: ${hintCost})`}>
            <Eye className="size-4" /> Hiện tất cả
          </Button>
          <Button
            size="lg"
            className="min-w-0 flex-1 whitespace-nowrap max-sm:gap-1 max-sm:px-2.5 pointer-fine:hidden"
            onMouseDown={keepFocus}
            onClick={() => {
              if (hasWrongTyped) breakStreak();
              onNextSentence();
            }}
            disabled={!hasNext}
          >
            Câu sau <ChevronRight className="size-5" />
          </Button>
          </>
        )}
      </div>
    </div>
  );
}

/** Kết quả chấm nói: "Nói đúng c/n từ" (cùng kiểu điểm viết) — "Bạn nói" để so với câu gốc (từ không khớp tô đỏ), kèm các từ máy không nghe thấy */
export function SpeakResult({ check, target }: { check: SpeakCheck; target: string }) {
  if ("loading" in check) return <p className="w-full text-sm text-muted">Đang nghe lại bạn nói…</p>;
  if ("error" in check) return <p className="w-full text-sm text-muted">⚠ {check.error}</p>;
  const { score, words, heard } = check.result;
  if (!heard) return <p className="w-full text-sm font-bold text-red-400">Không nghe ra câu nào, thử nói to và rõ hơn</p>;
  const counted = words.filter((w) => /[\p{L}\p{N}]/u.test(w.word));
  const right = counted.filter((w) => w.ok).length;
  const pass = speechPassed(check.result);
  const missed = missedWords(check.result);
  return (
    <div className="flex w-full flex-col gap-1 text-sm">
      <p>
        <b className={`tabular-nums ${pass ? "text-ok-text" : score >= 60 ? "text-amber" : "text-red-400"}`}>
          Nói đúng {right}/{counted.length} từ
        </b>
        <span className="text-muted">
          {pass ? "" : score >= SPEAK_PASS_SCORE ? " · thiếu từ phủ định nên câu đổi nghĩa, nói lại nhé" : ` · chưa đạt ${SPEAK_PASS_SCORE}%, nói lại nhé`}
        </span>
      </p>
      <p className="text-muted">
        Bạn nói:{" "}
        {liveMatch(target, heard).words.map((w, k) => (
          <span key={k} className={w.ok || !missed.length ? "text-foreground" : "font-bold text-red-400"}>
            {w.word}{" "}
          </span>
        ))}
      </p>
      {missed.length > 0 && <p className="text-muted">Máy chưa nghe thấy: <b className="text-foreground">{missed.join(", ")}</b></p>}
    </div>
  );
}
