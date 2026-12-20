"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones } from "lucide-react";

/** Một câu để phát: YouTube (`yt` = id video) hoặc file audio podcast (`audio` = URL), từ `start` tới `end` giây */
export type Track = { key: string; yt?: string; audio?: string; start: number; end: number };

/** Trình phát YouTube một lần tạo, đổi video bằng loadVideoById (không dựng lại iframe → chuyển câu nhanh, giữ quyền tự phát) */
type YT = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  loadVideoById(o: { videoId: string; startSeconds?: number }): void;
  getCurrentTime(): number;
  setPlaybackRate(r: number): void;
  destroy(): void;
};
type YTCtor = new (
  el: HTMLElement,
  o: { videoId: string; playerVars?: Record<string, number | string>; events?: { onReady?: () => void; onStateChange?: (e: { data: number }) => void } },
) => YT;

let api: Promise<YTCtor> | null = null;
function loadApi(): Promise<YTCtor> {
  const w = window as unknown as { YT?: { Player?: YTCtor }; onYouTubeIframeAPIReady?: () => void };
  if (w.YT?.Player) return Promise.resolve(w.YT.Player);
  api ??= new Promise((resolve, reject) => {
    const prev = w.onYouTubeIframeAPIReady;
    w.onYouTubeIframeAPIReady = () => {
      prev?.();
      resolve(w.YT!.Player!);
    };
    // Trang khác (YouTubePlayer) đã chèn script → chỉ chờ callback
    if (document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) return;
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      api = null;
      s.remove();
      reject(new Error("Không tải được trình phát YouTube"));
    };
    document.head.appendChild(s);
  });
  return api;
}

const LEAD = 0.25; // bắt đầu sớm một chút: phụ đề hay lệch muộn, tránh mất âm đầu
const TAIL = 0.45; // nghe hết hơi cuối câu rồi mới dừng

/**
 * Phát đúng đoạn của một câu rồi báo `onDone`. Đổi `track` / `round` (nghe lại) = phát câu đó từ đầu.
 * `paused` do nút điều khiển bên ngoài; người dùng bấm dừng / phát ngay trên video thì báo lại qua `onPaused`.
 */
