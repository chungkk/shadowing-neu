"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { showLessonNow } from "../actions";

/** Còn bài đang thêm → tự tải lại số liệu mỗi 20 giây (chỉ khi đang mở tab) */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 20_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}

export function ShowNow({ id, title }: { id: number; title: string }) {
  const [busy, start] = useTransition();
  return (
    <Button type="button" size="sm" disabled={busy} aria-label={`Hiện ngay: ${title}`} title="Hiện với phụ đề đang có, máy vẫn sửa tiếp phía sau" onClick={() => start(() => showLessonNow(id))}>
      {busy ? "Đang lưu…" : "Hiện ngay"}
    </Button>
  );
}
