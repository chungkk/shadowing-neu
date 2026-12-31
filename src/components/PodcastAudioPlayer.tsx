"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Headphones, Pause, Play } from "lucide-react";
import type { PlayerHandle } from "@/lib/player";
import { PODCAST_FALLBACK_THUMB } from "@/lib/media";
import { formatTime } from "@/lib/subtitles";
import type { YouTubePlayState } from "./YouTubePlayer";

/**
 * Trình phát bài podcast: thẻ <audio> phát thẳng file gốc từ máy chủ podcast (không đi qua VPS),
 * cùng giao diện PlayerHandle với YouTubePlayer để ShadowPlayer / nghe thử ở admin dùng chung.
 * Thẻ ngang gọn (ảnh bìa vuông + tên + thanh tua) để nhường chỗ cho ô gõ Chính tả trên điện thoại.
 * Link audio lỗi (máy chủ podcast đổi / hết hạn link) → xin server lấy lại link mới từ RSS 1 lần rồi phát tiếp đúng chỗ.
 */
export default function PodcastAudioPlayer({
  audioUrl,
  title,
  channel,
  coverUrl,
  sourceHref,
  lessonId,
  onReady,
  onStateChange,
}: {
  audioUrl: string;
  title?: string;
  channel?: string | null;
  coverUrl?: string | null;
  sourceHref?: string | null;
  lessonId?: number; // có → được xin link audio mới khi link cũ lỗi
  onReady: (handle: PlayerHandle) => void;
  onStateChange?: (state: YouTubePlayState) => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [src, setSrc] = useState(audioUrl);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState("");
  const onReadyRef = useRef(onReady);
  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => {
    onReadyRef.current = onReady;
    onStateChangeRef.current = onStateChange;
  });
  // Tua / tốc độ đặt trước khi file sẵn sàng → áp dụng khi có metadata (và sau khi đổi sang link mới)
  const pendingSeekRef = useRef<number | null>(null);
  const rateRef = useRef(1);
  const resumeRef = useRef(false);
  const refreshedRef = useRef(false);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    onReadyRef.current({
      play: () => {
        setError("");
        void a.play().catch(() => {});
      },
      pause: () => a.pause(),
      seek: (t) => {
        if (a.readyState >= 1) a.currentTime = t;
        else pendingSeekRef.current = t;
        setTime(t);
      },
      getTime: () => (a.readyState >= 1 ? a.currentTime : (pendingSeekRef.current ?? a.currentTime)),
      setRate: (r) => {
        rateRef.current = r;
        a.playbackRate = r;
        a.preservesPitch = true;
      },
    });
    // Rời trang chỉ làm trang ẩn đi, thẻ <audio> vẫn phát tiếp → tự dừng (kể cả lượt đang chờ link mới)
    return () => {
      resumeRef.current = false;
      a.pause();
    };
  }, []);

  const onLoadedMetadata = () => {
    const a = audioRef.current!;
    setDuration(Number.isFinite(a.duration) ? a.duration : 0);
    a.playbackRate = rateRef.current;
    if (pendingSeekRef.current !== null) {
      a.currentTime = pendingSeekRef.current;
      pendingSeekRef.current = null;
    }
    if (resumeRef.current) {
      resumeRef.current = false;
      void a.play().catch(() => {});
    }
  };

  const onError = async () => {
    const a = audioRef.current!;
    if (!lessonId || refreshedRef.current) {
      setError("Không phát được audio của podcast. Thử tải lại trang sau ít phút.");
      return;
    }
    refreshedRef.current = true;
    pendingSeekRef.current = a.currentTime || time;
    resumeRef.current = playing;
    try {
      const res = await fetch(`/api/v1/lessons/${lessonId}/refresh-audio`, { method: "POST" });
      const data = (await res.json().catch(() => ({}))) as { audioUrl?: string; error?: string };
      if (!res.ok || !data.audioUrl) throw new Error(data.error);
      setSrc(data.audioUrl);
    } catch (e) {
      setError((e as Error).message || "Không phát được audio của podcast.");
    }
  };

  const toggle = () => {
    const a = audioRef.current;
    if (!a) return;
    if (a.paused) void a.play().catch(() => {});
    else a.pause();
  };

  return (
    <div className="flex items-center gap-3 bg-card p-3 sm:gap-4 sm:p-4">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={onLoadedMetadata}
        onDurationChange={(e) => Number.isFinite(e.currentTarget.duration) && setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onPlay={() => {
          setPlaying(true);
          onStateChangeRef.current?.("playing");
        }}
        onPause={(e) => {
          setPlaying(false);
          // Hết bài: trình duyệt báo "pause" rồi "ended" → chỉ báo "ended"
          if (!e.currentTarget.ended) onStateChangeRef.current?.("paused");
        }}
        onEnded={() => {
          setPlaying(false);
          onStateChangeRef.current?.("ended");
        }}
        onError={onError}
      />
      <button
        type="button"
        onClick={toggle}
        className="group relative size-16 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-line bg-card-2 sm:size-20"
        aria-label={playing ? "Dừng" : "Phát"}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverUrl || PODCAST_FALLBACK_THUMB} alt="" className="size-full object-cover" />
        <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 data-[playing=false]:opacity-100" data-playing={playing}>
          {playing ? <Pause className="size-6" aria-hidden /> : <Play className="size-6" aria-hidden />}
        </span>
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-muted">
          <Headphones className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{channel || "Podcast"}</span>
          {playing && (
            <span className="flex h-3 items-end gap-0.5" aria-hidden>
              {[0, 150, 300].map((d) => (
                <span key={d} className="w-0.5 rounded-full bg-accent motion-safe:animate-pulse" style={{ height: `${50 + d / 6}%`, animationDelay: `${d}ms` }} />
              ))}
            </span>
          )}
          {sourceHref && (
            <a href={sourceHref} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex shrink-0 items-center gap-1 text-link hover:underline">
              Nguồn <ExternalLink className="size-3" aria-hidden />
            </a>
          )}
        </div>
        {title && <p className="line-clamp-1 text-sm font-semibold text-foreground sm:line-clamp-2">{title}</p>}
        <div className="flex items-center gap-2 text-xs text-muted tabular-nums">
          <span className="w-10 shrink-0">{formatTime(time)}</span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={Math.min(time, duration || 0)}
            onChange={(e) => {
              const a = audioRef.current;
              const t = Number(e.target.value);
              if (a && a.readyState >= 1) a.currentTime = t;
              setTime(t);
            }}
            disabled={!duration}
            aria-label="Tua audio"
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--color-accent)]"
          />
          <span className="w-10 shrink-0 text-right">{duration ? formatTime(duration) : "--:--"}</span>
        </div>
        {error && (
          <p role="alert" className="text-xs font-semibold text-coral-text">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
