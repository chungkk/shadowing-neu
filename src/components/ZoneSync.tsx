"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { zoneOf } from "@/lib/theme";

/** Cập nhật data-zone trên <html> khi chuyển trang (màu dải header/footer theo khu vực) */
export default function ZoneSync() {
  const pathname = usePathname();
  useEffect(() => {
    const zone = zoneOf(pathname);
    if (zone) document.documentElement.setAttribute("data-zone", zone);
    else document.documentElement.removeAttribute("data-zone");
  }, [pathname]);
  return null;
}
