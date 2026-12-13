"use client";

import { useRef, useState, type FormEvent } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, CheckCircle2, RotateCcw } from "lucide-react";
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
    <div className="flex flex-col gap-2.5">
      {ex.options.map((opt, i) => {
        const right = i === ex.answer;
        const style = !answered
          ? "cursor-pointer border-line bg-card text-foreground hover:border-accent"
          : right
            ? "border-ok/50 bg-ok-soft text-ok-text font-semibold"
            : answer === i
              ? "border-red/50 bg-red-soft text-red-400"
              : "border-line bg-card text-muted";
        return (
          <button
            key={i}
            type="button"
            disabled={answered}
            onClick={() => onAnswer(i)}
            className={`flex min-h-13 items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-left text-base transition-colors ${style}`}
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
          className="h-13 min-w-0 flex-1 rounded-xl border border-line bg-card px-4 text-base text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <Button type="submit" variant="primary" disabled={!text.trim()} className="min-h-13 px-5">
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
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-xl bg-card-2 text-base font-semibold text-foreground hover:bg-accent-soft"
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
  const chip = "inline-flex min-h-11 items-center cursor-pointer rounded-xl border px-3.5 py-2 text-base font-medium transition-colors";

  return (
    <div className="flex flex-col gap-3">
      <div
        lang="de"
        role="group"
        aria-label="Câu đang xếp"
        className="flex min-h-15 flex-wrap items-center gap-2 rounded-2xl bg-card-2 p-2.5"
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
          variant="primary"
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

/** Lời chấm + đáp án + giải thích của một câu đã trả lời */
function Feedback({ ex, answer }: { ex: GrammarExercise; answer: GrammarAnswer }) {
  const ok = gradeExercise(ex, answer);
  return (
    <div className={`flex flex-col gap-1 rounded-2xl px-5 py-4 text-[0.9375rem] leading-relaxed ${ok ? "bg-ok-soft" : "bg-gold-soft"}`}>
      <p className={`font-bold ${ok ? "text-ok-text" : "text-amber"}`}>{ok ? "Chính xác!" : "Chưa đúng"}</p>
      {ex.type !== "choice" && (
        <p className="text-foreground">
          Đáp án:{" "}
          <span lang="de" className="font-semibold">
            {ok && ex.type === "order" ? `${answer}${ex.end}` : rightAnswer(ex)}
          </span>
          {!ok && typeof answer === "string" && answer && (
            <span className="text-muted">
              {" "}
              (bạn trả lời: <span lang="de">{answer}</span>)
            </span>
          )}
        </p>
      )}
      <p className="text-foreground">
        <GrammarText text={ex.explanation} />
      </p>
    </div>
  );
}

type Save = { state: "saving" } | { state: "error"; message: string } | ({ state: "ok" } & GrammarSubmitResult);

/** Bài tập cuối bài: mỗi lần hiện một câu, trả lời xong chấm ngay; xong câu cuối thì tự nộp, màn kết quả liệt kê các câu sai. Đạt ≥ 80% → bài tự tính là đã xong + Exp (lần đầu). */
export default function GrammarExercises({ slug, exercises, titles }: { slug: string; exercises: GrammarExercise[]; titles: Record<string, string> }) {
  const { signedIn, doneSlugs, best, submitQuiz } = useGrammarDone();
  const pathname = usePathname();
  const [answers, setAnswers] = useState<Record<number, GrammarAnswer>>({});
  const [current, setCurrent] = useState(0); // câu đang hiện; = total là màn kết quả
  const [round, setRound] = useState(0); // làm lại → các ô nhập bắt đầu lại từ đầu
  const [save, setSave] = useState<Save | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const prompt = useRef<HTMLParagraphElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

  if (!exercises.length) return null;

  const total = exercises.length;
  const countRight = (a: Record<number, GrammarAnswer>) => exercises.filter((ex, i) => a[i] !== undefined && gradeExercise(ex, a[i])).length;
  const correct = countRight(answers);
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
    requestAnimationFrame(() => nextButton.current?.focus({ preventScroll: true })); // Enter lần nữa là sang câu sau
    const last = Object.keys(all).length === total;
    cue(last && isGrammarPass(countRight(all), total) ? "done" : gradeExercise(exercises[i], a) ? "correct" : "wrong");
    if (last) void submit(all);
  };

  const goNext = () => {
    setCurrent((c) => c + 1);
    requestAnimationFrame(() => {
      prompt.current?.focus({ preventScroll: true });
      prompt.current?.scrollIntoView({ block: "nearest" });
    });
  };

  const restart = () => {
    setAnswers({});
    setCurrent(0);
    setSave(null);
    setRound((r) => r + 1);
    heading.current?.scrollIntoView({ block: "start" });
    heading.current?.focus({ preventScroll: true });
  };

  const nextSlug = nextInRoadmap(new Set(doneSlugs), slug);
  const bestRun = best[slug];
  const ex = exercises[current];
  const given = answers[current];
  const wrong = exercises.flatMap((e, i) => (answers[i] !== undefined && !gradeExercise(e, answers[i]) ? [{ e, i, a: answers[i] }] : []));

  return (
    <section id="bai-tap-nhanh" className="flex scroll-mt-20 flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 ref={heading} tabIndex={-1} className="scroll-mt-20 font-display text-xl leading-snug font-bold tracking-[-0.025em] text-foreground outline-none sm:text-2xl">
          Bài tập
        </h2>
        <p className="text-[0.9375rem] leading-relaxed text-muted">
          Đúng từ {need}/{total} câu là xong bài{signedIn ? ", lần đạt đầu tiên được cộng Exp" : ""}.
          {bestRun && ` Lượt tốt nhất của bạn: ${bestRun.correct}/${bestRun.total}.`}
        </p>
      </div>

      <div className="card flex flex-col gap-6 p-5 sm:p-8">
        {ex ? (
          <>
            <div className="flex items-center gap-4">
              <div className="progress h-2 flex-1" aria-hidden>
                <div className="progress-bar" style={{ width: `${((current + (given !== undefined ? 1 : 0)) / total) * 100}%` }} />
              </div>
              <span className="shrink-0 text-sm font-semibold text-muted tabular-nums">
                Câu {current + 1}/{total}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-sm text-muted">{TYPE_LABEL[ex.type]}</span>
              <p ref={prompt} tabIndex={-1} className="scroll-mt-24 text-lg leading-relaxed font-bold text-foreground outline-none sm:text-xl">
                <GrammarText text={ex.question} />
              </p>
            </div>

            <div key={`${round}-${current}`}>
              {ex.type === "choice" ? (
                <ChoiceInput ex={ex} answer={given} onAnswer={(a) => answer(current, a)} />
              ) : given !== undefined ? null : ex.type === "fill" ? (
                <FillInput label={`Câu ${current + 1}: từ còn thiếu`} onAnswer={(a) => answer(current, a)} />
              ) : (
                <OrderInput ex={ex} onAnswer={(a) => answer(current, a)} />
              )}
            </div>

            <div role="status" className="empty:hidden">
              {given !== undefined && <Feedback ex={ex} answer={given} />}
            </div>

            {given !== undefined && (
              <Button ref={nextButton} variant="primary" size="lg" onClick={goNext} className="self-start max-sm:w-full">
                {current + 1 === total ? "Xem kết quả" : "Câu tiếp theo"} <ArrowRight className="size-4" aria-hidden />
              </Button>
            )}
          </>
        ) : (
          <>
            <div className="flex flex-col gap-1">
              <p ref={prompt} tabIndex={-1} className="scroll-mt-24 font-display text-2xl leading-snug font-extrabold tracking-[-0.03em] text-foreground outline-none">
                {passed ? `Đạt rồi! Đúng ${correct}/${total} câu` : `Đúng ${correct}/${total} câu, cần ${need} câu để đạt`}
              </p>
              <p role="status" className="text-[0.9375rem] leading-relaxed text-muted">
                {save?.state === "saving" && "Đang lưu kết quả…"}
                {save?.state === "error" && `Chưa lưu được kết quả: ${save.message}.`}
                {save?.state === "ok" && save.saved && (
                  <>
                    {passed ? "Bài này đã được tính là học xong." : "Xem lại các câu sai rồi thử thêm lượt nữa."}
                    {save.gain > 0 && <strong className="text-gem"> +{save.gain} Exp</strong>}
                  </>
                )}
                {save?.state === "ok" &&
                  !save.saved &&
                  (passed
                    ? "Bài đã được đánh dấu xong trên máy này. Đăng nhập để giữ tiến độ trên mọi máy và nhận Exp từ các bài sau."
                    : "Xem lại các câu sai rồi thử thêm lượt nữa.")}
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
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

            {wrong.length > 0 && (
              <div className="flex flex-col gap-1 border-t border-line pt-5">
                <h3 className="text-base font-bold text-foreground">Câu cần xem lại</h3>
                <ul className="divide-y divide-line">
                  {wrong.map(({ e, i, a }) => (
                    <li key={i} className="flex flex-col gap-1 py-3.5 text-[0.9375rem] leading-relaxed">
                      <p className="font-semibold text-foreground">
                        <GrammarText text={e.question} />
                      </p>
                      <p lang="de" className="font-semibold text-ok-text">
                        {e.type === "choice" ? <GrammarText text={e.options[e.answer]} /> : rightAnswer(e)}
                      </p>
                      {(e.type === "choice" || a) && (
                        <p className="text-muted">
                          Bạn trả lời: <span lang="de">{e.type === "choice" ? <GrammarText text={e.options[Number(a)]} /> : a}</span>
                        </p>
                      )}
                      <p className="text-muted">
                        <GrammarText text={e.explanation} />
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
