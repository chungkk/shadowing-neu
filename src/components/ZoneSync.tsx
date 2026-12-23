"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { syncThemeColor, zoneOf } from "@/lib/theme";

/** Cập nhật data-zone trên <html> khi chuyển trang (nền trang và khối đậm theo khu vực) */
export default function ZoneSync() {
  const pathname = usePathname();
  useEffect(() => {
    const zone = zoneOf(pathname);
    if (zone) document.documentElement.setAttribute("data-zone", zone);
    else document.documentElement.removeAttribute("data-zone");
    syncThemeColor();
  }, [pathname]);

  // Next dựng lại <meta name="theme-color"> sau khi chuyển trang (màu mặc định) → đặt lại theo khu
  useEffect(() => {
    const observer = new MutationObserver(syncThemeColor);
    observer.observe(document.head, { childList: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
