import type { ReactNode } from "react";

export default function SectionCard({
  title,
  description,
  aside,
  children,
  flush = false,
  className = "",
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
  flush?: boolean;
  className?: string;
}) {
  return (
    <section className={`card admin-panel flex flex-col overflow-hidden p-0 ${className}`}>
      <div className="admin-panel-head">
        <div className="min-w-0 flex-1">
          <h2 className="admin-panel-title">{title}</h2>
          {description && <p className="mt-1 text-xs text-muted">{description}</p>}
        </div>
        {aside && <div className="flex shrink-0 items-center gap-2">{aside}</div>}
      </div>
      <div className={flush ? "" : "p-5"}>{children}</div>
    </section>
  );
}
