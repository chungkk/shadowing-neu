"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { BUILD, markOutdated } from "@/lib/nav-signal";

const IDLE_MS = 60_000; // im lặng lâu hơn mức này rồi mới thao tác lại = "vừa quay lại"
const PING_TIMEOUT_MS = 5000;

/**
 * Để không một lúc thì kết nối tới server đã đóng và bản tải trước của các link đã hết hạn → cú bấm đầu tiên phải chờ lại từ đầu.
 * Ngay khi người dùng quay lại (hiện tab, rê chuột, chạm, gõ phím) — trước khi kịp bấm — mở lại kết nối,
 * hỏi server có bản mới không và tải trước lại các trang trên menu. Đang để không thì không gửi gì.
 */
export default function KeepWarm() {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();

    const warm = async () => {
      try {
        const res = await fetch("/api/build", { cache: "no-store", signal: AbortSignal.timeout(PING_TIMEOUT_MS) });
        if (!res.ok) return;
        const { build } = (await res.json()) as { build?: string };
        if (build && build !== BUILD) return markOutdated(); // bản tải trước của bản cũ không dùng được nữa
      } catch {
        return; // mất mạng / kết nối cũ đã chết: lần bấm sau trình duyệt tự mở kết nối mới
      }
      // Chỉ menu trên / thanh dưới: đây là các link luôn được Next tải trước, không đụng link prefetch={false} trong trang
      const links = document.querySelectorAll<HTMLAnchorElement>('.site-header a[href^="/"], .bottom-nav a[href^="/"]');
      const hrefs = new Set<string>();
      links.forEach((a) => a.offsetParent && hrefs.add(a.pathname)); // ẩn theo cỡ màn hình → bỏ
      hrefs.delete(location.pathname);
      hrefs.forEach((h) => router.prefetch(h)); // còn hạn thì Next không gửi request
    };

    const onActive = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      const idle = now - last;
      last = now;
      if (idle > IDLE_MS) void warm();
    };

    const events = ["pointermove", "pointerdown", "keydown", "touchstart", "scroll", "focus", "pageshow", "online"] as const;
    events.forEach((e) => window.addEventListener(e, onActive, { passive: true }));
    document.addEventListener("visibilitychange", onActive);
    return () => {
      events.forEach((e) => window.removeEventListener(e, onActive));
      document.removeEventListener("visibilitychange", onActive);
    };
  }, [router]);
  return null;
}
