"use client";

import { useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, CheckCircle2, CircleX, RotateCcw } from "lucide-react";
import type { GrammarExercise } from "@/content/grammar/types";
import { nextInRoadmap } from "@/content/grammar/roadmap";
import { LoginLink } from "@/components/auth/LoginDialog";
import { GrammarText } from "@/components/grammar/GrammarText";
import { Button, ButtonLink, buttonVariants } from "@/components/ui/Button";
import { cue } from "@/lib/cues";
import { GRAMMAR_PASS_PERCENT, gradeExercise, isGrammarPass, rightAnswer, type GrammarAnswer } from "@/lib/grammar-grade";
import { useGrammarDone, type GrammarSubmitResult } from "@/lib/grammar-progress";

const TYPE_LABEL: Record<GrammarExercise["type"], string> = { choice: "Chọn đáp án", fill: "Điền từ", order: "Sắp xếp câu" };
const UMLAUTS = ["ä", "ö", "ü", "ß"];

/** Xáo các mảnh câu cố định theo nội dung (server và trình duyệt ra cùng thứ tự), không bao giờ trùng câu đúng */
function shuffled(words: string[]): number[] {
  let seed = [...words.join("|")].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 11);
  const order = words.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    const j = (seed >>> 8) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.every((n, i) => n === i) ? order.reverse() : order;
}

