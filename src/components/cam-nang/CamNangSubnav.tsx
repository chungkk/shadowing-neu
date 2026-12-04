import Link from "next/link";
import {
  BellRing,
  BookOpen,
  Contact,
  FileText,
  HelpCircle,
  ListChecks,
  Megaphone,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { listCamNangSummaries } from "@/lib/cam-nang";
import { MAU_THU_COUNT } from "@/lib/mau-thu";

export type CamNangSection =
  | "guides"
  | "newcomer"
  | "faq"
  | "updates"
  | "templates"
  | "assistant"
  | "reminders"
  | "directory";

type TabDef = { id: CamNangSection; href: string; label: string; Icon: LucideIcon };

/** Cụm 1 — Kiến thức & Lộ trình tra cứu */
const KNOWLEDGE_TABS: TabDef[] = [
  { id: "guides", href: "/cam-nang", label: "Hướng dẫn", Icon: BookOpen },
  { id: "newcomer", href: "/cam-nang/moi-den", label: "Mới sang Đức", Icon: ListChecks },
  { id: "faq", href: "/cam-nang/hoi-dap", label: "Hỏi đáp", Icon: HelpCircle },
  { id: "updates", href: "/cam-nang/cap-nhat", label: "Cập nhật luật", Icon: Megaphone },
];

/** Cụm 2 — Công cụ xử lý giấy tờ & Dịch vụ kết nối */
const TOOL_TABS: TabDef[] = [
  { id: "templates", href: "/cam-nang/mau-thu", label: "Mẫu thư & tờ khai", Icon: FileText },
  { id: "assistant", href: "/cam-nang/tro-ly", label: "Trợ lý AI", Icon: Sparkles },
  { id: "reminders", href: "/cam-nang/nhac-han", label: "Nhắc hạn", Icon: BellRing },
  { id: "directory", href: "/cam-nang/danh-ba", label: "Danh bạ", Icon: Contact },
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
  const counts: Partial<Record<CamNangSection, number>> = {
    guides: guideCount ?? listCamNangSummaries().length,
    templates: templateCount ?? MAU_THU_COUNT,
  };

  const renderTab = ({ id, href, label, Icon }: TabDef) => (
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
  );

  return (
    <nav aria-label="Phân mục Cẩm nang" className="-mx-1 overflow-x-auto px-1 pb-1">
      <div className="tabs w-max">
        {KNOWLEDGE_TABS.map(renderTab)}
        <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-line-strong/70" />
        {TOOL_TABS.map(renderTab)}
      </div>
    </nav>
  );
}
