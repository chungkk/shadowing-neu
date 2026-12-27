"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CircleCheck,
  Compass,
  FileText,
  HelpCircle,
  ListChecks,
  MessageCircle,
  LogOut,
  TextSearch,
} from "lucide-react";
import {
  ChristmasAdminIcon as ShieldCheck,
  ChristmasBookIcon as FestiveBook,
  ChristmasCarIcon as Car,
  ChristmasChannelIcon as TvPlay,
  ChristmasDeutschIcon as Languages,
  ChristmasFlagIcon as Flag,
  ChristmasGrammarIcon as GraduationCap,
  ChristmasHomeIcon as House,
  ChristmasLidIcon as Landmark,
  ChristmasReviewIcon as Layers,
  ChristmasSettingsIcon as Settings,
  ChristmasVocabIcon as BookMarked,
} from "./FestiveIcons";
import type { ComponentType, ReactNode } from "react";
import { SHOW_CAM_NANG } from "@/lib/site";
import { logout } from "@/app/(app)/auth-actions";
import Avatar, { type AvatarUser } from "./Avatar";

type Item = { href: string; label: string; short?: string; icon: ComponentType<{ className?: string }> };

/** Màu nhận diện khu vực (data-sec → --sec trong styles/foundation/tokens.css) */
export function secOf(href: string): string | undefined {
  if (href.startsWith("/lai-xe")) return "laixe";
  if (href.startsWith("/leben-in-deutschland")) return "lid";
  if (href.startsWith("/cam-nang")) return "guide";
  if (href.startsWith("/thuyet-minh")) return "dub";
  if (href.startsWith("/admin") || href === "/stats" || href === "/settings") return "ink";
  if (href === "/") return undefined;
  return "de";
}
type NavUser = AvatarUser & { role: string };

const ITEMS: Item[] = [
  { href: "/", label: "Trang chủ", icon: House },
  { href: "/tieng-duc", label: "Tiếng Đức", icon: Languages },
  { href: "/lai-xe", label: "Lái xe", icon: Car },
  { href: "/leben-in-deutschland", label: "Leben in DE", short: "LiD", icon: Landmark },
  { href: "/thuyet-minh", label: "Thuyết minh", short: "Thuyết minh", icon: TvPlay },
];
type SubmenuItem = Item & { desc: string };
type SubmenuGroup = { label?: string; items: SubmenuItem[] };

