import Link from "next/link";
import { Home } from "lucide-react";
import type { ReactNode } from "react";

export type Crumb = { label: string; href?: string };

export default function AdminPageHeader({
  crumbs,
  title,
  count,
  description,
  actions,
}: {
  crumbs: Crumb[];
  title: string;
  count?: number | string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h1 className="flex flex-wrap items-center gap-2.5 text-xl leading-tight font-bold text-foreground">
          <span>{title}</span>
          {count !== undefined && (
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-mono text-xs font-semibold text-accent-text tabular-nums">
              {typeof count === "number" ? count.toLocaleString("vi-VN") : count}
            </span>
          )}
        </h1>
        <nav aria-label="Đường dẫn" className="admin-crumbs">
          <Link href="/admin" className="inline-flex items-center transition-colors" aria-label="Quản trị">
            <Home className="size-3.5" aria-hidden />
          </Link>
          {crumbs.map((c, i) => (
            <span key={`${c.label}-${i}`} className="inline-flex items-center gap-1.5">
              <span aria-hidden className="admin-crumb-sep">/</span>
              {c.href ? (
                <Link href={c.href} className="transition-colors">
                  {c.label}
                </Link>
              ) : (
                <span className="font-medium text-foreground">{c.label}</span>
              )}
            </span>
          ))}
        </nav>
        {description && <p className="max-w-[70ch] text-sm leading-relaxed text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full">{actions}</div>}
    </header>
  );
}
