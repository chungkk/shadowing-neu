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
import { CheckCheck, ChevronDown, Trash2 } from "lucide-react";
import type { ComponentType } from "react";
import {
  ChristmasBellIcon as Bell,
  ChristmasBookIcon as BookOpen,
  ChristmasCarIcon as Car,
  ChristmasLidIcon as Landmark,
  ChristmasReviewIcon as Layers,
} from "./FestiveIcons";
import { clientApi } from "@/lib/client-api";
import type { Notice, NoticeLink } from "@/lib/notifications";
import Mascot from "./Mascot";
import { Button, IconButton } from "@/components/ui/Button";

/** Khoá cũ lưu trên trình duyệt — chuyển lên server một lần rồi xoá */
const LEGACY_READ_KEY = "hallovn-notices-read";
const LEGACY_SEEN_KEY = "hallovn-notices-seen";

type NoticeState = { seen: string[]; read: string[]; deleted: string[] };
type InboxData = NoticeState & { notices: Notice[] };
/** Thời gian còn hoàn tác được sau khi xoá */
const UNDO_MS = 7000;
const add = (list: string[], ids: string[]) => [...new Set([...list, ...ids])];

function takeLegacy(userId: number) {
  const out: { seen: string[]; read: string[] } = { seen: [], read: [] };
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

/**
 * Chuông thông báo ở thanh đầu trang: hộp thư. Mỗi thông báo là một thư: bấm để mở ra đọc, đọc xong xoá được (có hoàn tác).
 * Thư và trạng thái lấy từ server nên khớp với app; riêng nhắc ôn từ do web tự thêm.
 */
export default function NotificationBell({
  userId,
  due = 0,
  day,
}: {
  userId: number;
  /** Số từ đến hạn ôn — > 0 thì thêm nhắc "Ôn N từ đến hạn" lên đầu (thay khối nhắc trên /tieng-duc) */
  due?: number;
  /** Ngày hiện tại YYYY-MM-DD (server) — id nhắc ôn đổi theo ngày: đọc hay xoá rồi thì hôm sau mới nhắc lại */
  day?: string;
}) {
  const pathname = usePathname();
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(0);
  const [inbox, setInbox] = useState<InboxData | null>(null); // null: chưa tải xong, chưa hiện số đỏ
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null); // thư đang mở đọc
  const [undo, setUndo] = useState<string[]>([]); // thư vừa xoá, còn hoàn tác được
  const box = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const edits = useRef(0); // đang tải mà người học vừa đọc / xoá thì bỏ kết quả tải cũ
  const queue = useRef<Promise<unknown>>(Promise.resolve()); // ghi lần lượt: xoá rồi hoàn tác không bị đảo thứ tự

  const reviewId = due > 0 && day ? `review:${day}` : null;
  const notices = useMemo(() => {
    if (!inbox) return [];
    const review: Notice[] = reviewId
      ? [
          {
            id: reviewId,
            at: 0, // nhắc của hôm nay — hiện "Hôm nay" thay vì "x giờ trước"
            title: `Ôn ${due.toLocaleString("vi-VN")} từ đến hạn`,
            body: "Ôn đúng hạn để nhớ lâu và giữ chuỗi ngày học.",
            links: [{ href: "/vocab/notebook?review=due", label: "Ôn ngay", sec: "de" }],
            kind: "review",
          },
        ]
      : [];
    return [...review, ...inbox.notices].filter((n) => !inbox.deleted.includes(n.id));
  }, [inbox, reviewId, due]);

  const refresh = useCallback(() => {
    const started = edits.current;
    queue.current
      .then(() => clientApi<InboxData>("/notices"))
      .then((data) => {
        setFailed(false);
        const legacy = takeLegacy(userId);
        if (legacy.seen.length || legacy.read.length) {
          data = { ...data, seen: add(data.seen, [...legacy.seen, ...legacy.read]), read: add(data.read, legacy.read) };
          queue.current = clientApi("/notices", { method: "POST", body: legacy }).catch(() => {});
        }
        if (edits.current === started) setInbox(data);
      })
      .catch(() => setFailed(true));
  }, [userId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** Đổi ngay trên màn hình rồi ghi lên server; ghi lỗi thì tải lại cho đúng với server */
  const update = useCallback((patch: Partial<NoticeState> & { restored?: string[] }) => {
    edits.current++;
    const { seen = [], read = [], deleted = [], restored = [] } = patch;
    setInbox(
      (s) =>
        s && {
          ...s,
          seen: add(s.seen, [...seen, ...read, ...deleted]),
          read: add(s.read, read),
          deleted: add(s.deleted, deleted).filter((id) => !restored.includes(id)),
        },
    );
    queue.current = queue.current.then(() =>
      clientApi("/notices", { method: "POST", body: patch, keepalive: true }).catch(
        () => void setTimeout(refresh),
      ),
    );
  }, [refresh]);

  const isRead = (n: Notice) => !!inbox?.read.includes(n.id);
  const unread = notices.filter((n) => !isRead(n));
  const readOnes = notices.filter(isRead);
  // Số đỏ trên chuông: chỉ đếm thư chưa thấy (chưa mở chuông lần nào kể từ khi có)
  const unseen = unread.filter((n) => !inbox?.seen.includes(n.id)).length;

  const markRead = (list: Notice[]) => {
    const ids = list.filter((n) => !isRead(n)).map((n) => n.id);
    if (ids.length) update({ read: ids });
  };

  const remove = (list: Notice[]) => {
    const ids = list.map((n) => n.id);
    update({ deleted: ids });
    setUndo(ids);
    setOpenId(null);
    panelRef.current?.focus(); // nút vừa bấm biến mất, giữ bàn phím trong hộp thư
  };

  const restore = () => {
    update({ restored: undo });
    setUndo([]);
    panelRef.current?.focus();
  };

  useEffect(() => {
    if (!undo.length) return;
    const t = setTimeout(() => setUndo([]), UNDO_MS);
    return () => clearTimeout(t);
  }, [undo]);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setUndo([]);
    if (restoreFocus) btnRef.current?.focus();
  }, []);

  // Chuyển trang thì đóng
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (open) setOpen(false);
    if (undo.length) setUndo([]);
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
    // Mở sẵn thư mới nhất chưa đọc: nút của nó bấm được ngay
    const first = unread[0];
    setOpenId(first?.id ?? null);
    if (first) update({ seen: notices.map((n) => n.id), read: [first.id] });
    else refresh();
  };

  const item = (n: Notice) => {
    const fresh = !isRead(n);
    const expanded = openId === n.id;
    const bodyId = `${panelId}-${n.id}`;
    return (
      <li key={n.id} className={expanded ? "bg-card-2/60" : ""}>
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={expanded ? bodyId : undefined}
          onClick={() => {
            setOpenId(expanded ? null : n.id);
            markRead([n]);
          }}
          className={`flex w-full cursor-pointer gap-3 px-4 text-left transition-colors hover:bg-card-2 ${expanded ? "pt-3.5 pb-1" : "py-3.5"}`}
        >
          {n.kind === "review" ? (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent-text">
              <Layers className="size-5" />
            </span>
          ) : (
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-card-2">
              <Mascot className="size-8" />
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex items-start gap-2">
              <span
                className={`flex-1 text-sm leading-snug text-foreground ${fresh ? "font-bold" : "font-medium"} ${expanded ? "" : "truncate"}`}
              >
                {n.title}
              </span>
              {fresh && (
                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent">
                  <span className="sr-only">Chưa đọc</span>
                </span>
              )}
              <ChevronDown
                className={`mt-0.5 size-4 shrink-0 text-muted transition-transform ${expanded ? "rotate-180" : ""}`}
                aria-hidden
              />
            </span>
            {!expanded && (
              <span className="truncate text-[13px] text-muted">{n.body}</span>
            )}
            <span className="text-[11px] text-muted">
              {n.kind === "review" ? "Hôm nay" : relativeTime(n.at, now)}
            </span>
          </span>
        </button>
        {expanded && (
          <div id={bodyId} className="pr-4 pb-3 pl-[68px]">
            <p className="text-[13px] leading-relaxed wrap-break-word text-foreground">
              {n.body}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {n.links?.map((l) => {
                const Icon = l.sec ? SEC_ICON[l.sec] : null;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    data-sec={l.sec}
                    onClick={() => close()}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:border-line-strong hover:bg-card-2"
                  >
                    {Icon && <Icon className="size-3.5 text-sec-text" />}
                    {l.label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={() => remove([n])}
                aria-label={`Xoá thông báo: ${n.title}`}
                className="ml-auto inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:bg-card-2 hover:text-foreground"
              >
                <Trash2 className="size-3.5" aria-hidden /> Xoá
              </button>
            </div>
          </div>
        )}
      </li>
    );
  };

  const footBtn =
    "inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted transition-colors hover:bg-card-2 hover:text-foreground";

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
          ref={panelRef}
          tabIndex={-1}
          role="region"
          aria-label="Hộp thư thông báo"
          className="absolute inset-x-3 top-full z-50 pt-1.5 outline-none md:inset-x-auto md:right-0 md:w-[380px] md:pt-2"
        >
          <div className="popover flex max-h-[min(76vh,34rem)] flex-col overflow-hidden p-0">
            <div className="flex min-h-12 items-center gap-2 border-b border-line px-4 py-2">
              <h2 className="text-sm font-bold text-foreground">Thông báo</h2>
              {unread.length > 0 && (
                <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[11px] leading-none font-semibold text-accent-text tabular-nums">
                  {unread.length} chưa đọc
                </span>
              )}
            </div>

            {notices.length ? (
              <ul className="flex min-h-0 flex-col divide-y divide-line overflow-y-auto">
                {notices.map(item)}
              </ul>
            ) : (
              <div className="flex flex-col items-center gap-3 px-5 py-8 text-center">
                <Mascot className="size-14" />
                <p className="text-sm font-semibold text-foreground">
                  {inbox
                    ? "Không có thông báo nào"
                    : failed
                      ? "Chưa tải được thông báo"
                      : "Đang tải…"}
                </p>
                {!inbox && failed && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setFailed(false);
                      refresh();
                    }}
                  >
                    Thử lại
                  </Button>
                )}
              </div>
            )}

            <div role="status">
              {undo.length > 0 && (
                <div className="flex items-center justify-between gap-2 border-t border-line py-1.5 pr-2 pl-4 text-[13px] text-foreground">
                  Đã xoá {undo.length} thông báo
                  <button
                    type="button"
                    onClick={restore}
                    className="min-h-9 cursor-pointer rounded-lg px-2 font-semibold text-accent-text transition-colors hover:bg-card-2"
                  >
                    Hoàn tác
                  </button>
                </div>
              )}
            </div>
            {!undo.length && notices.length > 1 && (
              <div className="flex items-center justify-between gap-2 border-t border-line px-2 py-1.5">
                {unread.length > 0 && (
                  <button
                    type="button"
                    onClick={() => markRead(notices)}
                    className={footBtn}
                  >
                    <CheckCheck className="size-3.5" aria-hidden /> Đánh dấu đã
                    đọc
                  </button>
                )}
                {readOnes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => remove(readOnes)}
                    className={`${footBtn} ml-auto`}
                  >
                    <Trash2 className="size-3.5" aria-hidden /> Xoá đã đọc
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