const GUIDE_ITEM: Item = { href: "/cam-nang", label: "Cẩm nang", icon: Compass };
/** Tiếng Đức chỉ có 2 lối vào chính (Học · Ôn tập); Ngữ pháp & kho từ là phần tra cứu phụ */
const DEUTSCH_SUBMENU_GROUPS: SubmenuGroup[] = [
  {
    items: [
      { href: "/tieng-duc", label: "Học", desc: "Nghe, nói theo & chép chính tả qua video", icon: Languages },
      { href: "/vocab/notebook", label: "Ôn tập", desc: "Ôn từ đã lưu đúng lúc sắp quên", icon: Layers },
    ],
  },
  {
    label: "Tra cứu",
    items: [
      { href: "/ngu-phap", label: "Ngữ pháp A1–B2", desc: "58 bài giải thích tiếng Việt", icon: GraduationCap },
      { href: "/vocab", label: "Kho từ vựng", desc: "Bộ từ Goethe A1–C1 & chuyên đề", icon: BookMarked },
      { href: "/tra-cau", label: "Tra câu", desc: "Từ bạn tìm trong câu thật, nghe ngay", icon: TextSearch },
      { href: "/blog", label: "Góc tiếng Đức", desc: "Cụm từ, câu nói & lỗi hay gặp", icon: MessageCircle },
    ],
  },
];
const LAIXE_SUBMENU_GROUPS: SubmenuGroup[] = [
  {
    items: [
      { href: "/lai-xe/hoc", label: "Ôn tập", desc: "Học theo chương, chủ đề & câu sai có dịch tiếng Việt", icon: FestiveBook },
      { href: "/lai-xe/thi-thu", label: "Thi thử", desc: "Mô phỏng 30 câu chấm điểm lỗi như thi thật", icon: Flag },
    ],
  },
];
const LID_SUBMENU_GROUPS: SubmenuGroup[] = [
  {
    items: [
      { href: "/leben-in-deutschland/chu-de", label: "Ôn tập", desc: "300 câu chung & 10 câu riêng của bang có bản dịch", icon: FestiveBook },
      { href: "/leben-in-deutschland/thi-thu", label: "Thi thử", desc: "Đề 33 câu trong 60 phút, đạt từ 17 câu đậu", icon: Flag },
    ],
  },
];
const GUIDE_SUBMENU_GROUPS: SubmenuGroup[] = [
  {
    items: [
      { href: "/cam-nang", label: "Hướng dẫn", desc: "Bài thủ tục tại Đức đối chiếu điều luật gốc", icon: BookOpen },
      { href: "/cam-nang/moi-den", label: "Mới sang Đức", desc: "Checklist 14 thủ tục theo thứ tự năm đầu", icon: ListChecks },
      { href: "/cam-nang/hoi-dap", label: "Hỏi đáp", desc: "Giải đáp tình huống cư trú, thuế & lao động", icon: HelpCircle },
      { href: "/cam-nang/mau-thu", label: "Mẫu thư & tờ khai", desc: "Mẫu thư DIN 5008, CV & hướng dẫn điền đơn", icon: FileText },
    ],
  },
];
const GUIDE_SUB_ROUTES = [
  "/cam-nang/moi-den",
  "/cam-nang/hoi-dap",
  "/cam-nang/mau-thu",
] as const;
const REVIEW: Item = { href: "/vocab/notebook", label: "Ôn tập", icon: Layers };
/** Thanh dưới (mobile) chỉ giữ 3 trụ chính; Ôn tập/Ngữ pháp/Cẩm nang/Thuyết minh vẫn mở được từ trang khác */
const GUEST_BAR: Item[] = ITEMS.slice(0, 4);
const USER_BAR: Item[] = ITEMS.slice(1, 4);
/** Máy tính bảng (768–1023px) cũng dùng thanh dưới (header chưa đủ chỗ cho menu chữ) — đủ rộng nên thêm 2 mục header có */
const TABLET_BAR: Item[] = [...(SHOW_CAM_NANG ? [GUIDE_ITEM] : []), ITEMS[4]];
const USER_ITEMS: Item[] = [
  { href: "/settings", label: "Hồ sơ & cài đặt", icon: Settings },
];
/** Bảng xếp hạng (/leaderboard) tạm bỏ khỏi menu khi chưa có nhiều học viên — trang vẫn còn */
const LEARN_QUICK: Item[] = [
  REVIEW,
  { href: "/tieng-duc/da-hoc-xong", label: "Bài đã học xong", icon: CircleCheck },
  { href: "/ngu-phap", label: "Ngữ pháp A1–B2", icon: GraduationCap },
  { href: "/vocab", label: "Kho từ vựng", icon: BookMarked },
  { href: "/tra-cau", label: "Tra câu", icon: TextSearch },
  { href: "/blog", label: "Góc tiếng Đức", icon: MessageCircle },
];
const GUIDE_QUICK: Item[] = [
  { href: "/cam-nang", label: "Cẩm nang tại Đức", icon: Compass },
];
/** Một lối vào duy nhất — các mục con (bài học, kênh, phụ đề, người dùng, góp ý) nằm ở tab trong trang /admin */
const ADMIN_ITEMS: Item[] = [{ href: "/admin", label: "Trang quản trị", short: "Admin", icon: ShieldCheck }];