export default function SentencePlayer({
  track,
  round,
  paused,
  rate,
  title,
  onDone,
  onPaused,
}: {
  track: Track;
  title?: string; // tên tập (thẻ podcast)
  round: number;
  paused: boolean;
  rate: number;
  onDone: () => void;
  onPaused: (paused: boolean) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const yt = useRef<{ player: YT; video: string } | null>(null);
  const ytReady = useRef<Promise<YT> | null>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const done = useRef(false); // câu hiện tại đã báo xong (không báo lần hai, bỏ qua sự kiện "dừng" do chính mình gây ra)
  const [failed, setFailed] = useState<{ key: string; msg: string } | null>(null); // lỗi của câu nào (đổi câu là hết)
  const error = failed?.key === track.key ? failed.msg : "";
  const cb = useRef({ onDone, onPaused, paused, rate });
  useEffect(() => {
    cb.current = { onDone, onPaused, paused, rate };
  });

  /** Tạo trình phát YouTube lần đầu cần (video đầu tiên), các lần sau dùng lại */
  const ensureYt = (videoId: string, start: number): Promise<YT> => {
    ytReady.current ??= loadApi().then(
      (Player) =>
        new Promise<YT>((resolve) => {
          const el = document.createElement("div");
          host.current?.appendChild(el);
          const p = new Player(el, {
            videoId,
            playerVars: { playsinline: 1, rel: 0, modestbranding: 1, autoplay: 1, start: Math.floor(start), cc_load_policy: 0 },
            events: {
              onReady: () => {
                yt.current = { player: p, video: videoId };
                resolve(p);
              },
              onStateChange: (e) => {
                if (done.current) return;
                if (e.data === 1) cb.current.onPaused(false);
                else if (e.data === 2) cb.current.onPaused(true);
              },
            },
          });
        }),
    );
    return ytReady.current;
  };

  // Phát câu mới / nghe lại
  useEffect(() => {
    done.current = false;
    const from = Math.max(0, track.start - LEAD);
    const until = track.end + TAIL;
    const finish = () => {
      if (done.current) return;
      done.current = true;
      cb.current.onDone();
    };

    if (track.audio) {
      yt.current?.player.pauseVideo();
      const a = audio.current;
      if (!a) return;
      const go = () => {
        a.currentTime = from;
        a.playbackRate = cb.current.rate;
        if (!cb.current.paused) void a.play().catch(() => cb.current.onPaused(true));
      };
      const tick = () => {
        if (a.currentTime >= until) {
          a.pause();
          finish();
        }
      };
      const onPlay = () => !done.current && cb.current.onPaused(false);
      const onPause = () => !done.current && cb.current.onPaused(true);
      const onError = () => setFailed({ key: track.key, msg: "Không mở được file audio của tập này." });
      a.addEventListener("timeupdate", tick);
      a.addEventListener("play", onPlay);
      a.addEventListener("pause", onPause);
      a.addEventListener("error", onError);
      if (a.getAttribute("src") !== track.audio) {
        a.src = track.audio;
        a.addEventListener("loadedmetadata", go, { once: true });
        a.load();
      } else if (a.readyState >= 1) go();
      else a.addEventListener("loadedmetadata", go, { once: true });
      return () => {
        a.removeEventListener("timeupdate", tick);
        a.removeEventListener("play", onPlay);
        a.removeEventListener("pause", onPause);
        a.removeEventListener("error", onError);
        a.removeEventListener("loadedmetadata", go);
      };
    }

    audio.current?.pause();
    const videoId = track.yt!;
    let alive = true;
    let timer = 0;
    const fresh = !ytReady.current;
    ensureYt(videoId, from)
      .then((p) => {
        if (!alive) return;
        const cur = yt.current!;
        if (!fresh) {
          if (cur.video === videoId) p.seekTo(from, true);
          else p.loadVideoById({ videoId, startSeconds: from });
          cur.video = videoId;
        } else p.seekTo(from, true);
        p.setPlaybackRate(cb.current.rate);
        if (cb.current.paused) p.pauseVideo();
        else p.playVideo();
        // YouTube không có sự kiện thời gian → hỏi 10 lần / giây, quá cuối câu thì dừng
        timer = window.setInterval(() => {
          if (p.getCurrentTime() >= until) {
            p.pauseVideo();
            window.clearInterval(timer);
            finish();
          }
        }, 100);
      })
      .catch((e: Error) => alive && setFailed({ key: track.key, msg: e.message }));
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [track.key, round]); // eslint-disable-line react-hooks/exhaustive-deps -- chỉ phát lại khi đổi câu / nghe lại (danh sách tải thêm không làm phát lại)

  // Nút Dừng / Phát bên ngoài
  useEffect(() => {
    if (track.audio) {
      const a = audio.current;
      if (!a) return;
      if (paused) a.pause();
      else if (a.paused && !done.current) void a.play().catch(() => {});
      return;
    }
    const p = yt.current?.player;
    if (!p) return;
    if (paused) p.pauseVideo();
    else if (!done.current) p.playVideo();
  }, [paused, track.audio]);

  useEffect(() => {
    yt.current?.player.setPlaybackRate(rate);
    if (audio.current) audio.current.playbackRate = rate;
  }, [rate]);

  // Rời trang / đóng trình phát → huỷ iframe
  useEffect(
    () => () => {
      void ytReady.current?.then((p) => p.destroy()).catch(() => {});
      ytReady.current = null;
      yt.current = null;
    },
    [],
  );

  return (
    // Video: giới hạn theo bề ngang (≈ 34vh / 42vh chiều cao) để không chiếm hết màn khi dính trên đầu. Podcast: thẻ thấp
    <div
      className={`relative mx-auto w-full overflow-hidden rounded-[var(--radius)] border border-line ${
        track.audio ? "h-16 bg-card-2" : "aspect-video max-w-[60vh] bg-black sm:max-w-[75vh]"
      }`}
    >
      <div ref={host} className={`absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full ${track.audio ? "invisible" : ""}`} />
      <audio ref={audio} preload="metadata" className="hidden" />
      {track.audio && (
        <div className="absolute inset-0 flex items-center gap-3 px-4">
          <Headphones className="size-6 shrink-0 text-accent-text" aria-hidden />
          <span className="min-w-0 truncate text-sm font-semibold text-foreground">{title || "Podcast"}</span>
        </div>
      )}
      {error && <p className="absolute inset-x-0 bottom-0 bg-black/80 px-3 py-2 text-xs text-white">{error}</p>}
    </div>
  );
}
