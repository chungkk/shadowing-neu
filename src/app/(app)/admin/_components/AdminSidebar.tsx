"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, GraduationCap, HeartPulse, ListChecks, Menu, MessagesSquare, Mic, PenLine, ScanEye, X } from "lucide-react";
import {
  ChristmasAdminIcon as ShieldCheck,
  ChristmasCaptionsIcon as Captions,
  ChristmasCatalogIcon as BookOpenCheck,
  ChristmasChannelIcon as Tv,
  ChristmasChatIcon as MessageSquare,
  ChristmasDashboardIcon as LayoutDashboard,
  ChristmasHeadphonesIcon as Headphones,
  ChristmasSystemIcon as Server,
  ChristmasTrophyIcon as Trophy,
  ChristmasUsersIcon as Users,
  ChristmasVideoIcon as ListVideo,
} from "@/components/FestiveIcons";
import type { ComponentType } from "react";
import { Button, IconButton } from "@/components/ui/Button";

export type SidebarCounts = {
  draftLessons: number;
  addingLessons: number;
  openFeedback: number;
  pendingComments: number;
  crawlAlerts: number;
};

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  match?: (pathname: string) => boolean;
  badge?: (c: SidebarCounts) => { text: string; tone: "warn" | "red" | "ok" | "muted" } | null;
};

type NavGroup = {
  title: string;
  items: NavItem[];
};

const GROUPS: NavGroup[] = [
  {
    title: "Tổng quan",
    items: [
      {
        href: "/admin",
        label: "Bảng điều khiển",
        icon: LayoutDashboard,
        match: (p) => p === "/admin",
      },
    ],
  },
  {
    title: "Nội dung học tập",
    items: [
      {
        href: "/admin/lessons",
        label: "Bài học Tiếng Đức",
        icon: ListVideo,
        match: (p) =>
          p === "/admin/lessons" ||
          p.startsWith("/admin/lessons/") ||
          p === "/admin/new" ||
          /^\/admin\/\d+$/.test(p),
        badge: (c) => (c.draftLessons > 0 ? { text: `${c.draftLessons}`, tone: "warn" } : null),
      },
      {
        href: "/admin/new-lessons",
        label: "Bài mới thêm",
        icon: ListChecks,
        badge: (c) => (c.addingLessons > 0 ? { text: `${c.addingLessons}`, tone: "ok" } : null),
      },
      {
        href: "/admin/blog",
        label: "Góc tiếng Đức",
        icon: PenLine,
        match: (p) => p === "/admin/blog" || (p.startsWith("/admin/blog/") && p !== "/admin/blog/binh-luan"),
      },
      {
        href: "/admin/channels",
        label: "Kênh YouTube",
        icon: Tv,
      },
      {
        href: "/admin/podcasts",
        label: "Podcast",
        icon: Headphones,
      },
      {
        href: "/admin/transcripts",
        label: "Kho phụ đề",
        icon: Captions,
      },
      {
        href: "/admin/catalog",
        label: "Kho nội dung chuẩn",
        icon: BookOpenCheck,
      },
      {
        href: "/admin/dub",
        label: "Thuyết minh YouTube",
        icon: Mic,
        badge: () => ({ text: "Beta", tone: "ok" }),
      },
    ],
  },
  {
    title: "Người dùng & Cộng đồng",
    items: [
      {
        href: "/admin/users",
        label: "Người dùng",
        icon: Users,
      },
      {
        href: "/admin/learning",
        label: "Đang học gì",
        icon: GraduationCap,
      },
      {
        href: "/admin/blog/binh-luan",
        label: "Bình luận",
        icon: MessagesSquare,
        badge: (c) => (c.pendingComments > 0 ? { text: `${c.pendingComments}`, tone: "warn" } : null),
      },
      {
        href: "/admin/feedback",
        label: "Góp ý & Báo lỗi",
        icon: MessageSquare,
        badge: (c) => (c.openFeedback > 0 ? { text: `${c.openFeedback}`, tone: "red" } : null),
      },
    ],
  },
  {
    title: "Vận hành & Hệ thống",
    items: [
      {
        href: "/admin/access",
        label: "Khoá bài & Exp",
        icon: Trophy,
      },
      {
        href: "/admin/access-log",
        label: "Nhật ký truy cập",
        icon: ScanEye,
        badge: (c) => (c.crawlAlerts > 0 ? { text: `${c.crawlAlerts}`, tone: "red" } : null),
      },
      {
        href: "/admin/health",
        label: "Sức khoẻ AI",
        icon: HeartPulse,
      },
      {
        href: "/admin/system",
        label: "Hệ thống & Cache",
        icon: Server,
      },
    ],
  },
];

const BADGE_CLASS = {
  warn: "admin-nav-badge admin-nav-badge-warn",
  red: "admin-nav-badge admin-nav-badge-red",
  ok: "admin-nav-badge admin-nav-badge-ok",
  muted: "admin-nav-badge admin-nav-badge-muted",
} as const;

