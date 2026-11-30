import Link from "next/link";
import type { ReactNode } from "react";

export type KpiTone = "ink" | "de" | "laixe" | "lid" | "ok" | "red" | "gem" | "muted";

/* Màu biểu tượng và vạch mép trên của thẻ chỉ số (kiểu flat-card của Flat Able) */
const TONE_TEXT: Record<KpiTone, string> = {
  ink: "text-foreground",
  de: "text-accent-text",
  laixe: "text-gold",
  lid: "text-coral",
  ok: "text-ok-text",
  red: "text-red-400",
  gem: "text-gem",
  muted: "text-muted",
};

const TONE_TOP: Record<KpiTone, string> = {
  ink: "border-t-line-strong",
  de: "border-t-accent",
  laixe: "border-t-gold",
  lid: "border-t-coral",
  ok: "border-t-ok",
  red: "border-t-red",
  gem: "border-t-gem",
  muted: "border-t-line-strong",
};

export default function KpiCard({
  label,
  value,
  sub,
  icon,
  tone = "ink",
  href,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  icon?: ReactNode;
  tone?: KpiTone;
  href?: string;
}) {
  const inner = (
    <div className="flex h-full items-stretch">
      {icon && (
        <div className={`admin-kpi-icon [&_svg]:size-7 ${TONE_TEXT[tone]}`} aria-hidden>
          {icon}
        </div>
      )}
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-4 py-3.5">
        <div className="font-mono text-2xl leading-tight font-bold tracking-tight text-foreground tabular-nums">
          {typeof value === "number" ? value.toLocaleString("vi-VN") : value}
        </div>
        <span className="text-sm font-semibold text-foreground">{label}</span>
        {sub && <p className="text-xs leading-snug text-muted">{sub}</p>}
      </div>
    </div>
  );

  const cls = `card admin-panel block p-0 ${TONE_TOP[tone]}`;
  if (href) {
    return (
      <Link href={href} className={`${cls} card-link`}>
        {inner}
      </Link>
    );
  }
  return <div className={cls}>{inner}</div>;
}
