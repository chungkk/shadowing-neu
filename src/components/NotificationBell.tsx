"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CheckCheck, Inbox } from "lucide-react";
import type { ComponentType } from "react";
import {
  ChristmasBellIcon as Bell,
  ChristmasBookIcon as BookOpen,
  ChristmasCarIcon as Car,
  ChristmasLidIcon as Landmark,
} from "./FestiveIcons";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { noticesFor, type Notice, type NoticeLink } from "@/lib/notifications";
import Mascot from "./Mascot";
import { IconButton } from "@/components/ui/Button";

const READ_KEY = "hallovn-notices-read";
/** Đã thấy (mở chuông) — như Facebook: mở chuông là tắt số đỏ, còn chấm "chưa đọc" từng mục giữ đến khi bấm vào */
const SEEN_KEY = "hallovn-notices-seen";

const SEC_ICON: Record<
  NonNullable<NoticeLink["sec"]>,
  ComponentType<{ className?: string }>
> = {
  de: BookOpen,
  laixe: Car,
  lid: Landmark,
};

function relativeTime(at: number, now: number): string {
  const mins = Math.floor(Math.max(0, now - at) / 60_000);
  if (mins < 1) return "vừa xong";
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "hôm qua";
  if (days < 30) return `${days} ngày trước`;
  return new Date(at).toLocaleDateString("vi-VN", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
}

/** Chuông thông báo ở thanh đầu trang: hộp thư (lời chào khi tạo tài khoản + thông báo chung), có chưa đọc / đã đọc */
export default function NotificationBell({
  user,
}: {
  user: { id: number; name: string; createdAt: number };
}) {
  const pathname = usePathname();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(0);
  const [read, setRead] = useLocalStorage<string[]>(
    `${READ_KEY}:${user.id}`,
    [],
  );
  const [seen, setSeen] = useLocalStorage<string[]>(
    `${SEEN_KEY}:${user.id}`,
    [],
  );
  const box = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const { name, createdAt } = user;
  const notices = useMemo(
    () => noticesFor({ name, createdAt }),
    [name, createdAt],
  );
  const readSet = useMemo(() => new Set(read), [read]);
  const unread = notices.filter((n) => !readSet.has(n.id)).length;
  // Số đỏ trên chuông: chỉ đếm thông báo chưa thấy (chưa mở chuông lần nào kể từ khi có)
  const unseen = notices.filter(
    (n) => !readSet.has(n.id) && !seen.includes(n.id),
  ).length;

  const markRead = useCallback(
    (ids: string[]) => {
      const next = [...new Set([...read, ...ids])].filter((id) =>
        notices.some((n) => n.id === id),
      );
      if (next.length !== read.length) setRead(next);
    },
    [read, notices, setRead],
  );

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) btnRef.current?.focus();
  }, []);

  // Chuyển trang thì đóng
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) =>
      !box.current?.contains(e.target as Node) && close();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(true);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const toggle = () => {
    if (open) return close();
    setNow(Date.now());
    setOpen(true);
    if (unseen) setSeen(notices.map((n) => n.id));
  };

  const item = (n: Notice) => {
    const fresh = !readSet.has(n.id);
    const cls = `relative flex gap-3 px-4 py-3.5 transition-colors ${fresh ? "bg-accent-soft/40" : ""}`;
    const body = (
      <>
        <span className="relative shrink-0">
          <span className="flex size-10 items-center justify-center rounded-full bg-card-2">
            <Mascot className="size-8" />
          </span>
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-start gap-2">
            <span className="flex-1 text-sm leading-snug font-bold text-foreground">
              {n.title}
            </span>
            {fresh && (
              <span
                className="mt-1.5 size-2 shrink-0 rounded-full bg-accent"
                aria-label="Chưa đọc"
              />
            )}
          </span>
          <span className="text-[13px] leading-relaxed text-muted">
            {n.body}
          </span>
          {n.links && (
            <span className="mt-1.5 flex flex-wrap gap-1.5">
              {n.links.map((l) => {
                const Icon = l.sec ? SEC_ICON[l.sec] : null;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    data-sec={l.sec}
                    onClick={() => {
                      markRead([n.id]);
                      close();
                    }}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line bg-card px-2.5 py-1 text-xs font-semibold text-foreground transition-colors hover:border-line-strong hover:bg-card-2"
                  >
                    {Icon && <Icon className="size-3.5 text-sec-text" />}
                    {l.label}
                  </Link>
                );
              })}
            </span>
          )}
          <span className="mt-0.5 text-[11px] text-muted">
            {relativeTime(n.at, now)}
          </span>
        </span>
      </>
    );
    return (
      <li key={n.id}>
        {n.href ? (
          <Link
            href={n.href}
            onClick={() => {
              markRead([n.id]);
              close();
            }}
            className={`${cls} hover:bg-card-2`}
          >
            {body}
          </Link>
        ) : (
          <div className={cls} onClick={() => markRead([n.id])}>
            {body}
          </div>
        )}
      </li>
    );
  };

  return (
    <div ref={box} className="md:relative">
      <IconButton
        ref={btnRef}
        type="button"
        className={`hit-44 relative size-9 rounded-lg transition-colors hover:bg-card-2 ${open ? "bg-card-2 text-foreground" : "text-muted hover:text-foreground"}`}
        aria-label={unseen ? `Thông báo — ${unseen} mới` : "Thông báo"}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={toggle}
      >
        <Bell className="size-[19px]" />
        {!!unseen && (
          <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red px-1 font-mono text-[10px] leading-none font-bold text-white tabular-nums ring-2 ring-background">
            {unseen > 9 ? "9+" : unseen}
          </span>
        )}
      </IconButton>

      {open && (
        <div
          id={panelId}
          className="absolute inset-x-3 top-full z-50 pt-1.5 md:inset-x-auto md:right-0 md:w-[360px] md:pt-2"
        >
          <div className="popover flex max-h-[min(76vh,34rem)] flex-col overflow-hidden p-0">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
              <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
                Thông báo
                {unread > 0 && (
                  <span className="rounded-md bg-accent-soft px-1.5 py-0.5 font-mono text-[11px] leading-none font-semibold text-accent-text tabular-nums">
                    {unread} mới
                  </span>
                )}
              </h2>
              {unread > 0 && (
                <button
                  type="button"
                  onClick={() => markRead(notices.map((n) => n.id))}
                  className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted transition-colors hover:bg-card-2 hover:text-foreground"
                >
                  <CheckCheck className="size-3.5" aria-hidden /> Đánh dấu đã
                  đọc
                </button>
              )}
            </div>

            {notices.length ? (
              <ul className="flex flex-col divide-y divide-line overflow-y-auto">
                {notices.map(item)}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-2 px-5 py-8 text-center">
                <span className="flex size-10 items-center justify-center rounded-xl bg-card-2 text-muted">
                  <Inbox className="size-5" aria-hidden />
                </span>
                <p className="text-sm font-semibold text-foreground">
                  Chưa có thông báo
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
