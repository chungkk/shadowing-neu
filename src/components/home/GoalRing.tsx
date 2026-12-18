"use client";

import { useState, useTransition } from "react";
import { updateDailyGoal } from "@/app/(app)/account-actions";

const R = 22;
const C = 2 * Math.PI * R;

/** Vòng mục tiêu Exp hôm nay trong khối "Hôm nay"; bấm "Đổi" để chọn 20 / 50 / 100 Exp */
export default function GoalRing({ today, goal, goals }: { today: number; goal: number; goals: readonly number[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const done = Math.max(0, today);
  const ratio = Math.min(1, done / goal);
  const reached = done >= goal;

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-[var(--card)] py-2 pr-3 pl-2">
      <svg viewBox="0 0 56 56" className="size-14 shrink-0 -rotate-90" aria-hidden>
        <circle cx="28" cy="28" r={R} fill="none" stroke="var(--card-2)" strokeWidth="6" />
        <circle
          cx="28"
          cy="28"
          r={R}
          fill="none"
          stroke="var(--band-accent)"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={C}
          strokeDashoffset={C * (1 - ratio)}
          className="transition-[stroke-dashoffset] duration-700 ease-out motion-reduce:transition-none"
        />
      </svg>
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-semibold tabular-nums">{reached ? "Đạt mục tiêu hôm nay!" : `${done}/${goal} Exp hôm nay`}</span>
        {open ? (
          <span className="flex flex-wrap items-center gap-1.5 pt-1" role="group" aria-label="Mục tiêu mỗi ngày">
            {goals.map((g) => (
              <button
                key={g}
                type="button"
                disabled={pending}
                aria-pressed={g === goal}
                onClick={() =>
                  start(async () => {
                    await updateDailyGoal(g);
                    setOpen(false);
                  })
                }
                className={`min-h-9 rounded-full px-3 text-xs font-bold tabular-nums transition-colors ${
                  g === goal ? "bg-[var(--band-accent)] text-[var(--band)]" : "bg-[var(--card-2)] hover:bg-[var(--card-hover)]"
                }`}
              >
                {g}
              </button>
            ))}
          </span>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="min-h-8 w-fit text-left text-xs text-muted underline-offset-2 hover:underline">
            Mục tiêu {goal} Exp · Đổi
          </button>
        )}
      </div>
    </div>
  );
}
