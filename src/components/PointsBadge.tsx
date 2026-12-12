"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { clientApi } from "@/lib/client-api";
import { cue } from "@/lib/cues";
import { todayKey } from "@/lib/milestones";
import { emitPoints, POINTS_EVENT, type PointsEvent } from "@/lib/points";
import { SEASONAL_THEME } from "@/lib/theme";

/** Biểu tượng Exp: tia chớp ngọc lục bảo (mùa Giáng Sinh có thêm sao vàng) — dùng ở huy hiệu và các chỗ hiện điểm. */
export function ExpIcon({ className = "size-5" }: { className?: string }) {
  const id = useId(); // mỗi biểu tượng 1 id gradient riêng
  const outline = "M13.6 2.2 4.4 13.6h6.3l-1.3 8.2 10.2-12h-6.8z";
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bbf7d0" />
          <stop offset="1" stopColor="#16a34a" />
        </linearGradient>
      </defs>
      <path d={outline} fill={`url(#${id})`} stroke="#15803d" strokeWidth="1.3" strokeLinejoin="round" />
      {SEASONAL_THEME === "noel" && (
        // Tia sao vàng Giáng Sinh lấp lánh ở góc
        <path d="M20.4 1c.32 1.25.7 1.65 1.95 1.95-1.25.32-1.65.7-1.95 1.95-.32-1.25-.7-1.65-1.95-1.95 1.25-.32 1.65-.7 1.95-1.95z" fill="#fbbf24" />
      )}
    </svg>
  );
}

