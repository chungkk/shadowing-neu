"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ChristmasFlameIcon as Flame } from "./FestiveIcons";
import { clientApi } from "@/lib/client-api";
import { ExpIcon } from "./PointsBadge";
import { CalendarLegend, Milestones, StudyCalendar, type DayActivity } from "./StudyCalendar";
import { todayKey } from "@/lib/milestones";

export type AccountStatsData = {
  points: number; // tổng Exp (điểm chính tả)
  words: number; // số từ trong sổ (không tính câu ⭐)
  mastered: number; // từ đã thuộc
  due: number; // từ tới hạn ôn
  finished: number; // số bài đã học xong
  sentences: number; // số câu đã chép chính tả
};

type Activity = { calendar: DayActivity[]; activeDays: number; bestStreak: number; typedWords: number };

const fmt = (n: number) => n.toLocaleString("vi-VN");

/** 1 ô số liệu trong dải dưới: số lớn + nhãn, thêm dòng phụ (thanh tiến độ, link) nếu có */
function Stat({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="progress-stat">
      <span className="text-[13px] font-medium text-muted">{label}</span>
      <span className="font-display text-2xl leading-none font-extrabold tracking-[-0.02em] tabular-nums">{value}</span>
      {children}
    </div>
  );
}

/**
 * Tiến độ & thành tích — nửa dưới thẻ Hồ sơ trên trang Cài đặt (thẻ do SettingsForms bọc):
 * hàng trên = Exp (hôm nay) + chuỗi ngày ôn; dải giữa = sổ từ (thanh đã thuộc), cần ôn (link ôn ngay), bài đã học xong (link danh sách), câu đã chép; chân = cách tính Exp.
 * Số không phụ thuộc múi giờ có sẵn từ server; "hôm nay" và chuỗi ngày tính theo giờ máy → tải thêm /stats.
 */
export default function AccountStats({ stats }: { stats: AccountStatsData }) {
  const [points, setPoints] = useState(stats.points);
  const [today, setToday] = useState<number | null>(null);
  const [streak, setStreak] = useState<number | null>(null);
  const [studiedToday, setStudiedToday] = useState(false);
  const [activity, setActivity] = useState<Activity | null>(null);

  useEffect(() => {
    let alive = true;
    clientApi<{ points: { total: number; today: number }; streak: number; studiedToday: boolean; activity: Activity }>(`/stats?tz=${new Date().getTimezoneOffset()}`)
      .then((r) => {
        if (!alive) return;
        setPoints(r.points.total);
        setToday(r.points.today);
        setStreak(r.streak);
        setStudiedToday(!!r.studiedToday);
        setActivity(r.activity);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const masteredPct = stats.words ? Math.round((stats.mastered / stats.words) * 100) : 0;

  return (
    <div aria-label="Tiến độ & thành tích">
      {/* Hàng trên: Exp · chuỗi ngày */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-line px-4 py-5 sm:px-5">
        <div className="flex min-w-fit flex-1 items-center gap-3.5">
          <span className="progress-exp-icon" aria-hidden>
            <ExpIcon className="size-7" />
          </span>
          <div className="min-w-0">
            <p className="flex items-baseline gap-x-2 whitespace-nowrap">
              <span className="font-display text-[2.5rem] leading-none font-extrabold tracking-[-0.03em] tabular-nums">{fmt(points)}</span>
              <span className="text-base font-bold text-muted">Exp</span>
            </p>
            <p className="mt-1.5 text-sm text-muted">
              Hôm nay{" "}
              {today === null ? (
                "–"
              ) : (
                <span className={`font-bold tabular-nums ${today > 0 ? "text-accent-text" : today < 0 ? "text-red-400" : "text-foreground"}`}>
                  {today > 0 ? `+${fmt(today)}` : today < 0 ? `−${fmt(-today)}` : "0"}
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Như 🔥 trên header: chỉ sáng khi hôm nay đã học — chưa học thì mờ, nhắc giữ chuỗi */}
        <div className={`progress-streak ${streak && studiedToday ? "is-on" : ""}`}>
          <Flame className="size-5 shrink-0" aria-hidden />
          <span className="flex flex-col">
            <span className="text-lg leading-tight font-extrabold tabular-nums">{streak === null ? "–" : `${fmt(streak)} ngày`}</span>
            <span className="text-xs font-medium">{streak && !studiedToday ? "học hôm nay để giữ chuỗi" : "chuỗi ngày học"}</span>
          </span>
        </div>
      </div>

      {/* Dải dưới: 4 số liệu, chia bằng đường kẻ (điện thoại 2×2) */}
      <div className="progress-stats">
        <Stat label="Sổ từ vựng" value={fmt(stats.words)}>
          <span className="mt-1 flex items-center gap-2">
            <span className="progress h-1.5 flex-1" role="progressbar" aria-valuenow={masteredPct} aria-valuemin={0} aria-valuemax={100} aria-label="Đã thuộc">
              <span className="progress-bar block bg-accent" style={{ width: `${masteredPct}%` }} />
            </span>
            <span className="shrink-0 text-xs text-muted tabular-nums">thuộc {fmt(stats.mastered)}</span>
          </span>
        </Stat>
        <Stat label="Cần ôn hôm nay" value={fmt(stats.due)}>
          {stats.due > 0 ? (
            <Link href="/vocab/notebook?review=due" className="mt-1 inline-flex w-fit items-center text-xs font-bold text-link hover:underline">
              Ôn ngay <ChevronRight className="size-3.5" aria-hidden />
            </Link>
          ) : (
            <span className="mt-1 text-xs text-muted">Đã ôn xong</span>
          )}
        </Stat>
        <Stat label="Bài đã học xong" value={fmt(stats.finished)}>
          {stats.finished > 0 && (
            <Link href="/tieng-duc/da-hoc-xong" className="mt-1 inline-flex w-fit items-center text-xs font-bold text-link hover:underline">
              Xem lại <ChevronRight className="size-3.5" aria-hidden />
            </Link>
          )}
        </Stat>
        <Stat label="Câu đã chép" value={fmt(stats.sentences)} />
      </div>

      {/* Lịch ngày đã học (26 tuần) + cột mốc — số liệu theo giờ máy nên chờ /stats */}
      <section className="flex flex-col gap-3 border-t border-line px-4 py-5 sm:px-5" aria-labelledby="progress-cal-title">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h3 id="progress-cal-title" className="text-sm font-bold">
            Lịch học
          </h3>
          <span className="text-xs text-muted tabular-nums">
            {activity ? `${fmt(activity.activeDays)} ngày đã học · chuỗi dài nhất ${fmt(activity.bestStreak)} ngày` : "–"}
          </span>
        </div>
        {activity ? <StudyCalendar calendar={activity.calendar} today={todayKey()} /> : <div className="skeleton h-28 w-full" aria-hidden />}
        <div className="flex justify-end">
          <CalendarLegend />
        </div>
      </section>
      <section className="flex flex-col gap-3 border-t border-line px-4 py-5 sm:px-5" aria-labelledby="progress-ms-title">
        <h3 id="progress-ms-title" className="text-sm font-bold">
          Cột mốc
        </h3>
        <Milestones
          values={{ sentences: stats.sentences, words: activity?.typedWords ?? 0, mastered: stats.mastered, streak: activity?.bestStreak ?? 0 }}
        />
      </section>
      <p className="border-t border-line bg-card-2 px-4 py-2.5 text-xs text-muted sm:px-5">Chép chính tả đúng +1 Exp mỗi từ, chuỗi đúng liên tiếp thưởng tới +4. Từ bấm xem đáp án không được Exp.</p>
    </div>
  );
}
