import Link from "next/link";
import { ChevronRight } from "lucide-react";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

/** Thanh đường dẫn hiển thị khớp 1-1 với BreadcrumbList JSON-LD (luôn bắt đầu từ Trang chủ) */
export default function CamNangBreadcrumb({
  items,
  className = "",
}: {
  items: BreadcrumbItem[];
  className?: string;
}) {
  return (
    <nav aria-label="Đường dẫn" className={className}>
      <ol className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <li>
          <Link href="/" className="hover:text-foreground hover:underline">
            Trang chủ
          </Link>
        </li>
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <li key={`${item.label}-${idx}`} className="inline-flex min-w-0 items-center gap-1.5">
              <ChevronRight className="size-3.5 shrink-0 opacity-60" aria-hidden />
              {item.href && !isLast ? (
                <Link href={item.href} className="font-medium hover:text-foreground hover:underline">
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="max-w-[18rem] truncate font-medium text-foreground sm:max-w-md">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