const INFO_PAGES = ["about", "shadowing", "support", "privacy", "terms", "impressum", "refund", "calendar", "deutsch-redewendung"];
const NOT_DEUTSCH = new Set(["login", "register", "forgot-password", "admin", "settings", "stats", "deutsch-shadowing", "thuyet-minh", "cam-nang", ...INFO_PAGES]);

function useCurrent(items: Item[]) {
  const pathname = usePathname();
  const matches = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/"));
  const best = items.filter((it) => matches(it.href)).sort((a, b) => b.href.length - a.href.length)[0]?.href;
  if (best) return best;
  const first = pathname.split("/")[1] ?? "";
  if (!first) return undefined;
  return items.some((it) => it.href === "/tieng-duc") && !NOT_DEUTSCH.has(first) ? "/tieng-duc" : undefined;
}

export default function Sidebar({ user }: { user: NavUser | null; due?: number }) {
  const items = [...(user ? USER_BAR : GUEST_BAR), ...TABLET_BAR, ...(user?.role === "admin" ? ADMIN_ITEMS : [])];
  const current = useCurrent([...ITEMS, ...items, ...USER_ITEMS]);

  return (
    <SidebarFrame>
      {items.map((it) => {
        const active = it.href === current;
        return (
          <Link
            key={it.href}
            href={it.href}
            data-sec={secOf(it.href)}
            aria-label={it.short && it.short !== it.label ? `${it.short} – ${it.label}` : it.label}
            aria-current={active ? "page" : undefined}
            className={`relative flex min-w-14 flex-1 flex-col items-center justify-center gap-1 px-1 transition-colors ${TABLET_BAR.includes(it) ? "max-md:hidden" : ""} ${active ? "text-foreground" : "text-muted active:text-foreground"
              }`}
          >
            {active && <span className="absolute top-0 h-[3px] w-7 rounded-b-full bg-sec" aria-hidden />}
            <it.icon className="size-5" />
            <span className={`text-xs leading-none tracking-[-0.01em] whitespace-nowrap ${active ? "font-semibold" : "font-medium"}`}>{it.short ?? it.label}</span>
          </Link>
        );
      })}
    </SidebarFrame>
  );
}

function SidebarFrame({ children }: { children?: ReactNode }) {
  return (
    <nav className="bottom-nav fixed inset-x-0 bottom-0 z-40 flex h-[calc(4rem+env(safe-area-inset-bottom))] items-stretch justify-around gap-0.5 overflow-x-auto border-t border-line bg-card/95 px-1.5 pb-[env(safe-area-inset-bottom)] backdrop-blur-md *:shrink-0 lg:hidden">
      {children}
    </nav>
  );
}

export function SidebarSkeleton() {
  return <SidebarFrame />;
}

const HEADER_ITEMS = [ITEMS[1], ITEMS[2], ITEMS[3], ...(SHOW_CAM_NANG ? [GUIDE_ITEM] : []), ITEMS[4]];

export function HeaderNav({ due = 0 }: { due?: number }) {
  const current = useCurrent([...ITEMS, GUIDE_ITEM, REVIEW, ...USER_ITEMS]);
  // Sổ từ / Ôn tập là trang con của tab Tiếng Đức (nằm trong menu xổ của nó) → sáng tab Tiếng Đức
  return <HeaderNavFrame current={current === REVIEW.href ? "/tieng-duc" : current} interactive due={due} />;
}

export function DeutschOnly({ children }: { children: ReactNode }) {
  const current = useCurrent([...ITEMS, REVIEW, ...USER_ITEMS]);
  return <div className={current === "/tieng-duc" || current === REVIEW.href ? "contents" : "hidden"}>{children}</div>;
}

