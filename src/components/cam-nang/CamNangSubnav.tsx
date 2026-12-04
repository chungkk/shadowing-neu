import Link from "next/link";
import { BellRing, BookOpen, FileText, HelpCircle, Megaphone, Sparkles, type LucideIcon } from "lucide-react";

export type CamNangSection = "guides" | "templates" | "faq" | "reminders" | "assistant" | "updates";

const TABS: { id: CamNangSection; href: string; label: string; Icon: LucideIcon }[] = [
  { id: "guides", href: "/cam-nang", label: "Bài viết hướng dẫn", Icon: BookOpen },
  { id: "templates", href: "/cam-nang/mau-thu", label: "Mẫu thư & tờ khai", Icon: FileText },
  { id: "assistant", href: "/cam-nang/tro-ly", label: "Trợ lý AI", Icon: Sparkles },
  { id: "reminders", href: "/cam-nang/nhac-han", label: "Nhắc hạn giấy tờ", Icon: BellRing },
  { id: "faq", href: "/cam-nang/hoi-dap", label: "Hỏi đáp", Icon: HelpCircle },
  { id: "updates", href: "/cam-nang/cap-nhat", label: "Cập nhật luật", Icon: Megaphone },
];

export default function CamNangSubnav({
  active,
  guideCount,
  templateCount,
}: {
  active: CamNangSection;
  guideCount?: number;
  templateCount?: number;
}) {
  const counts: Partial<Record<CamNangSection, number>> = { guides: guideCount, templates: templateCount };
  return (
    <nav aria-label="Phân mục Cẩm nang" className="-mx-1 overflow-x-auto px-1 pb-1">
      <div className="tabs w-max">
        {TABS.map(({ id, href, label, Icon }) => (
          <Link key={id} href={href} aria-current={active === id ? "page" : undefined} className="tab whitespace-nowrap">
            <Icon className="size-4 shrink-0" aria-hidden />
            <span>{label}</span>
            {counts[id] !== undefined && (
              <span
                className={`badge ${id === "templates" ? "badge-accent" : "badge-muted"} font-mono text-[11px] tabular-nums`}
              >
                {counts[id]}
              </span>
            )}
          </Link>
        ))}
      </div>
    </nav>
  );
}
