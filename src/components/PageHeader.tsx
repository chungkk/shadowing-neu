import type { ReactNode } from "react";
import Mascot from "@/components/Mascot";

export type Sec = "de" | "laixe" | "lid" | "guide" | "dub" | "ink";

/**
 * Đầu trang: tiêu đề lớn + một câu mô tả, không ô biểu tượng, không gạch chân.
 * - mascot:   linh vật nhỏ cạnh tiêu đề — chỉ dùng ở trang đầu của mỗi khu (Tiếng Đức · Lái xe · LiD)
 * - sec:      khu vực, đặt màu nhấn cho thanh tiến độ bên trong (de · laixe · lid · guide · ink)
 * - meta:     thông tin bổ sung gọn (nhãn hạng, bang, lời nhắc…)
 * - actions:  cụm nút hành động nằm gọn bên phải (trên điện thoại tự xếp dưới)
 * - children: nội dung mở rộng ngay dưới đầu trang (thanh tiến độ, bộ lọc trình độ…)
 * - compact:  tiêu đề nhỏ hơn một bậc cho trang con
 */
export default function PageHeader({
  sec = "de",
  title,
  sub,
  meta,
  actions,
  children,
  compact = false,
  mascot = false,
  className = "",
}: {
  sec?: Sec;
  title: ReactNode;
  sub?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  compact?: boolean;
  mascot?: boolean;
  className?: string;
}) {
  return (
    <header data-sec={sec} className={`page-head flex flex-col gap-5 ${className}`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
          {mascot && <Mascot animated className="size-16 sm:size-20" />}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className={`page-title ${compact ? "page-title-sm" : ""}`}>{title}</h1>
              {meta && (
                <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-xs font-medium text-muted">{meta}</div>
              )}
            </div>
            {sub && <div className="max-w-[62ch] text-[0.9375rem] leading-relaxed text-muted sm:text-base">{sub}</div>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5 sm:justify-end sm:pt-1.5">{actions}</div>}
      </div>

      {children && <div className="flex flex-col gap-3">{children}</div>}
    </header>
  );
}