function activeDeutschSub(pathname: string): string | undefined {
  if (pathname === "/ngu-phap" || pathname.startsWith("/ngu-phap/")) return "/ngu-phap";
  if (pathname === "/vocab/notebook" || pathname.startsWith("/vocab/notebook/")) return "/vocab/notebook";
  if (pathname === "/vocab" || pathname.startsWith("/vocab/")) return "/vocab";
  if (pathname === "/tra-cau") return "/tra-cau";
  if (pathname === "/blog" || pathname.startsWith("/blog/")) return "/blog";
  if (pathname === "/tieng-duc" || pathname.startsWith("/tieng-duc/")) return "/tieng-duc";
  return undefined;
}

function activeLaixeSub(pathname: string): string | undefined {
  if (pathname === "/lai-xe/thi-thu" || pathname.startsWith("/lai-xe/thi-thu/")) return "/lai-xe/thi-thu";
  if (
    pathname === "/lai-xe/hoc" ||
    pathname.startsWith("/lai-xe/hoc/") ||
    pathname === "/lai-xe/cau-sai" ||
    pathname.startsWith("/lai-xe/cau-sai/") ||
    pathname === "/lai-xe/danh-dau" ||
    pathname.startsWith("/lai-xe/danh-dau/")
  ) {
    return "/lai-xe/hoc";
  }
  return undefined;
}

function activeLidSub(pathname: string): string | undefined {
  if (pathname === "/leben-in-deutschland/thi-thu" || pathname.startsWith("/leben-in-deutschland/thi-thu/")) {
    return "/leben-in-deutschland/thi-thu";
  }
  if (pathname.startsWith("/leben-in-deutschland/")) {
    const seg = pathname.split("/")[2] ?? "";
    if (seg && seg !== "cai-dat" && seg !== "thong-ke" && seg !== "thi-thu") {
      return "/leben-in-deutschland/chu-de";
    }
  }
  return undefined;
}

function activeGuideSub(pathname: string): string | undefined {
  for (const href of GUIDE_SUB_ROUTES) {
    if (pathname === href || pathname.startsWith(href + "/")) return href;
  }
  if (pathname === "/cam-nang" || pathname.startsWith("/cam-nang/")) return "/cam-nang";
  return undefined;
}

type HeaderDropdownConfig = {
  menuLabel: string;
  groups: SubmenuGroup[];
  resolveActiveSub: (pathname: string) => string | undefined;
};

const HEADER_DROPDOWNS: Record<string, HeaderDropdownConfig> = {
  "/tieng-duc": {
    menuLabel: "Các mục học Tiếng Đức",
    groups: DEUTSCH_SUBMENU_GROUPS,
    resolveActiveSub: activeDeutschSub,
  },
  "/lai-xe": {
    menuLabel: "Các mục ôn thi Lái xe",
    groups: LAIXE_SUBMENU_GROUPS,
    resolveActiveSub: activeLaixeSub,
  },
  "/leben-in-deutschland": {
    menuLabel: "Các mục ôn thi Leben in Deutschland",
    groups: LID_SUBMENU_GROUPS,
    resolveActiveSub: activeLidSub,
  },
  "/cam-nang": {
    menuLabel: "Các mục Cẩm nang tại Đức",
    groups: GUIDE_SUBMENU_GROUPS,
    resolveActiveSub: activeGuideSub,
  },
};