/** Biểu tượng ngọn lửa chuỗi ngày: mờ (nét viền) khi hôm nay chưa học, sáng cam ấm khi đã giữ chuỗi hôm nay. */
export function StreakIcon({ active = true, className = "size-4" }: { active?: boolean; className?: string }) {
  const id = useId();
  const flame =
    "M12.4 2.3c.3 2.5-1.1 4.2-2.4 5.6-1.6 1.7-2.8 3.3-2.8 5.8a5.2 5.2 0 0 0 10.4 0c0-2.6-1.4-4.7-2.6-6.2-.5 1.3-1.4 2-2.3 2.2.5-2.1.7-4.8-.3-7.4z";
  if (!active) {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden>
        <path d={flame} stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fde68a" />
          <stop offset="0.55" stopColor="#fb923c" />
          <stop offset="1" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <path d={flame} fill={`url(#${id})`} stroke="#c2410c" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

/** Tia lấp lánh quanh Exp khi được điểm: góc · độ xa · màu */
const SPARKS = Array.from({ length: 8 }, (_, k) => ({
  a: `${k * 45 + 22}deg`,
  d: `${k % 2 ? 18 : 26}px`,
  c: k % 3 === 0 ? "var(--gem)" : k % 3 === 1 ? "var(--accent)" : "var(--foreground)",
}));

const STREAK_SPARKS = Array.from({ length: 8 }, (_, k) => ({
  a: `${k * 45 + 22}deg`,
  d: `${k % 2 ? 16 : 24}px`,
  c: k % 2 === 0 ? "var(--gold)" : "var(--coral)",
}));

/**
 * Huy hiệu chuỗi ngày học tiếng Đức ở thanh trên cùng:
 * mờ khi hôm nay chưa học, rực sáng khi đã học; vừa chuyển từ chưa học → đã học thì báo "Đã giữ chuỗi N ngày" đúng 1 lần trong ngày.
 */
export function StreakBadge({ userId, initial }: { userId: number; initial: number }) {
  const [streak, setStreak] = useState(initial);
  const [studied, setStudied] = useState(false);
  const [bump, setBump] = useState(0);
  const [burst, setBurst] = useState<number | null>(null);
  const [toastStreak, setToastStreak] = useState<number | null>(null);
  const studiedRef = useRef(false);
  const unstudiedDayRef = useRef<string | null>(null);

  useEffect(() => {
    const storageKey = `streak-kept:${userId}`;
    const readKept = () => {
      try {
        return localStorage.getItem(storageKey);
      } catch {
        return null;
      }
    };
    const writeKept = (day: string) => {
      try {
        localStorage.setItem(storageKey, day);
      } catch {}
    };

    const on = (e: Event) => {
      const d = (e as CustomEvent<PointsEvent>).detail;
      if (d.dayStreak === undefined && d.studiedToday === undefined) return;
      const today = todayKey();
      const nextStreak = d.dayStreak ?? streak;
      const nextStudied = d.studiedToday ?? studiedRef.current;

      if (d.fromSync) {
        if (nextStudied) {
          writeKept(today);
          unstudiedDayRef.current = null;
        } else {
          unstudiedDayRef.current = today;
        }
        studiedRef.current = nextStudied;
        setStreak(nextStreak);
        setStudied(nextStudied);
        return;
      }

      const wasStudied = studiedRef.current;
      studiedRef.current = nextStudied;
      setStreak(nextStreak);
      setStudied(nextStudied);

      if (nextStudied && nextStreak > 0 && (!wasStudied || unstudiedDayRef.current === today) && readKept() !== today) {
        writeKept(today);
        unstudiedDayRef.current = null;
        setBump((b) => b + 1);
        setBurst(Date.now());
        setToastStreak(nextStreak);
        cue("done");
      }
    };

    window.addEventListener(POINTS_EVENT, on);
    return () => window.removeEventListener(POINTS_EVENT, on);
  }, [userId, streak]);

  useEffect(() => {
    if (toastStreak === null) return;
    const t = setTimeout(() => setToastStreak(null), 3600);
    return () => clearTimeout(t);
  }, [toastStreak]);

  const title = studied
    ? `Đã giữ chuỗi ${streak.toLocaleString("vi-VN")} ngày học tiếng Đức hôm nay · Xem thành tích`
    : streak > 0
      ? `Chuỗi ${streak.toLocaleString("vi-VN")} ngày — hôm nay chưa học (ôn từ, học bộ từ, chép chính tả, đạt một bài ngữ pháp mới hoặc nói theo 3 câu để giữ chuỗi)`
      : "Hôm nay chưa học — ôn từ, học bộ từ, chép chính tả, đạt một bài ngữ pháp mới hoặc nói theo 3 câu để bắt đầu chuỗi ngày";

  return (
    <>
      <Link
        href="/settings"
        title={title}
        aria-label={title}
        className={`hit-44 relative inline-flex h-8 items-center gap-1 rounded-lg border px-1.5 text-sm font-bold tabular-nums transition-colors select-none sm:px-2 ${
          studied
            ? "border-gold/35 bg-gold-soft text-amber hover:border-gold/55"
            : "border-line bg-card-2 text-muted opacity-70 hover:border-border hover:opacity-100"
        }`}
      >
        <span className="relative inline-flex">
          <span key={`sb${bump}`} className={bump ? "points-bump" : undefined}>
            <StreakIcon active={studied} className="size-4" />
          </span>
          {burst !== null && (
            <span key={burst} className="pt-burst top-1/2 left-1/2" aria-hidden onAnimationEnd={() => setBurst(null)}>
              {STREAK_SPARKS.map((p, k) => (
                <span key={k} className="pt-spark" style={{ "--a": p.a, "--d": p.d, "--spark": p.c } as CSSProperties} />
              ))}
            </span>
          )}
        </span>
        <span className="leading-none">{streak.toLocaleString("vi-VN")}</span>
      </Link>
      {toastStreak !== null &&
        typeof document !== "undefined" &&
        createPortal(
          <div role="status" aria-live="polite" className="toast">
            <StreakIcon active className="size-5 shrink-0" />
            <span>Đã giữ chuỗi {toastStreak.toLocaleString("vi-VN")} ngày</span>
          </div>,
          document.body,
        )}
    </>
  );
}

/**
 * Tổng điểm chính tả ở thanh trên cùng. Được điểm (emitPoints với earned) → Exp nảy, tia lấp lánh,
 * "+N" bật lên ngay cạnh Exp rồi mờ dần, số mới lăn vào. Giảm chuyển động → chỉ "+N" hiện rồi mờ.
 */
export default function PointsBadge({ initial }: { initial: number }) {
  const [prevInitial, setPrevInitial] = useState(initial);
  const [total, setTotal] = useState(initial); // số điểm (tạm tính ngay khi làm đúng, server trả về thì sửa lại)
  const [shown, setShown] = useState(initial); // số đã hiện — để biết số vừa tăng hay giảm
  const [pop, setPop] = useState<{ id: number; n: number } | null>(null); // "+N" đang hiện
  const [bump, setBump] = useState(0); // đổi → chạy lại hiệu ứng nảy
  const nextId = useRef(0);

  if (prevInitial !== initial) {
    setPrevInitial(initial);
    setTotal(initial);
    setShown(initial);
  }

  useEffect(() => {
    const sync = () => {
      clientApi<{ total: number; dayStreak?: number; studiedToday?: boolean }>(`/points?tz=${new Date().getTimezoneOffset()}`)
        .then((r) => {
          emitPoints({ total: r.total, dayStreak: r.dayStreak, studiedToday: r.studiedToday, fromSync: true });
        })
        .catch(() => {});
    };
    const on = (e: Event) => {
      const d = (e as CustomEvent<PointsEvent>).detail;
      if (d.total !== undefined) {
        setTotal(d.total);
        if (d.fromSync) setShown(d.total);
      }
      if (!d.delta) return;
      setTotal((t) => t + d.delta!);
      if (d.earned) setPop({ id: nextId.current++, n: d.delta });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") sync();
    };
    sync();
    window.addEventListener(POINTS_EVENT, on);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(POINTS_EVENT, on);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // Số hiện đuổi theo số thật (tăng thì nảy)
  if (shown !== total) {
    if (total > shown) setBump((b) => b + 1);
    setShown(total);
  }

  return (
    <Link
      href="/settings"
      title="Exp — chính tả: đúng 1 từ +1 (chuỗi đúng liên tiếp thưởng tới +4/từ), từ bấm xem không được Exp · ngữ pháp: đạt 80% bài tập +2 mỗi câu đúng · Xem thành tích"
      className="hit-44 relative inline-flex h-8 items-center gap-1.5 rounded-lg border border-gem/20 bg-gem-soft pr-2.5 pl-1.5 text-sm font-bold text-gem tabular-nums transition-colors select-none hover:border-gem/40"
    >
      <span className="relative inline-flex">
        <span key={`c${bump}`} className={bump ? "points-bump" : undefined}>
          <ExpIcon className="size-5" />
        </span>
        {pop && (
          <span key={pop.id} className="pt-burst top-1/2 left-1/2" aria-hidden>
            {SPARKS.map((p, k) => (
              <span key={k} className="pt-spark" style={{ "--a": p.a, "--d": p.d, "--spark": p.c } as CSSProperties} />
            ))}
          </span>
        )}
      </span>
      <span className="relative overflow-hidden leading-none">
        <span key={`n${shown}`} className={`block ${bump ? "points-roll" : ""}`}>
          {shown.toLocaleString("vi-VN")}
        </span>
      </span>
      {bump > 0 && <span key={`g${bump}`} className="points-glow pointer-events-none absolute inset-0 rounded-full" />}
      {pop && (
        <span key={`p${pop.id}`} className="pt-plus" aria-hidden onAnimationEnd={() => setPop(null)}>
          +{pop.n}
        </span>
      )}
    </Link>
  );
}
