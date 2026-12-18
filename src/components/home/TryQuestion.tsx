"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, RotateCcw, X } from "lucide-react";
import Mascot from "@/components/Mascot";
import { buttonVariants } from "@/components/ui/Button";
import type { TeaserQ } from "@/lib/lid";

/**
 * Trang chủ (khách): trả lời thử 1 câu Leben in Deutschland thật, có tiếng Việt và giải thích.
 * Không lưu gì; trả lời xong mời làm tiếp ở khu LiD. Linh vật vui khi đúng, buồn khi sai.
 */
export default function TryQuestion({ questions }: { questions: TeaserQ[] }) {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState({ ok: 0, done: 0 });
  const q = questions[i % questions.length];
  if (!q) return null;

  const answered = picked !== null;
  const right = picked === q.answer;
  const last = i >= questions.length - 1;

  const pick = (key: string) => {
    if (answered) return;
    setPicked(key);
    setScore((s) => ({
      ok: s.ok + (key === q.answer ? 1 : 0),
      done: s.done + 1,
    }));
  };
  const next = () => {
    setPicked(null);
    setI((n) => n + 1);
  };

  const mood = !answered ? "" : right ? "mascot-wow" : "mascot-sad";

  return (
    <section aria-labelledby="sec-try" className="card flex flex-col gap-5 p-5 sm:p-8">
      <div className="flex items-center gap-3 sm:gap-4">
        <Mascot animated key={`${q.id}-${picked ?? ""}`} className={`size-14 sm:size-16 ${mood}`} />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 id="sec-try" className="section-title">
            Thử một câu thi thật
          </h2>
          <p className="text-sm text-muted">
            Leben in Deutschland · {q.label}
            {score.done > 0 && (
              <span className="tabular-nums">
                {" "}
                · đúng {score.ok}/{score.done}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <p lang="de" className="text-lg leading-snug font-bold sm:text-xl">
          {q.q}
        </p>
        <p className="text-[0.9375rem] leading-relaxed text-muted">{q.qVi}</p>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2">
        {q.options.map((o, n) => {
          const state = !answered ? undefined : o.key === q.answer ? "correct" : o.key === picked ? "wrong" : "idle";
          return (
            <button key={o.key} type="button" className="quiz-option" data-state={state} disabled={answered} onClick={() => pick(o.key)}>
              <span className="quiz-mark rounded-lg" data-tick={state === "correct" ? "on" : state === "wrong" ? "bad" : undefined}>
                {state === "correct" ? <Check className="size-4" strokeWidth={3} /> : state === "wrong" ? <X className="size-4" strokeWidth={3} /> : n + 1}
              </span>
              <span className="flex min-w-0 flex-col">
                <span lang="de" className="font-semibold">
                  {o.text}
                </span>
                {o.textVi !== o.text && <span className="text-sm text-muted">{o.textVi}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="rise-in flex flex-col gap-4" aria-live="polite">
          <p className="surface text-[0.9375rem] leading-relaxed">
            <b className={right ? "text-ok-text" : "text-red-dark"}>{right ? "Chính xác!" : "Chưa đúng."}</b> {q.explainVi}
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/leben-in-deutschland" className={buttonVariants({ variant: "primary" })}>
              Ôn đủ 310 câu <ArrowRight className="size-4" aria-hidden />
            </Link>
            {!last && (
              <button type="button" onClick={next} className={buttonVariants({ variant: "ghost" })}>
                <RotateCcw className="size-4" aria-hidden /> Câu khác
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
