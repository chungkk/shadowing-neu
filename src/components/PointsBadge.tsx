"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { clientApi } from "@/lib/client-api";
import { POINTS_EVENT, type PointsEvent } from "@/lib/points";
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

/** Tia lấp lánh quanh Exp khi được điểm: góc · độ xa · màu */
const SPARKS = Array.from({ length: 8 }, (_, k) => ({
  a: `${k * 45 + 22}deg`,
  d: `${k % 2 ? 18 : 26}px`,
  c: k % 3 === 0 ? "var(--gem)" : k % 3 === 1 ? "var(--accent)" : "var(--foreground)",
}));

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
    const on = (e: Event) => {
      const d = (e as CustomEvent<PointsEvent>).detail;
      if (d.total !== undefined) setTotal(d.total);
      if (!d.delta) return;
      setTotal((t) => t + d.delta!);
      if (d.earned) setPop({ id: nextId.current++, n: d.delta });
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      clientApi<{ total: number }>(`/points?tz=${new Date().getTimezoneOffset()}`)
        .then((r) => {
          setTotal(r.total);
          setShown(r.total);
        })
        .catch(() => {});
    };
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
      title="Exp chính tả — đúng 1 từ +1 (chuỗi đúng liên tiếp thưởng tới +4/từ), từ bấm xem không được Exp · Xem thành tích"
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
