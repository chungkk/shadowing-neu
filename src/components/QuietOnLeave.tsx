"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";
import { stopSpeaking } from "@/lib/speak";

/**
 * Chuyển trang → tắt mọi tiếng đang phát. Next (cacheComponents) giữ trang vừa rời ở dạng ẩn chứ không gỡ khỏi DOM,
 * nên <audio> / <video> và giọng đọc ở đó vẫn chạy tiếp nếu không ai dừng.
 * Chạy lúc dọn dẹp (trước effect của trang mới) → không cắt tiếng trang mới tự đọc.
 * YouTube nằm trong iframe, không với tới từ đây: SentencePlayer / YouTubePlayer tự huỷ khi trang bị ẩn.
 */
export default function QuietOnLeave() {
  const pathname = usePathname();
  useLayoutEffect(
    () => () => {
      stopSpeaking();
      for (const m of document.querySelectorAll<HTMLMediaElement>("audio, video")) if (!m.paused) m.pause();
    },
    [pathname],
  );
  return null;
}