function ChoiceInput({ ex, answer, onAnswer }: { ex: Extract<GrammarExercise, { type: "choice" }>; answer: GrammarAnswer | undefined; onAnswer: (a: number) => void }) {
  const answered = answer !== undefined;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {ex.options.map((opt, i) => {
        const right = i === ex.answer;
        const style = !answered
          ? "border-line bg-sidebar text-foreground hover:border-line-strong hover:bg-surface"
          : right
            ? "border-ok/50 bg-ok-soft text-ok-text font-semibold"
            : answer === i
              ? "border-red/50 bg-red-soft text-red-400"
              : "border-line/60 bg-sidebar/50 text-muted opacity-70";
        return (
          <button
            key={i}
            type="button"
            disabled={answered}
            onClick={() => onAnswer(i)}
            className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-colors ${style}`}
          >
            <span>
              <GrammarText text={opt} />
            </span>
            {answered && right && <CheckCircle2 className="size-4 shrink-0 text-ok-text" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

function FillInput({ label, onAnswer }: { label: string; onAnswer: (a: string) => void }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const insert = (ch: string) => {
    const el = input.current;
    const from = el?.selectionStart ?? text.length;
    const to = el?.selectionEnd ?? text.length;
    setText(text.slice(0, from) + ch + text.slice(to));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(from + 1, from + 1);
    });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (text.trim()) onAnswer(text.trim());
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <div className="flex gap-2">
        <input
          ref={input}
          lang="de"
          value={text}
          onChange={(e) => setText(e.target.value)}
          aria-label={label}
          placeholder="Gõ từ còn thiếu"
          maxLength={60}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-sidebar px-3.5 text-base text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <Button type="submit" variant="soft" disabled={!text.trim()} className="min-h-11">
          Kiểm tra
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {UMLAUTS.map((ch) => (
          <button
            key={ch}
            type="button"
            onClick={() => insert(ch)}
            aria-label={`Chèn chữ ${ch}`}
            className="inline-flex size-11 items-center justify-center rounded-lg border border-line bg-card text-base font-semibold text-foreground hover:border-line-strong"
          >
            {ch}
          </button>
        ))}
        <SkipButton onSkip={() => onAnswer("")} />
      </div>
    </form>
  );
}

function OrderInput({ ex, onAnswer }: { ex: Extract<GrammarExercise, { type: "order" }>; onAnswer: (a: string) => void }) {
  const [order] = useState(() => shuffled(ex.words));
  const [picked, setPicked] = useState<number[]>([]);
  const chip = "inline-flex min-h-11 items-center rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors";

  return (
    <div className="flex flex-col gap-3">
      <div
        lang="de"
        role="group"
        aria-label="Câu đang xếp"
        className="flex min-h-15 flex-wrap items-center gap-2 rounded-xl border border-dashed border-line-strong bg-sidebar p-2"
      >
        {picked.length === 0 && (
          <span lang="vi" className="px-1.5 text-sm text-muted">
            Bấm các mảnh bên dưới theo đúng thứ tự
          </span>
        )}
        {picked.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setPicked(picked.filter((x) => x !== n))}
            aria-label={`Bỏ „${ex.words[n]}“ ra khỏi câu`}
            className={`${chip} border-accent/45 bg-accent-soft text-accent-text`}
          >
            {ex.words[n]}
          </button>
        ))}
        {picked.length === ex.words.length && <span className="text-base font-bold text-foreground">{ex.end}</span>}
      </div>
      <div lang="de" className="flex flex-wrap gap-2">
        {order.map((n) => (
          <button
            key={n}
            type="button"
            disabled={picked.includes(n)}
            onClick={() => setPicked([...picked, n])}
            className={`${chip} border-line bg-card text-foreground hover:border-line-strong disabled:opacity-30`}
          >
            {ex.words[n]}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="soft"
          className="min-h-11"
          disabled={picked.length !== ex.words.length}
          onClick={() => onAnswer(picked.map((n) => ex.words[n]).join(" "))}
        >
          Kiểm tra
        </Button>
        <SkipButton onSkip={() => onAnswer("")} />
      </div>
    </div>
  );
}

function SkipButton({ onSkip }: { onSkip: () => void }) {
  return (
    <Button variant="ghost" onClick={onSkip} className="min-h-11 text-muted">
      Xem đáp án
    </Button>
  );
}

function ExerciseCard({ ex, n, answer, onAnswer }: { ex: GrammarExercise; n: number; answer: GrammarAnswer | undefined; onAnswer: (a: GrammarAnswer) => void }) {
  const answered = answer !== undefined;
  const ok = answered && gradeExercise(ex, answer);
  return (
    <li className="card flex flex-col gap-3 p-4 sm:p-5">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-line bg-sidebar font-mono text-xs font-bold text-accent-text">
          {n}
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-xs text-muted">{TYPE_LABEL[ex.type]}</span>
          <p className="text-sm leading-relaxed font-semibold text-foreground sm:text-[0.9375rem]">
            <GrammarText text={ex.question} />
          </p>
        </div>
      </div>

      {ex.type === "choice" ? (
        <ChoiceInput ex={ex} answer={answer} onAnswer={onAnswer} />
      ) : answered ? (
        <div className="flex flex-col gap-1 text-sm">
          {!ok && typeof answer === "string" && answer && (
            <p className="text-red-400">
              Bạn trả lời: <span lang="de">{answer}</span>
            </p>
          )}
          <p className="font-semibold text-ok-text">
            Đáp án: <span lang="de">{ok && ex.type === "order" ? `${answer}${ex.end}` : rightAnswer(ex)}</span>
          </p>
        </div>
      ) : ex.type === "fill" ? (
        <FillInput label={`Câu ${n}: từ còn thiếu`} onAnswer={onAnswer} />
      ) : (
        <OrderInput ex={ex} onAnswer={onAnswer} />
      )}

      <div role="status">
        {answered && (
          <p
            className={`rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed text-foreground sm:text-sm ${
              ok ? "border-ok/30 bg-ok-soft/45" : "border-gold/35 bg-gold-soft/50"
            }`}
          >
            <strong className={ok ? "text-ok-text" : "text-amber"}>{ok ? "Chính xác! " : "Giải thích: "}</strong>
            <GrammarText text={ex.explanation} />
          </p>
        )}
      </div>
    </li>
  );
}

type Save = { state: "saving" } | { state: "error"; message: string } | ({ state: "ok" } & GrammarSubmitResult);

/** Bài tập cuối bài: trả lời câu nào chấm câu đó; xong câu cuối thì tự nộp. Đạt ≥ 80% → bài tự tính là đã xong + Exp (lần đầu). */
export default function GrammarExercises({ slug, exercises, titles }: { slug: string; exercises: GrammarExercise[]; titles: Record<string, string> }) {
  const { signedIn, doneSlugs, best, submitQuiz } = useGrammarDone();
  const pathname = usePathname();
  const [answers, setAnswers] = useState<Record<number, GrammarAnswer>>({});
  const [round, setRound] = useState(0); // làm lại → các ô nhập bắt đầu lại từ đầu
  const [save, setSave] = useState<Save | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  if (!exercises.length) return null;

  const total = exercises.length;
  const countRight = (a: Record<number, GrammarAnswer>) => exercises.filter((ex, i) => a[i] !== undefined && gradeExercise(ex, a[i])).length;
  const answered = Object.keys(answers).length;
  const correct = countRight(answers);
  const finished = answered === total;
  const passed = isGrammarPass(correct, total);
  const need = Math.ceil((total * GRAMMAR_PASS_PERCENT) / 100);

  const submit = async (all: Record<number, GrammarAnswer>) => {
    setSave({ state: "saving" });
    try {
      const r = await submitQuiz(slug, exercises.map((_, i) => all[i] ?? null), isGrammarPass(countRight(all), total));
      setSave({ state: "ok", ...r });
    } catch (e) {
      setSave({ state: "error", message: e instanceof Error ? e.message : "Chưa lưu được kết quả" });
    }
  };

  const answer = (i: number, a: GrammarAnswer) => {
    if (answers[i] !== undefined) return;
    const all = { ...answers, [i]: a };
    setAnswers(all);
    const last = Object.keys(all).length === total;
    cue(last && isGrammarPass(countRight(all), total) ? "done" : gradeExercise(exercises[i], a) ? "correct" : "wrong");
    if (last) void submit(all);
  };

  const restart = () => {
    setAnswers({});
    setSave(null);
    setRound((r) => r + 1);
    heading.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  };

  const nextSlug = nextInRoadmap(new Set(doneSlugs), slug);
  const bestRun = best[slug];

  return (
    <section id="bai-tap-nhanh" className="scroll-mt-24 flex flex-col gap-4">
      <div className="flex flex-col gap-2 border-b border-line pb-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 ref={heading} tabIndex={-1} className="scroll-mt-24 text-lg font-bold text-foreground outline-none sm:text-xl">
            Bài tập
          </h2>
          <span className="text-xs font-semibold text-muted tabular-nums">
            {answered > 0 ? `Đã làm ${answered}/${total} · đúng ${correct}` : bestRun ? `Lượt tốt nhất: ${bestRun.correct}/${bestRun.total}` : `${total} câu`}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-muted sm:text-sm">
          Đúng từ {need}/{total} câu thì bài tự được tính là đã học xong
          {signedIn ? ", lần đạt đầu tiên được cộng Exp." : "."}
        </p>
      </div>

      <ol className="flex flex-col gap-4">
        {exercises.map((ex, i) => (
          <ExerciseCard key={`${round}-${i}`} ex={ex} n={i + 1} answer={answers[i]} onAnswer={(a) => answer(i, a)} />
        ))}
      </ol>

      <div role="status">
        {finished && (
          <div className={`flex flex-col gap-3 rounded-xl border p-4 sm:p-5 ${passed ? "border-ok/35 bg-ok-soft/40" : "border-gold/35 bg-gold-soft/50"}`}>
            <div className="flex items-start gap-2.5">
              {passed ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok-text" aria-hidden />
              ) : (
                <CircleX className="mt-0.5 size-5 shrink-0 text-amber" aria-hidden />
              )}
              <div className="flex flex-col gap-1">
                <p className="text-base font-bold text-foreground">
                  {passed ? `Đạt rồi! Đúng ${correct}/${total} câu` : `Đúng ${correct}/${total} câu, cần ${need} câu để đạt`}
                </p>
                <p className="text-sm text-muted">
                  {save?.state === "saving" && "Đang lưu kết quả…"}
                  {save?.state === "error" && `Chưa lưu được kết quả: ${save.message}.`}
                  {save?.state === "ok" && save.saved && (
                    <>
                      {passed ? "Bài này đã được tính là học xong." : "Xem lại phần giải thích rồi thử thêm lượt nữa."}
                      {save.gain > 0 && <strong className="text-gem"> +{save.gain} Exp</strong>}
                    </>
                  )}
                  {save?.state === "ok" &&
                    !save.saved &&
                    (passed
                      ? "Bài đã được đánh dấu xong trên máy này. Đăng nhập để giữ tiến độ trên mọi máy và nhận Exp từ các bài sau."
                      : "Xem lại phần giải thích rồi thử thêm lượt nữa.")}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {save?.state === "error" && (
                <Button variant="primary" onClick={() => void submit(answers)}>
                  Lưu lại
                </Button>
              )}
              {passed && nextSlug && (
                <ButtonLink href={`/ngu-phap/${nextSlug}`} variant="primary" className="max-w-full min-w-0">
                  <span className="min-w-0 truncate">Học tiếp: {titles[nextSlug]}</span>
                  <ArrowRight className="size-4 shrink-0" aria-hidden />
                </ButtonLink>
              )}
              <Button variant={passed || save?.state === "error" ? "default" : "primary"} onClick={restart} disabled={save?.state === "saving"}>
                <RotateCcw className="size-4" aria-hidden /> Làm lại
              </Button>
              {passed && save?.state === "ok" && !save.saved && (
                <LoginLink href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonVariants({ variant: "soft" })}>
                  Đăng nhập
                </LoginLink>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