function HeaderDropdownItem({
  href,
  label,
  menuLabel,
  active,
  groups,
  resolveActiveSub,
  badges,
}: {
  href: string;
  label: string;
  menuLabel: string;
  active: boolean;
  groups: SubmenuGroup[];
  resolveActiveSub: (pathname: string) => string | undefined;
  badges?: Partial<Record<string, number>>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const link = useRef<HTMLAnchorElement>(null);
  const pointer = useRef(""); // loại con trỏ của lần nhấn gần nhất: "mouse" | "touch" | "pen" | "" (bàn phím)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 150);
  };

  useEffect(() => () => clearTimeout(timer.current), []);

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      link.current?.focus(); // trả focus về tab đã mở menu
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const activeSub = resolveActiveSub(pathname);

  return (
    <div
      ref={box}
      className="relative flex h-full items-stretch"
      onPointerEnter={(e) => e.pointerType === "mouse" && show()}
      onPointerLeave={(e) => e.pointerType === "mouse" && hide()}
    >
      <Link
        ref={link}
        href={href}
        data-sec={secOf(href)}
        aria-current={active ? "page" : undefined}
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerDown={(e) => {
          pointer.current = e.pointerType;
        }}
        onClick={(e) => {
          // Màn cảm ứng (iPad ngang, laptop cảm ứng) không có hover: chạm lần 1 mở menu, chạm lần 2 mới vào trang
          const type = pointer.current;
          pointer.current = ""; // Enter bàn phím sau đó không bị coi là chạm
          if (type && type !== "mouse" && !open) {
            e.preventDefault();
            show();
            return;
          }
          setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            show();
          }
        }}
        className={`relative -mx-3 flex items-center px-3 text-sm whitespace-nowrap transition-colors duration-150 after:absolute after:inset-x-3 after:bottom-2 after:h-[3px] after:rounded-full after:transition-colors ${
          active ? "font-bold text-foreground after:bg-sec" : "font-semibold text-muted after:bg-transparent hover:text-foreground"
        }`}
      >
        {label}
      </Link>

      {open && (
        <div className="absolute top-full left-0 z-50 -ml-3 w-76 max-w-[calc(100vw-1.5rem)] pt-1.5">
          <div role="menu" aria-label={menuLabel} className="popover origin-top-left flex max-h-[calc(100dvh-5rem)] flex-col gap-0.5 overflow-y-auto">
            {groups.map((group, gi) => (
              <div key={group.label ?? gi} className="contents">
                {gi > 0 && <div className="menu-sep" />}
                {group.label && (
                  <p className="menu-label" aria-hidden>
                    {group.label}
                  </p>
                )}
                {group.items.map((sub) => {
                  const subActive = sub.href === activeSub;
                  const badge = badges?.[sub.href] ?? 0;
                  return (
                    <Link
                      key={sub.href}
                      href={sub.href}
                      role="menuitem"
                      aria-current={subActive ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className="menu-item items-start py-2"
                    >
                      <sub.icon className={`mt-0.5 size-4 shrink-0 ${subActive ? "" : "text-muted"}`} />
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        <span className="flex items-center gap-2 leading-tight">
                          <span className="truncate">{sub.label}</span>
                          {badge > 0 && (
                            <span className="flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-red-dark px-1 text-[11px] leading-none font-bold text-white tabular-nums">
                              {badge > 99 ? "99+" : badge}
                            </span>
                          )}
                        </span>
                        <span className="text-xs leading-snug font-normal text-muted">{sub.desc}</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function HeaderNavFrame({ current, interactive, due }: { current?: string; interactive?: boolean; due?: number }) {
  return (
    <nav aria-label="Các phần chính" className="flex h-full items-stretch gap-6 max-lg:hidden lg:mx-auto xl:gap-8">
      {HEADER_ITEMS.map((it) => {
        const on = it.href === current;
        const dropdown = HEADER_DROPDOWNS[it.href];
        if (dropdown) {
          return interactive ? (
            <HeaderDropdownItem
              key={it.href}
              href={it.href}
              label={it.label}
              menuLabel={dropdown.menuLabel}
              active={on}
              groups={dropdown.groups}
              resolveActiveSub={dropdown.resolveActiveSub}
              badges={it.href === "/tieng-duc" ? { [REVIEW.href]: due } : undefined}
            />
          ) : (
            <Link
              key={it.href}
              href={it.href}
              className="relative -mx-3 flex items-center px-3 text-sm font-medium whitespace-nowrap text-muted transition-colors duration-150 after:absolute after:inset-x-3 after:bottom-2 after:h-[3px] after:rounded-full after:bg-transparent after:transition-colors hover:text-foreground"
            >
              {it.label}
            </Link>
          );
        }
        return (
          <Link
            key={it.href}
            href={it.href}
            data-sec={secOf(it.href)}
            aria-current={on ? "page" : undefined}
            className={`relative -mx-3 flex items-center px-3 text-sm whitespace-nowrap transition-colors duration-150 after:absolute after:inset-x-3 after:bottom-2 after:h-[3px] after:rounded-full after:transition-colors ${on
              ? "font-bold text-foreground after:bg-sec"
              : "font-semibold text-muted after:bg-transparent hover:text-foreground"
              }`}
          >
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

function greetingNow() {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return "Chào buổi sáng";
  if (h >= 11 && h < 13) return "Chào buổi trưa";
  if (h >= 13 && h < 18) return "Chào buổi chiều";
  return "Chào buổi tối";
}
const subscribeMinute = (cb: () => void) => {
  const id = setInterval(cb, 60_000);
  return () => clearInterval(id);
};
function useGreeting() {
  return useSyncExternalStore(subscribeMinute, greetingNow, () => "Xin chào");
}

export function UserDropdown({ user, due = 0 }: { user: NavUser; due?: number }) {
  const admin = user.role === "admin";
  const greeting = useGreeting();
  const current = useCurrent([...ITEMS, ...LEARN_QUICK, ...GUIDE_QUICK, ...USER_ITEMS, ...(admin ? ADMIN_ITEMS : [])]);
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const hide = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 150);
  };

  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const trigger = <Avatar user={user} className="size-8 text-sm" />;

  const item = (it: Item) => (
    <Link
      key={it.href}
      href={it.href}
      role="menuitem"
      aria-current={it.href === current ? "page" : undefined}
      className="menu-item"
    >
      <it.icon className={`size-4 shrink-0 ${it.href === current ? "" : "text-muted"}`} />
      <span className="flex-1">{it.label}</span>
      {it.href === REVIEW.href && due > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-dark px-1.5 text-xs leading-none font-bold text-white tabular-nums">
          {due > 99 ? "99+" : due}
        </span>
      )}
    </Link>
  );

  return (
    <div ref={box} className="relative" onPointerEnter={(e) => e.pointerType === "mouse" && show()} onPointerLeave={(e) => e.pointerType === "mouse" && hide()}>
      <button
        type="button"
        className={`hit-44 flex cursor-pointer items-center rounded-full p-0.5 ring-2 transition-[box-shadow] ${open ? "ring-line-strong" : "ring-transparent hover:ring-line"}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Tài khoản ${user.name}`}
        onClick={() => setOpen((o) => !o)}
      >
        {trigger}
      </button>
      {open && (
        <div className="absolute top-full right-0 z-50 w-64 max-w-[calc(100vw-1.5rem)] pt-1.5">
          <div role="menu" className="popover flex max-h-[calc(100dvh-6rem)] flex-col gap-0.5 overflow-y-auto">
            <div className="flex items-center gap-2.5 px-3 pt-1.5 pb-2.5">
              <Avatar user={user} className="size-9 text-sm" />
              <div className="min-w-0">
                <p className="text-xs leading-tight text-muted">{greeting}</p>
                <p className="truncate text-sm leading-tight font-semibold">{user.name}</p>
              </div>
            </div>
            <div className="menu-sep" />
            {USER_ITEMS.map(item)}
            <div className="menu-sep" />
            {LEARN_QUICK.map(item)}
            {SHOW_CAM_NANG && (
              <>
                <div className="menu-sep" />
                {GUIDE_QUICK.map(item)}
              </>
            )}
            {admin && (
              <>
                <div className="menu-sep" />
                {ADMIN_ITEMS.map(item)}
              </>
            )}
            <div className="menu-sep" />
            <form action={logout}>
              <button
                role="menuitem"
                className="menu-item text-red-400 hover:bg-red-soft focus-visible:bg-red-soft"
              >
                <LogOut className="size-4" /> Đăng xuất
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
