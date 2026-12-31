"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones, Loader2 } from "lucide-react";

/** Một câu để phát: YouTube (`yt` = id video) hoặc file audio podcast (`audio` = URL), đúng đoạn `from` → `until` giây (server tính, lib/subtitles.ts clipSpan) */
export type Track = { key: string; yt?: string; audio?: string; from: number; until: number };

/** Trình phát YouTube một lần tạo, đổi video bằng loadVideoById (không dựng lại iframe → chuyển câu nhanh, giữ quyền tự phát) */
type YT = {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(s: number, allowSeekAhead: boolean): void;
  loadVideoById(o: { videoId: string; startSeconds?: number }): void;
  getCurrentTime(): number;
  getPlayerState(): number;
  setPlaybackRate(r: number): void;
  destroy(): void;
};
type YTCtor = new (
  el: HTMLElement,
  o: { videoId: string; playerVars?: Record<string, number | string>; events?: { onReady?: () => void; onStateChange?: (e: { data: number }) => void; onError?: () => void } },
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

const TICK_MS = 40; // "timeupdate" chỉ báo ~4 lần / giây → tự hỏi vị trí dày hơn để dừng đúng lúc hết câu
const SETTLE_MS = 1500; // vừa tua / đổi video: YouTube tự báo "dừng" thoáng qua, không phải người dùng bấm
const RESEEK_MS = 2500; // chừng này mà vẫn chưa vào đoạn câu → tua lại
const START_MS = 8000; // chừng này mà chưa phát được (trình duyệt chặn tự phát) → hiện nút Phát
const SKIP_MS = 1500; // video hỏng: để đọc kịp thông báo rồi sang câu sau
const MAX_FAILS = 3; // hỏng liền mấy video (mất mạng, bị chặn) → dừng, không chạy hết danh sách

/** Khung hình 16:9 dùng chung cho video, podcast và lúc chưa phát → đổi câu không làm nhảy nút */
export const MEDIA_BOX = "relative aspect-video w-full overflow-hidden";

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
  className = "",
  onDone,
  onPaused,
}: {
  track: Track;
  title?: string; // tên tập (thẻ podcast)
  className?: string; // bề ngang, viền, bo góc của khung hình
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
  const settle = useRef(0); // trước mốc này bỏ qua sự kiện "dừng" của YouTube
  const fails = useRef(0); // số video hỏng liên tiếp
  const onYtError = useRef(() => {});
  const [failed, setFailed] = useState<{ key: string; msg: string } | null>(null); // lỗi của câu nào (đổi câu là hết)
  const error = failed?.key === track.key ? failed.msg : "";
  const cb = useRef({ onDone, onPaused, paused, rate });
  useEffect(() => {
    cb.current = { onDone, onPaused, paused, rate };
  });

  /** Tạo trình phát YouTube lần đầu cần (video đầu tiên), các lần sau dùng lại */
  const ensureYt = (videoId: string, start: number): Promise<YT> => {
    if (ytReady.current) return ytReady.current;
    const mine: Promise<YT> = loadApi().then(
      (Player) =>
        new Promise<YT>((resolve) => {
          if (ytReady.current !== mine) return; // đã rời trang lúc đang tải API → thôi, không tạo nữa
          const el = document.createElement("div");
          host.current?.appendChild(el);
          const p = new Player(el, {
            videoId,
            playerVars: { playsinline: 1, rel: 0, modestbranding: 1, autoplay: cb.current.paused ? 0 : 1, start: Math.floor(start), cc_load_policy: 0 },
            events: {
              onReady: () => {
                // Trình phát đã bị huỷ lúc còn đang tải (đóng rồi mở lại nhanh) → không được chiếm chỗ trình phát mới
                if (ytReady.current === mine) yt.current = { player: p, video: videoId };
                resolve(p);
              },
              onStateChange: (e) => {
                if (done.current) return;
                if (e.data === 1) {
                  fails.current = 0;
                  cb.current.onPaused(false);
                } else if (e.data === 2 && Date.now() > settle.current) cb.current.onPaused(true);
              },
              onError: () => onYtError.current(),
            },
          });
        }),
    );
    ytReady.current = mine;
    return mine;
  };

  // Phát câu mới / nghe lại
  useEffect(() => {
    done.current = false;
    const { from, until } = track;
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
        // Đang đổi file / đang tua: vị trí chưa phải của câu này
        if (done.current || a.readyState < 1 || a.seeking || a.getAttribute("src") !== track.audio) return;
        if (a.currentTime >= until) {
          a.pause();
          finish();
        }
      };
      // Sự kiện tới trễ hơn lệnh: dừng rồi phát thật nhanh thì "pause" cũ tới lúc đã phát lại → chỉ tin khi còn đúng với thực tế
      const onPlay = () => !done.current && !a.paused && cb.current.onPaused(false);
      const onPause = () => !done.current && a.paused && cb.current.onPaused(true);
      const onError = () => setFailed({ key: track.key, msg: "Không mở được file audio của tập này." });
      a.addEventListener("timeupdate", tick); // tab ẩn: trình duyệt hãm setInterval, còn sự kiện này
      const timer = window.setInterval(tick, TICK_MS);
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
        window.clearInterval(timer);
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
    let skip = 0;
    onYtError.current = () => {
      if (!alive || done.current) return;
      window.clearInterval(timer);
      setFailed({ key: track.key, msg: "Video này không mở được ở đây." });
      if (cb.current.paused || ++fails.current >= MAX_FAILS) cb.current.onPaused(true);
      else skip = window.setTimeout(finish, SKIP_MS);
    };
    const fresh = !ytReady.current;
    ensureYt(videoId, from)
      .then((p) => {
        if (!alive) return;
        const cur = yt.current!;
        settle.current = Date.now() + SETTLE_MS;
        if (!fresh) {
          if (cur.video === videoId) p.seekTo(from, true);
          else p.loadVideoById({ videoId, startSeconds: from });
          cur.video = videoId;
        } else p.seekTo(from, true);
        p.setPlaybackRate(cb.current.rate);
        if (cb.current.paused) p.pauseVideo();
        else p.playVideo();
        // YouTube không có sự kiện thời gian → hỏi 10 lần / giây, quá cuối câu thì dừng
        // Vừa tua xong YouTube còn báo vị trí cũ → chỉ tính hết câu khi đã thấy vị trí nằm trong đoạn câu
        let inside = false;
        let since = Date.now(); // lần tua gần nhất (lúc đang tạm dừng thì dời theo)
        let waiting = Date.now(); // chờ phát được từ lúc nào
        timer = window.setInterval(() => {
          const now = Date.now();
          const t = p.getCurrentTime();
          const state = p.getPlayerState();
          if (cb.current.paused) {
            since = waiting = now;
            return;
          }
          if (state === 1 || state === 3) waiting = now;
          else if (now - waiting > (state === 2 ? SETTLE_MS : START_MS)) return cb.current.onPaused(true);
          if (t >= from - 1 && t < until) inside = true;
          else if (inside && t >= until) {
            window.clearInterval(timer);
            finish();
            p.pauseVideo();
          } else if (!inside && state === 1 && now - since > RESEEK_MS) {
            since = now;
            settle.current = now + SETTLE_MS;
            p.seekTo(from, true);
          }
        }, 100);
      })
      .catch((e: Error) => alive && setFailed({ key: track.key, msg: e.message }));
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.clearTimeout(skip);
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

  // Rời trang / đóng trình phát → tắt tiếng, huỷ iframe. Rời trang chỉ làm trang ẩn đi (vẫn còn trong DOM) nên phải tự dừng audio
  useEffect(() => {
    const a = audio.current;
    const box = host.current;
    return () => {
      a?.pause();
      ytReady.current = null;
      if (yt.current) yt.current.player.destroy();
      yt.current = null;
      box?.replaceChildren(); // iframe còn đang tải cũng gỡ luôn, không để nó phát lên sau khi đã rời trang
    };
  }, []);

  return (
    <div className={`${MEDIA_BOX} ${className} ${track.audio ? "bg-card-2" : "bg-black"}`}>
      {/* Nằm dưới iframe: chỉ thấy khi trình phát chưa tải xong */}
      {!track.audio && !error && <Loader2 className="absolute inset-0 m-auto size-7 animate-spin text-white/70" aria-hidden />}
      <div ref={host} className={`absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full ${track.audio ? "invisible" : ""}`} />
      <audio ref={audio} preload="metadata" className="hidden" />
      {track.audio && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
          <Headphones className="size-9 shrink-0 text-accent-text" aria-hidden />
          <span className="line-clamp-2 text-sm font-semibold text-foreground">{title || "Podcast"}</span>
        </div>
      )}
      {error && <p className="absolute inset-x-0 bottom-0 bg-black/80 px-3 py-2 text-xs text-white">{error}</p>}
    </div>
  );
}
