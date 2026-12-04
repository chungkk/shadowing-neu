"use client";

import { useSyncExternalStore } from "react";

const noop = () => () => {};

/** Nhãn "Sắp có hiệu lực" — tính theo ngày trên máy người xem (trang được prerender tĩnh) */
export default function UpcomingBadge({ effective }: { effective: string }) {
  const upcoming = useSyncExternalStore(
    noop,
    () => effective > new Date().toISOString().slice(0, 10),
    () => false,
  );
  if (!upcoming) return null;
  return <span className="badge badge-accent text-[11px] font-bold">Sắp có hiệu lực</span>;
}
