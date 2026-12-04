import { CalendarClock, Hourglass, Wallet } from "lucide-react";
import type { CamNangFacts } from "@/lib/cam-nang";

/** Ô tóm tắt đầu bài: Hạn · Thời gian · Chi phí — đọc lướt trước khi vào chi tiết */
export default function GuideFacts({ facts }: { facts: CamNangFacts | null }) {
  if (!facts) return null;
  const items = [
    { label: "Hạn", value: facts.deadline, Icon: CalendarClock },
    { label: "Thời gian", value: facts.duration, Icon: Hourglass },
    { label: "Chi phí", value: facts.cost, Icon: Wallet },
  ].filter((i) => i.value && i.value !== "—");
  if (items.length === 0) return null;

  return (
    <dl aria-label="Tóm tắt nhanh" className={`grid gap-3 ${items.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
      {items.map(({ label, value, Icon }) => (
        <div key={label} className="card flex items-start gap-3 p-4">
          <span className="icon-bubble tint-accent size-9 shrink-0">
            <Icon className="size-4" aria-hidden />
          </span>
          <span className="min-w-0">
            <dt className="text-[11px] font-bold tracking-wide text-muted uppercase">{label}</dt>
            <dd className="mt-0.5 text-sm leading-snug font-semibold text-foreground">{value}</dd>
          </span>
        </div>
      ))}
    </dl>
  );
}
