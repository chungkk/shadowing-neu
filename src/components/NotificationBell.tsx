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
  ChristmasReviewIcon as Layers,
} from "./FestiveIcons";
import { clientApi } from "@/lib/client-api";
import { noticesFor, OWN_NOTICE, type Notice, type NoticeLink } from "@/lib/notifications";
import Mascot from "./Mascot";
import { IconButton } from "@/components/ui/Button";

/** Khoá cũ lưu trên trình duyệt — chuyển lên server một lần rồi xoá */
const LEGACY_READ_KEY = "hallovn-notices-read";
const LEGACY_SEEN_KEY = "hallovn-notices-seen";

type NoticeState = { seen: string[]; read: string[] };

function takeLegacy(userId: number): NoticeState {
  const out: NoticeState = { seen: [], read: [] };
  try {
    for (const [k, field] of [
      [LEGACY_SEEN_KEY, "seen"],
      [LEGACY_READ_KEY, "read"],
    ] as const) {
      const key = `${k}:${userId}`;
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const v = JSON.parse(raw);
      if (Array.isArray(v)) out[field] = v.filter((x) => typeof x === "string");
      localStorage.removeItem(key);
    }
  } catch {}
  return out;
}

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
  due = 0,
  day,
}: {
  user: { id: number; name: string; createdAt: number };
  /** Số từ đến hạn ôn — > 0 thì thêm nhắc "Ôn N từ đến hạn" lên đầu (thay khối nhắc trên /tieng-duc) */
  due?: number;
  /** Ngày hiện tại YYYY-MM-DD (server) — id nhắc ôn đổi theo ngày: đọc rồi thì hết chấm đỏ tới hôm sau */
  day?: string;
}) {
  const pathname = usePathname();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(0);
  // Trạng thái đã thấy / đã đọc lưu trên server (dùng chung với app) — null khi chưa tải xong thì chưa hiện số đỏ
  const [state, setState] = useState<NoticeState | null>(null);
  const [own, setOwn] = useState<Notice[]>([]); // bài riêng vừa làm xong — chỉ server biết
  const read = useMemo(() => state?.read ?? [], [state]);
  const seen = useMemo(() => state?.seen ?? [], [state]);
  const box = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);

  const { name, createdAt } = user;
  const reviewId = due > 0 && day ? `review:${day}` : null;
  const notices = useMemo(() => {
    const list = [...own, ...noticesFor({ name, createdAt })].sort((a, b) => b.at - a.at);
    if (!reviewId) return list;
    const review: Notice = {
      id: reviewId,
      at: 0, // nhắc của hôm nay — hiện "Hôm nay" thay vì "x giờ trước"
      title: `Ôn ${due.toLocaleString("vi-VN")} từ đến hạn`,
      body: "Ôn đúng hạn để nhớ lâu và giữ chuỗi ngày học.",
      href: "/vocab/notebook?review=due",
      links: [{ href: "/vocab/notebook?review=due", label: "Ôn ngay", sec: "de" }],
      kind: "review",
    };
    return [review, ...list];
  }, [name, createdAt, reviewId, due, own]);
  const userId = user.id;
  const save = useCallback((patch: { seen?: string[] | "all"; read?: string[] | "all" }) => {
    clientApi<NoticeState>("/notices", { method: "POST", body: patch })
      .then(setState)
      .catch(() => {});
  }, []);

  const refresh = useCallback(() => {
    clientApi<NoticeState & { notices: Notice[] }>("/notices")
      .then((s) => {
        setState(s);
        setOwn(s.notices.filter((n) => OWN_NOTICE.test(n.id)));
        const legacy = takeLegacy(userId);
        if (legacy.seen.length || legacy.read.length) save(legacy);
      })
      .catch(() => {});
  }, [userId, save]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const readSet = useMemo(() => new Set(read), [read]);
  const unread = notices.filter((n) => !readSet.has(n.id)).length;
  // Số đỏ trên chuông: chỉ đếm thông báo chưa thấy (chưa mở chuông lần nào kể từ khi có)
  const unseen = state
    ? notices.filter((n) => !readSet.has(n.id) && !seen.includes(n.id)).length
    : 0;

  const markRead = useCallback(
    (ids: string[]) => {
      const fresh = ids.filter(
        (id) => !readSet.has(id) && notices.some((n) => n.id === id),
      );
      if (!fresh.length) return;
      setState((s) => ({
        seen: [...new Set([...(s?.seen ?? []), ...fresh])],
        read: [...new Set([...(s?.read ?? []), ...fresh])],
      }));
      save({ read: fresh });
    },
    [readSet, notices, save],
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
    if (unseen) {
      const ids = notices.map((n) => n.id);
      setState((s) => ({
        seen: [...new Set([...(s?.seen ?? []), ...ids])],
        read: s?.read ?? [],
      }));
      save({ seen: ids });
    } else refresh();
  };

  const item = (n: Notice) => {
    const fresh = !readSet.has(n.id);
    const cls = `relative flex gap-3 px-4 py-3.5 transition-colors ${fresh ? "bg-accent-soft/40" : ""}`;
    const body = (
      <>
        <span className="relative shrink-0">
          {n.kind === "review" ? (
            <span className="flex size-10 items-center justify-center rounded-full bg-accent-soft text-accent-text">
              <Layers className="size-5" />
            </span>
          ) : (
            <span className="flex size-10 items-center justify-center rounded-full bg-card-2">
              <Mascot className="size-8" />
            </span>
          )}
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
            {n.kind === "review" ? "Hôm nay" : relativeTime(n.at, now)}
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
          <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-dark px-1 font-mono text-[10px] leading-none font-bold text-white tabular-nums ring-2 ring-background">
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
