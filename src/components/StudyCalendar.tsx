"use client";

import { useMemo } from "react";
import { BookOpenCheck, Keyboard, PenLine } from "lucide-react";
import { ChristmasFlameIcon as Flame } from "./FestiveIcons";
import { activityLevel, calendarGrid, milestones, type MilestoneKey } from "@/lib/milestones";
import type { ComponentType } from "react";

export type DayActivity = { day: string; exp: number; reviews: number; spoken?: number };

const fmt = (n: number) => n.toLocaleString("vi-VN");
const WEEKS = 26; // ~6 tháng: ô tự co theo bề ngang (grid 26 cột) nên điện thoại vẫn vừa, không phải cuộn
const DOW = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const DOW_FULL = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"];

const dayLabel = (day: string, k: number) => {
  const [, m, d] = day.split("-");
  return `${DOW_FULL[k]}, ${Number(d)}/${Number(m)}`;
};

/** Lịch các ngày đã học kiểu GitHub: mỗi cột 1 tuần (Thứ Hai → Chủ Nhật), ô càng đậm học càng nhiều */
export function StudyCalendar({ calendar, today }: { calendar: DayActivity[]; today: string }) {
  const byDay = useMemo(() => new Map(calendar.map((d) => [d.day, d])), [calendar]);
  const grid = useMemo(() => calendarGrid(today, WEEKS), [today]);
  // Nhãn tháng trên cột đầu tiên của mỗi tháng (cột có ngày mùng 1–7)
  const months = grid.map((week, w) => {
    const first = week[0];
    if (!first) return "";
    const d = Number(first.slice(8));
    return w === 0 || d <= 7 ? `Th${Number(first.slice(5, 7))}` : "";
  });

  return (
    <div className="progress-cal" role="img" aria-label={`Lịch các ngày đã học trong ${WEEKS} tuần gần nhất`}>
      <span aria-hidden />
      {months.map((m, w) => (
        <span key={w} className="progress-cal-month" aria-hidden>
          {m}
        </span>
      ))}
      {DOW.map((label, k) => (
        <div key={label} className="contents">
          <span className="progress-cal-dow" aria-hidden>
            {k % 2 === 0 ? label : ""}
          </span>
          {grid.map((week, w) => {
            const day = week[k];
            if (!day) return <span key={w} />;
            const a = byDay.get(day);
            const level = a ? Math.max(1, activityLevel(a.exp, a.reviews, a.spoken ?? 0)) : 0;
            const detail = a
              ? [a.exp > 0 && `+${fmt(a.exp)} Exp`, a.reviews > 0 && `${fmt(a.reviews)} lượt ôn từ`, (a.spoken ?? 0) > 0 && `${fmt(a.spoken!)} câu nói theo`]
                  .filter(Boolean)
                  .join(" · ") || "Có học"
              : "Không học";
            return <span key={w} className="progress-cal-cell" data-l={level} data-today={day === today || undefined} title={`${dayLabel(day, k)}: ${detail}`} />;
          })}
        </div>
      ))}
    </div>
  );
}

export function CalendarLegend() {
  return (
    <span className="flex items-center gap-1 text-xs text-muted" aria-hidden>
      Ít
      {[0, 1, 2, 3, 4].map((l) => (
        <span key={l} className="progress-cal-cell size-2.5" data-l={l} />
      ))}
      Nhiều
    </span>
  );
}

const TRACKS: Record<MilestoneKey, { label: string; unit: string; icon: ComponentType<{ className?: string }> }> = {
  sentences: { label: "Câu đã chép", unit: "câu", icon: PenLine },
  words: { label: "Từ gõ đúng", unit: "từ", icon: Keyboard },
  mastered: { label: "Từ đã thuộc", unit: "từ", icon: BookOpenCheck },
  streak: { label: "Chuỗi dài nhất", unit: "ngày", icon: Flame },
};

/** Cột mốc: mốc cao nhất đã đạt + thanh tiến độ tới mốc kế tiếp */
export function Milestones({ values }: { values: Record<MilestoneKey, number> }) {
  return (
    <ul className="progress-ms">
      {milestones(values).map((m) => {
        const t = TRACKS[m.key];
        return (
          <li key={m.key} className="progress-ms-item" data-reached={m.reached > 0 || undefined}>
            <span className="progress-ms-icon" aria-hidden>
              <t.icon className="size-4" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
              <span className="flex items-baseline justify-between gap-2">
                <span className="truncate text-sm font-semibold">
                  {m.reached ? `${fmt(m.reached)} ${t.unit}` : t.label}
                  {m.reached > 0 && <span className="font-normal text-muted"> · {t.label.toLowerCase()}</span>}
                </span>
                <span className="shrink-0 text-xs text-muted tabular-nums">
                  {m.next === null ? "Đã đạt mọi mốc" : `${fmt(m.value)}/${fmt(m.next)}`}
                </span>
              </span>
              <span
                className="progress h-1.5"
                role="progressbar"
                aria-label={m.next === null ? t.label : `${t.label}: tới mốc ${fmt(m.next)} ${t.unit}`}
                aria-valuenow={m.percent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <span className="progress-bar block bg-accent" style={{ width: `${m.percent}%` }} />
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
