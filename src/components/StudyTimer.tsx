"use client";

import { useEffect, useRef, useState } from "react";
import { Timer } from "lucide-react";
import { clientApi } from "@/lib/client-api";

const IDLE_MS = 60_000; // không phát, không ghi âm, không thao tác quá lâu → ngừng tính
const SAVE_S = 30; // gửi server mỗi 30 giây học
const MAX_SEND = 600; // trần mỗi lần gửi của API

const clock = (t: number) => {
  const p = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h ? `${h}:${p(m)}:${p(t % 60)}` : `${m}:${p(t % 60)}`;
};

/**
 * Đồng hồ thời gian đã học bài này. Chỉ chạy khi tab đang hiện và người học đang phát / ghi âm (`busy`) hoặc vừa thao tác.
 * Có `source` (đã đăng nhập) → cộng dồn qua các lần học, lưu theo tài khoản; không có → chỉ tính lần mở này.
 * Tách riêng để nhịp mỗi giây không vẽ lại cả trình luyện.
 */
export default function StudyTimer({ source, busy }: { source: string | null; busy: boolean }) {
  const [base, setBase] = useState<number | null>(source ? null : 0); // đã lưu từ các lần trước; null = đang tải
  const [session, setSession] = useState(0);
  const busyRef = useRef(busy);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    let alive = true;
    let loaded = !source;
    let ms = 0; // thời gian học lần này
    let sent = 0; // số giây đã gửi server
    let last = Date.now();
    let lastActive = last;

    if (source)
      clientApi<{ seconds: number }>(`/progress/time?source=${encodeURIComponent(source)}`)
        .then((r) => alive && setBase(r.seconds))
        .catch(() => alive && setBase(0))
        .finally(() => {
          loaded = true;
        });

    const flush = () => {
      const n = Math.min(Math.floor(ms / 1000) - sent, MAX_SEND);
      if (!source || n < 1) return;
      sent += n;
      // keepalive: vẫn gửi được khi đang đóng tab; lỗi → gửi lại ở lần sau
      clientApi("/progress/time", { method: "POST", body: { source, seconds: n }, keepalive: true }).catch(() => {
        sent -= n;
      });
    };
    const tick = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(now - last, 2000); // máy ngủ / tab bị ngưng → không tính quãng đó
      last = now;
      if (document.visibilityState !== "visible" || (!busyRef.current && now - lastActive > IDLE_MS)) return;
      ms += dt;
      setSession(Math.floor(ms / 1000));
      // Chờ tải xong số cũ rồi mới gửi, để số tải về không gồm cả lần này
      if (loaded && Math.floor(ms / 1000) - sent >= SAVE_S) flush();
    }, 1000);
    const onActive = () => {
      lastActive = Date.now();
    };
    const onHide = () => {
      if (document.visibilityState === "hidden" && loaded) flush();
    };
    const events = ["pointerdown", "pointermove", "keydown", "wheel", "touchmove"] as const;
    events.forEach((e) => window.addEventListener(e, onActive, { passive: true }));
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    return () => {
      alive = false;
      clearInterval(tick);
      events.forEach((e) => window.removeEventListener(e, onActive));
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      flush(); // rời trang trong app
    };
  }, [source]);

  const text = base === null ? "–:––" : clock(base + session);
  return (
    <span
      role="timer"
      aria-live="off"
      aria-label={`Đã học bài này ${text}`}
      title={source ? "Tổng thời gian đã học bài này" : "Thời gian học lần này — đăng nhập để cộng dồn"}
      className="badge shrink-0 gap-1 border border-line bg-card-2 font-bold text-foreground tabular-nums"
    >
      <Timer className="size-3.5 text-muted" aria-hidden />
      {text}
    </span>
  );
}
