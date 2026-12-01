"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/**
 * Nút ← "thông minh": quay về đúng trang người dùng vừa rời để tới trang này (vd. trang kênh, trang trình độ,
 * danh sách đang lọc ?level=…) thay vì luôn về một trang cố định.
 *
 * `BackTracker` (gắn 1 lần ở layout) ghi lại mỗi lần đổi trang: { to: đường dẫn mới, from: trang trước kèm query }.
 * Ghi theo lúc đường dẫn thật sự đổi (không theo cú bấm link) → link chỉ mở popup (Đăng nhập…) hay bị hộp xác nhận chặn không ghi nhầm.
 * `useBackHref` chỉ dùng `from` khi trang đang mở đúng là `to` và `from` nằm trong danh sách cho phép;
 * còn lại (mở thẳng từ link ngoài, tab mới…) dùng `fallback` như cũ. Lưu trong sessionStorage → riêng từng tab.
 */

const KEY = "hv:nav-from";
const EVENT = "hv:nav-from";

type Entry = { to: string; from: string };

function read(): string | null {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Mẫu cho phép: kết thúc bằng "/" = mọi trang con của tiền tố đó; còn lại = đúng đường dẫn (bỏ query) */
function allowed(from: string, accept: readonly string[]) {
  const path = from.split(/[?#]/)[0];
  return accept.some((a) => (a.endsWith("/") ? path.startsWith(a) : path === a));
}

export function useBackHref(fallback: string, accept: readonly string[]): string {
  const pathname = usePathname();
  const raw = useSyncExternalStore(subscribe, read, () => null);
  if (!raw || !accept.length) return fallback;
  try {
    const { to, from } = JSON.parse(raw) as Entry;
    if (to === pathname && typeof from === "string" && from.startsWith("/") && !from.startsWith("//") && allowed(from, accept)) {
      return from;
    }
  } catch {
    // dữ liệu hỏng → dùng mặc định
  }
  return fallback;
}

/** Gắn 1 lần trong layout (trong <Suspense> vì đọc searchParams) */
export function BackTracker() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const prev = useRef<{ path: string; full: string } | null>(null);
  useEffect(() => {
    const p = prev.current;
    if (p && p.path !== pathname) {
      try {
        sessionStorage.setItem(KEY, JSON.stringify({ to: pathname, from: p.full } satisfies Entry));
        window.dispatchEvent(new Event(EVENT));
      } catch {
        // sessionStorage bị chặn → nút ← dùng trang mặc định
      }
    }
    prev.current = { path: pathname, full: pathname + (search ? `?${search}` : "") };
  }, [pathname, search]);
  return null;
}
