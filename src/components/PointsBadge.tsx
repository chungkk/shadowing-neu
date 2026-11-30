"use client";

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { clientApi } from "@/lib/client-api";
import { POINTS_EVENT, type PointsEvent } from "@/lib/points";
import { SEASONAL_THEME } from "@/lib/theme";

/** Kim cương điểm ngọc lục bảo (mùa Giáng Sinh có thêm hoa tuyết & sao vàng) — dùng ở huy hiệu và các chỗ hiện điểm. */
export function Gem({ className = "size-5" }: { className?: string }) {
  const id = useId(); // mỗi viên 1 id gradient riêng
  const outline = "M7.2 3.5h9.6l4.7 5.6L12 21 2.5 9.1z";
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#bbf7d0" />
          <stop offset="1" stopColor="#16a34a" />
        </linearGradient>
      </defs>
      <path d={outline} fill={`url(#${id})`} />
      <path d="M7.2 3.5h9.6l4.7 5.6H2.5z" fill="#dcfce7" />
      <path d="M9.6 9.1 12 3.5l2.4 5.6z" fill="#f0fdf4" />
      <path d="M9.6 9.1h4.8L12 21z" fill="#4ade80" />
      <path d="M14.4 9.1h7.1L12 21z" fill="#15803d" fillOpacity="0.45" />
      <path d={outline} fill="none" stroke="#15803d" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M5.6 8.2 7.7 5.6" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
      {SEASONAL_THEME === "noel" && (
        <>
          {/* Hoa tuyết pha lê mảnh trong lõi kim cương */}
          <path d="M12 10.6v4.6M10.1 11.8l3.8 2.2M13.9 11.8l-3.8 2.2" stroke="#f8fafc" strokeWidth="1.15" strokeLinecap="round" opacity="0.9" />
          {/* Tia sao vàng Giáng Sinh lấp lánh ở góc */}
          <path d="M20.4 1c.32 1.25.7 1.65 1.95 1.95-1.25.32-1.65.7-1.95 1.95-.32-1.25-.7-1.65-1.95-1.95 1.25-.32 1.65-.7 1.95-1.95z" fill="#fbbf24" />
        </>
      )}
    </svg>
  );
}

/** Tia lấp lánh quanh kim cương khi được điểm: góc · độ xa · màu */
const SPARKS = Array.from({ length: 8 }, (_, k) => ({
  a: `${k * 45 + 22}deg`,
  d: `${k % 2 ? 18 : 26}px`,
  c: k % 3 === 0 ? "var(--gem)" : k % 3 === 1 ? "var(--accent)" : "var(--foreground)",
}));

/**
 * Tổng điểm chính tả ở thanh trên cùng. Được điểm (emitPoints với earned) → kim cương nảy, tia lấp lánh,
 * "+N" bật lên ngay cạnh kim cương rồi mờ dần, số mới lăn vào. Giảm chuyển động → chỉ "+N" hiện rồi mờ.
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
      href="/leaderboard"
      title="Điểm chính tả — đúng 1 từ +1 (chuỗi đúng liên tiếp thưởng tới +4/từ), bấm xem từ −2 · Xem bảng xếp hạng"
      className="hit-44 relative inline-flex h-8 items-center gap-1.5 rounded-lg border border-gem/20 bg-gem-soft pr-2.5 pl-1.5 text-sm font-bold text-gem tabular-nums transition-colors select-none hover:border-gem/40"
    >
      <span className="relative inline-flex">
        <span key={`c${bump}`} className={bump ? "points-bump" : undefined}>
          <Gem className="size-5" />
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
