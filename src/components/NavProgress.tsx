"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { NAV_START } from "@/lib/nav-signal";

const SHOW_AFTER_MS = 100; // trang mở nhanh hơn mức này thì không cần hiện gì
const DONE_MS = 300; // khớp nav-progress-done (styles/motion/animations.css)
const GIVE_UP_MS = 20_000; // chuyển trang bị huỷ (vd. server đưa về đúng trang cũ) → tự ẩn

/** Thanh mảnh trên cùng: hiện khi bấm link mà trang mới chưa kịp mở, để biết cú bấm đã được nhận. Trang mở thì đầy thanh rồi mờ đi */
export default function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = pathname + (search ? `?${search}` : "");
  const [from, setFrom] = useState<string | null>(null); // trang đang đứng lúc thanh hiện; đổi trang → đầy thanh rồi ẩn

  useEffect(() => {
    let show: ReturnType<typeof setTimeout> | undefined;
    let stop: ReturnType<typeof setTimeout> | undefined;
    const clear = () => {
      clearTimeout(show);
      clearTimeout(stop);
    };
    const onStart = (e: Event) => {
      clear();
      setFrom(null);
      if ((e as CustomEvent<string>).detail === here) return; // cùng trang, chỉ đổi #mục
      show = setTimeout(() => setFrom(here), SHOW_AFTER_MS);
      stop = setTimeout(() => setFrom(null), GIVE_UP_MS);
    };
    // Bấm Back về trang được trình duyệt giữ nguyên trong bộ nhớ → không để thanh kẹt lại
    const onShow = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      clear();
      setFrom(null);
    };
    window.addEventListener(NAV_START, onStart);
    window.addEventListener("pageshow", onShow);
    return () => {
      clear();
      window.removeEventListener(NAV_START, onStart);
      window.removeEventListener("pageshow", onShow);
    };
  }, [here]);

  const done = from !== null && from !== here;
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setFrom(null), DONE_MS);
    return () => clearTimeout(t);
  }, [done]);

  if (from === null) return null;
  return (
    <div role="status" className="nav-progress" data-done={done || undefined}>
      {!done && <span className="sr-only">Đang mở trang</span>}
    </div>
  );
}