function isActive(item: NavItem, pathname: string): boolean {
  if (item.match) return item.match(pathname);
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function currentLabel(pathname: string): string {
  for (const g of GROUPS) {
    for (const it of g.items) {
      if (isActive(it, pathname)) return it.label;
    }
  }
  return "Quản trị";
}

function NavList({
  pathname,
  counts,
  onNavigate,
}: {
  pathname: string;
  counts: SidebarCounts;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto py-4">
      {GROUPS.map((group) => (
        <div key={group.title} className="flex flex-col">
          <p className="admin-nav-caption">{group.title}</p>
          {group.items.map((item) => {
            const active = isActive(item, pathname);
            const badge = item.badge?.(counts) ?? null;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className="admin-nav-link"
              >
                <item.icon className="size-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {badge && <span className={BADGE_CLASS[badge.tone]}>{badge.text}</span>}
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default function AdminSidebar({ counts }: { counts: SidebarCounts }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const title = currentLabel(pathname);

  return (
    <>
      {/* Mobile / Tablet sticky admin bar (< lg) */}
      <div className="sticky top-14 z-20 flex items-center gap-2 border-b border-line bg-card px-4 py-2.5 shadow-xs lg:hidden">
        <Button
          type="button"
          onClick={() => setOpen(true)}
          size="sm"
          className="gap-2 px-2.5"
          aria-expanded={open}
          aria-controls="admin-drawer"
        >
          <Menu className="size-4" aria-hidden />
          Danh mục
        </Button>
        <span className="inline-flex min-w-0 items-center gap-1.5 text-sm font-semibold text-foreground">
          <ShieldCheck className="size-4 shrink-0 text-accent-text" aria-hidden />
          <span className="truncate">{title}</span>
        </span>
        {counts.openFeedback > 0 && (
          <Link href="/admin/feedback" className="admin-nav-badge admin-nav-badge-red ml-auto inline-flex items-center gap-1 py-1">
            <MessageSquare className="size-3" aria-hidden />
            {counts.openFeedback}
          </Link>
        )}
      </div>

      {/* Mobile Drawer */}
      {open && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Điều hướng quản trị" id="admin-drawer">
          <div className="fixed inset-0 bg-black/65 backdrop-blur-xs" onClick={() => setOpen(false)} />
          <aside className="admin-nav relative z-10 flex w-72 max-w-[85vw] flex-col">
            <div className="admin-nav-head justify-between py-3">
              <span className="admin-nav-title inline-flex items-center gap-2.5 text-sm font-bold">
                <span className="admin-nav-logo">
                  <ShieldCheck className="size-4" aria-hidden />
                </span>
                HalloVN Admin
              </span>
              <IconButton
                type="button"
                onClick={() => setOpen(false)}
                className="size-9 rounded-md text-[color:var(--admin-nav-text)] hover:bg-[color:var(--admin-nav-2)] hover:text-[color:var(--admin-nav-strong)]"
                aria-label="Đóng menu"
              >
                <X className="size-4" />
              </IconButton>
            </div>
            <NavList pathname={pathname} counts={counts} onNavigate={() => setOpen(false)} />
            <div className="admin-nav-foot py-2">
              <Link href="/" onClick={() => setOpen(false)} className="admin-nav-link">
                <ArrowLeft className="size-4" aria-hidden /> Về trang học HalloVN
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Desktop Left Sidebar (lg+) */}
      <aside
        aria-label="Điều hướng khu quản trị"
        className="admin-nav hidden w-60 shrink-0 flex-col lg:sticky lg:top-14 lg:flex lg:h-[calc(100dvh-3.5rem)]"
      >
        <div className="admin-nav-head py-3.5">
          <span className="admin-nav-logo">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="admin-nav-title truncate text-sm leading-tight font-bold">Quản trị viên</p>
            <p className="truncate text-[11px] text-[color:var(--admin-nav-muted)]">HalloVN Control Center</p>
          </div>
        </div>
        <NavList pathname={pathname} counts={counts} />
        <div className="admin-nav-foot py-2">
          <Link href="/" className="admin-nav-link text-xs">
            <ArrowLeft className="size-3.5" aria-hidden /> Về trang học HalloVN
          </Link>
        </div>
      </aside>
    </>
  );
}

export function AdminSidebarSkeleton() {
  return (
    <>
      {/* Điện thoại: giữ chỗ thanh "Danh mục" */}
      <div className="sticky top-14 z-20 flex items-center gap-2 border-b border-line bg-card px-4 py-2.5 shadow-xs lg:hidden" aria-hidden>
        <span className="btn btn-sm gap-2 px-2.5">
          <Menu className="size-4" /> Danh mục
        </span>
        <span className="skeleton-text w-28 text-sm" />
      </div>
      <aside className="admin-nav hidden w-60 shrink-0 p-4 lg:block" aria-hidden>
        <div className="h-9 rounded-md bg-[color:var(--admin-nav-2)]" />
        <div className="mt-6 flex flex-col gap-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-8 rounded-md bg-[color:var(--admin-nav-2)] opacity-70" />
          ))}
        </div>
      </aside>
    </>
  );
}
