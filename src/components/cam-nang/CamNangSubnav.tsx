import Link from "next/link";
import {
  BookOpen,
  FileText,
  HelpCircle,
  ListChecks,
  Megaphone,
  type LucideIcon,
} from "lucide-react";

export type CamNangSection =
  | "guides"
  | "newcomer"
  | "faq"
  | "updates"
  | "templates";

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
];

export default function CamNangSubnav({ active }: { active: CamNangSection }) {
  const renderTab = ({ id, href, label, Icon }: TabDef) => (
    <Link key={id} href={href} aria-current={active === id ? "page" : undefined} className="tab whitespace-nowrap">
      <Icon className="size-4 shrink-0" aria-hidden />
      <span>{label}</span>
    </Link>
  );

  return (
    <nav
      aria-label="Phân mục Cẩm nang"
      className="relative -mx-1 flex overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-md:[mask-image:linear-gradient(to_right,#000_calc(100%-2.25rem),transparent)] max-md:[-webkit-mask-image:linear-gradient(to_right,#000_calc(100%-2.25rem),transparent)] max-md:after:w-7 max-md:after:shrink-0 max-md:after:content-['']"
    >
      <div className="tabs w-max">
        {KNOWLEDGE_TABS.map(renderTab)}
        <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-line-strong/70" />
        {TOOL_TABS.map(renderTab)}
      </div>
    </nav>
  );
}
