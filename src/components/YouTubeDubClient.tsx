"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Link2, Loader2, Play, RefreshCw, TriangleAlert, Tv, X } from "lucide-react";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { extractChannelInput, extractVideoId } from "@/lib/youtube-id";
import KokoroLivePlayer, { preloadYouTubeIframeApi, prewarmFirstLiveCue, type LiveCue, type LiveVoiceId } from "./KokoroLivePlayer";
import { Button, ButtonLink, IconButton, buttonVariants } from "@/components/ui/Button";

export type DubSuggestion = {
  videoId: string;
  title: string;
  meta?: string;
};

export type DubChannelItem = {
  key: string;
  dbId?: number;
  channelId?: string;
  title: string;
  handle: string;
  avatar: string;
  url: string;
};

export type DubChannelVideo = {
  id: string;
  title: string;
  duration: number | null;
};

function fmtDuration(s: number | null): string {
  if (s == null || !Number.isFinite(s) || s < 0) return "";
  const total = Math.floor(s);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  return h
    ? `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`
    : `${m}:${String(sec).padStart(2, "0")}`;
}

const CHANNEL_VIDEO_LIMIT = 16;

type RecentDub = {
  videoId: string;
  title: string;
};

type LiveSession = {
  videoId: string;
  title: string;
  sourceLang?: string;
  cues: LiveCue[];
  voiceId: LiveVoiceId;
  autoPlay?: boolean;
};

type PrepProgress = {
  pct: number;
  stage: string;
  done?: number;
  total?: number;
};

type BgProgress = {
  pct: number;
  done: number;
  total: number;
  reconnecting?: boolean;
};

type PrepareResult = {
  videoId: string;
  title?: string;
  sourceLang?: string;
  cues: LiveCue[];
};

/** Tạm ẩn Nam Minh, Hoài My, Lạc Phi — chỉ mở Adam và Eva. Bật lại: bỏ comment dòng tương ứng. */
const VOICE_PILLS: { id: LiveVoiceId; name: string; tag: string }[] = [
  // { id: "edge:vi-VN-NamMinhNeural", name: "Nam Minh", tag: "Nam · Tự nhiên" },
  // { id: "edge:vi-VN-HoaiMyNeural", name: "Hoài My", tag: "Nữ · Tự nhiên" },
  { id: "piper:adam_bua", name: "Adam", tag: "Nam" },
  // { id: "piper:lac_phi", name: "Lạc Phi", tag: "Thuyết minh" },
  { id: "piper:vtv2_thuyetminh", name: "Eva", tag: "Thuyết minh" },
];

/** @handle hiển thị dễ đọc: giải mã ký tự %C3%A4 → ä */
function prettyHandle(handle: string): string {
  try {
    return decodeURIComponent(handle);
  } catch {
    return handle;
  }
}

/** Trạng thái hiển thị thân thiện, không lộ chi tiết kỹ thuật xử lý phía sau. */
function smartLoadingStatus(displayPct: number, elapsedSec: number): string {
  if (displayPct < 32) return "Đang chuẩn bị video…";
  if (displayPct < 68) return "Đang tạo thuyết minh tiếng Việt…";
  if (elapsedSec >= 12) return "Video khá dài, sắp sẵn sàng…";
  return "Đang đồng bộ giọng đọc…";
}

function smartTargetPct(serverPct: number): number {
  if (serverPct >= 95) return 96;
  if (serverPct >= 40) return Math.min(94, Math.max(serverPct + 18, 76));
  if (serverPct >= 28) return 72;
  if (serverPct >= 14) return 54;
  return 34;
}

const RECENT_KEY = "hallovn-dub-recent";
const VOICE_KEY = "hallovn-dub-voice";
const SPEED_KEY = "hallovn-dub-speed";
const DEFAULT_VOICE: LiveVoiceId = "piper:adam_bua";
const DEFAULT_SPEED = 1.15;
const EMPTY_RECENT: RecentDub[] = [];
const BG_RECONNECT_DELAYS_MS = [2000, 3500, 5000] as const;

function clampSpeed(v: unknown): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return DEFAULT_SPEED;
  return Math.round(Math.min(1.4, Math.max(0.9, n)) * 20) / 20;
}

function isValidVoice(v: unknown): v is LiveVoiceId {
  return typeof v === "string" && VOICE_PILLS.some((p) => p.id === v);
}

function waitAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

async function fetchPrepareStream(
  endpoint: string,
  payload: object,
  callbacks: {
    onProgress: (p: PrepProgress) => void;
    onReady: (data: PrepareResult, bg: BgProgress) => void;
    onChunk: (start: number, translations: string[], bg: BgProgress, skipped?: number[]) => void;
  },
  signal?: AbortSignal,
): Promise<PrepareResult> {
  const res = await fetch(`${endpoint}?stream=1`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/x-ndjson",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error((errData as { error?: string }).error || `HTTP ${res.status}`);
  }

  const ct = res.headers.get("content-type") ?? "";
  if (!ct.includes("ndjson") || !res.body) {
    return (await res.json()) as PrepareResult;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let result: PrepareResult | null = null;

  const handleLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line) return;
    let msg:
      | { type: "progress"; pct: number; stage: string; done?: number; total?: number }
      | { type: "ready"; data: PrepareResult; pct: number; done: number; total: number }
      | { type: "chunk"; start: number; translations: string[]; skipped?: number[]; pct: number; done: number; total: number }
      | { type: "done"; data: PrepareResult }
      | { type: "error"; error: string }
      | { type: "ping" };
    try {
      msg = JSON.parse(line);
    } catch {
      throw new Error("Máy chủ phản hồi không hợp lệ (kết nối có thể bị gián đoạn). Vui lòng thử lại.");
    }
    if (msg.type === "progress") {
      callbacks.onProgress({ pct: msg.pct, stage: msg.stage, done: msg.done, total: msg.total });
    } else if (msg.type === "ready") {
      callbacks.onReady(msg.data, { pct: msg.pct, done: msg.done, total: msg.total });
    } else if (msg.type === "chunk") {
      callbacks.onChunk(msg.start, msg.translations, { pct: msg.pct, done: msg.done, total: msg.total }, msg.skipped);
    } else if (msg.type === "error") {
      throw new Error(msg.error);
    } else if (msg.type === "done") {
      result = msg.data;
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    let nl = buf.indexOf("\n");
    while (nl !== -1) {
      handleLine(buf.slice(0, nl));
      buf = buf.slice(nl + 1);
      nl = buf.indexOf("\n");
    }
  }
  buf += decoder.decode();
  if (buf.trim()) handleLine(buf);

  if (!result) throw new Error("Kết nối bị gián đoạn trước khi hoàn tất. Vui lòng thử lại.");
  return result;
}

type YouTubeDubClientProps = {
  suggestions?: DubSuggestion[];
  channels?: DubChannelItem[];
  initialChannelVideos?: { key: string; videos: DubChannelVideo[] } | null;
  isAdmin?: boolean;
  isSignedIn?: boolean;
};

function YouTubeDubClientInner({
  suggestions = [],
  channels = [],
  initialChannelVideos = null,
  isAdmin = false,
  isSignedIn = false,
}: YouTubeDubClientProps) {
  const searchParams = useSearchParams();
  const initialV = searchParams.get("v") ?? "";

  const [url, setUrl] = useState(initialV ? `https://youtu.be/${initialV}` : "");
  const [storedVoice, setStoredVoice] = useLocalStorage<LiveVoiceId>(VOICE_KEY, DEFAULT_VOICE);
  const voiceId: LiveVoiceId = isValidVoice(storedVoice) ? storedVoice : DEFAULT_VOICE;
  const setVoiceId = useCallback(
    (next: LiveVoiceId) => {
      setStoredVoice(isValidVoice(next) ? next : DEFAULT_VOICE);
    },
    [setStoredVoice],
  );
  const [storedSpeed, setStoredSpeed] = useLocalStorage<number>(SPEED_KEY, DEFAULT_SPEED);
  const speed = clampSpeed(storedSpeed);
  const setSpeed = useCallback(
    (next: number) => {
      setStoredSpeed(clampSpeed(next));
    },
    [setStoredSpeed],
  );
  const [loading, setLoading] = useState(false);
  const [loadingVideoId, setLoadingVideoId] = useState<string | null>(null);
  const [prep, setPrep] = useState<PrepProgress | null>(null);
  const [displayPct, setDisplayPct] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bgProgress, setBgProgress] = useState<BgProgress | null>(null);
  const [err, setErr] = useState("");
  const [session, setSession] = useState<LiveSession | null>(null);
  const [recent, setRecent] = useLocalStorage<RecentDub[]>(RECENT_KEY, EMPTY_RECENT);

  // Duyệt kênh YouTube & video mới nhất của kênh
  const [channelList, setChannelList] = useState<DubChannelItem[]>(channels);
  const [customChannel, setCustomChannel] = useState<DubChannelItem | null>(null);
  const [activeChannelKey, setActiveChannelKey] = useState<string | null>(() => channels[0]?.key ?? null);
  const [videosByChannel, setVideosByChannel] = useState<Record<string, DubChannelVideo[]>>(() =>
    initialChannelVideos ? { [initialChannelVideos.key]: initialChannelVideos.videos } : {},
  );
  const [loadingChannelKey, setLoadingChannelKey] = useState<string | null>(null);
  const [channelErr, setChannelErr] = useState("");

  const abortRef = useRef<AbortController | null>(null);
  const chAbortRef = useRef<AbortController | null>(null);
  const chSectionRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const autoLoadedRef = useRef("");
  const inFlightRef = useRef(false);
  const voiceIdRef = useRef<LiveVoiceId>(voiceId);
  const speedRef = useRef<number>(speed);
  const prepPctRef = useRef(0);
  const loadStartRef = useRef(0);
  const videosByChannelRef = useRef(videosByChannel);
  useEffect(() => {
    videosByChannelRef.current = videosByChannel;
  }, [videosByChannel]);

  // Kênh vừa dán đứng đầu, còn lại xếp theo tên A–Z để dễ tìm
  const sortedChannels = [...channelList].sort((a, b) => a.title.localeCompare(b.title, "de", { sensitivity: "base" }));
  const displayedChannels: DubChannelItem[] = customChannel
    ? [customChannel, ...sortedChannels.filter((c) => c.key !== customChannel.key && c.channelId !== customChannel.channelId)]
    : sortedChannels;
  const activeChannel = displayedChannels.find((c) => c.key === activeChannelKey) ?? null;
  const activeVideos = activeChannel ? videosByChannel[activeChannel.key] : undefined;
  const isLoadingCh = activeChannel ? loadingChannelKey === activeChannel.key : false;

  const recentRef = useRef(recent);
  useEffect(() => {
    recentRef.current = recent;
  }, [recent]);

  useEffect(() => {
    voiceIdRef.current = voiceId;
  }, [voiceId]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    prepPctRef.current = prep?.pct ?? 0;
  }, [prep]);

  // Nạp sẵn YouTube IFrame API ngay khi vào trang để video mở tức thì khi dữ liệu sẵn sàng
  useEffect(() => {
    preloadYouTubeIframeApi();
  }, []);

  // Nội suy tiến trình mượt mà để thanh tải chạy liên tục, tự nhiên thay vì đứng yên rồi nhảy cục
  useEffect(() => {
    if (!loading) return;
    const timer = setInterval(() => {
      const target = smartTargetPct(prepPctRef.current);
      setDisplayPct((prev) => {
        if (prev >= target) return prev;
        const gap = target - prev;
        const step = gap > 18 ? 3 : gap > 8 ? 2 : 1;
        return Math.min(target, prev + step);
      });
      setElapsedSec(Math.floor((Date.now() - loadStartRef.current) / 1000));
    }, 180);
    return () => clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      // Rời trang lúc đang tải rồi quay lại (Next giữ nguyên component) → cho phép tự tải lại link ?v=…
      if (inFlightRef.current) autoLoadedRef.current = "";
      chAbortRef.current?.abort();
    };
  }, []);

  const fetchChannelVideos = useCallback(async (ch: DubChannelItem, forceRefresh = false) => {
    chAbortRef.current?.abort();
    const ac = new AbortController();
    chAbortRef.current = ac;

    setLoadingChannelKey(ch.key);
    setChannelErr("");

    try {
      const qs = new URLSearchParams({ limit: String(CHANNEL_VIDEO_LIMIT) });
      if (ch.dbId) qs.set("id", String(ch.dbId));
      else qs.set("channel", ch.channelId || ch.handle || ch.url);
      if (forceRefresh) qs.set("refresh", "1");

      const res = await fetch(`/api/v1/dub/channels?${qs.toString()}`, { signal: ac.signal });
      const data = (await res.json().catch(() => ({}))) as {
        channel?: DubChannelItem;
        videos?: DubChannelVideo[];
        error?: string;
      };
      if (!res.ok || !data.videos) {
        throw new Error(data.error || `Không tải được danh sách video (HTTP ${res.status})`);
      }
      if (chAbortRef.current !== ac || ac.signal.aborted) return;

      const updatedCh = data.channel ? { ...ch, ...data.channel, key: data.channel.key || ch.key } : ch;
      const targetKey = updatedCh.key;

      setChannelList((prev) =>
        prev.map((item) => (item.key === ch.key || (item.dbId && item.dbId === ch.dbId) ? updatedCh : item)),
      );
      setCustomChannel((prev) =>
        prev && (prev.key === ch.key || prev.url === ch.url) ? updatedCh : prev,
      );
      if (targetKey !== ch.key) {
        setActiveChannelKey((cur) => (cur === ch.key ? targetKey : cur));
      }
      setVideosByChannel((prev) => ({
        ...prev,
        [targetKey]: data.videos!,
      }));
    } catch (e) {
      if ((e as Error).name === "AbortError" || chAbortRef.current !== ac) return;
      setChannelErr((e as Error).message || "Không tải được video của kênh.");
    } finally {
      if (chAbortRef.current === ac) {
        setLoadingChannelKey(null);
      }
    }
  }, []);

  const displayedChannelsRef = useRef(displayedChannels);
  useEffect(() => {
    displayedChannelsRef.current = displayedChannels;
  });

  useEffect(() => {
    if (!activeChannelKey) return;
    if (videosByChannelRef.current[activeChannelKey]) {
      setChannelErr("");
      return;
    }
    const target = displayedChannelsRef.current.find((c) => c.key === activeChannelKey);
    if (target) void fetchChannelVideos(target, false);
  }, [activeChannelKey, fetchChannelVideos]);

  const loadCustomChannel = useCallback(
    (channelInput: string) => {
      const existing = channelList.find(
        (c) =>
          c.url.toLowerCase() === channelInput.toLowerCase() ||
          (c.handle && c.handle.toLowerCase() === channelInput.toLowerCase()) ||
          (c.channelId && c.channelId.toLowerCase() === channelInput.toLowerCase()),
      );
      if (existing) {
        setCustomChannel(null);
        setActiveChannelKey(existing.key);
        setChannelErr("");
        chSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const temp: DubChannelItem = {
        key: `custom:${channelInput.toLowerCase()}`,
        title: channelInput.replace(/^https?:\/\/(www\.)?youtube\.com\//i, ""),
        handle: channelInput.startsWith("@") ? channelInput : "",
        avatar: "",
        url: channelInput.startsWith("http")
          ? channelInput
          : channelInput.startsWith("@")
            ? `https://www.youtube.com/${channelInput}`
            : `https://www.youtube.com/channel/${channelInput}`,
      };
      setCustomChannel(temp);
      setActiveChannelKey(temp.key);
      setChannelErr("");
      void fetchChannelVideos(temp, false);
      chSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    },
    [channelList, fetchChannelVideos],
  );

  const recordOpen = useCallback(
    (vid: string, title: string) => {
      if (typeof window !== "undefined") {
        const u = new URL(window.location.href);
        u.searchParams.set("v", vid);
        window.history.replaceState(null, "", u.pathname + u.search);
      }
      const cur = recentRef.current;
      setRecent([{ videoId: vid, title }, ...cur.filter((r) => r.videoId !== vid)].slice(0, 8));
    },
    [setRecent],
  );

  const loadVideo = useCallback(
    async (rawInput: string, voice: LiveVoiceId, opts?: { force?: boolean; repair?: boolean; autoPlay?: boolean }) => {
      const videoId = extractVideoId(rawInput.trim());
      if (!videoId) {
        setErr("Link YouTube không hợp lệ. Vui lòng dán link YouTube đầy đủ (ví dụ: https://youtu.be/…)");
        return;
      }

      // Đánh dấu trước khi replaceState cập nhật ?v=... để effect auto-load không kích hoạt lại loadVideo lần 2
      autoLoadedRef.current = videoId;

      // Nạp sẵn YouTube IFrame API trong lúc server chuẩn bị video (WASM sẽ tải trễ sau khi audio đầu đã phát ổn định)
      preloadYouTubeIframeApi();

      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      inFlightRef.current = true;
      const isActive = () => abortRef.current === ac && !ac.signal.aborted;

      loadStartRef.current = Date.now();
      prepPctRef.current = 6;
      setDisplayPct(8);
      setElapsedSec(0);
      setLoading(true);
      setLoadingVideoId(videoId);
      setBgProgress(null);
      setPrep({ pct: 6, stage: "Đang chuẩn bị video…" });
      setErr("");
      let becameReady = false;
      let pendingReady: LiveSession | null = null;
      let prewarmDone = false;
      let prewarmTask: Promise<void> | null = null;

      const applyChunkToCues = (cuesList: LiveCue[], start: number, translations: string[], skipped?: number[]): LiveCue[] => {
        const skipSet = new Set(skipped ?? []);
        const nextCues = cuesList.slice();
        translations.forEach((tr, k) => {
          const idx = start + k;
          if (nextCues[idx]) {
            const isSkip = skipSet.has(k);
            nextCues[idx] = {
              start_ms: nextCues[idx].start_ms,
              end_ms: nextCues[idx].end_ms,
              // "" = AI chưa dịch được → không đọc (đừng thay bằng câu gốc)
              text: tr,
              orig: nextCues[idx].orig,
              ...(nextCues[idx].spk ? { spk: nextCues[idx].spk } : {}),
              ...(tr || isSkip ? {} : { untranslated: true }),
            };
          }
        });
        return nextCues;
      };

      try {
        let data: PrepareResult | null = null;
        let bgAttempt = 0;

        while (true) {
          try {
            data = await fetchPrepareStream(
              "/api/v1/dub/prepare",
              {
                videoId,
                voiceId: voice,
                speed: speedRef.current,
                ...(opts?.force && bgAttempt === 0 ? { force: true } : {}),
                ...(opts?.repair && bgAttempt === 0 ? { repair: true } : {}),
              },
              {
                onProgress: (p) => {
                  if (isActive() && !becameReady) setPrep(p);
                },
                onReady: (partial, bg) => {
                  if (!isActive()) return;
                  const firstReady = !becameReady;
                  becameReady = true;
                  const title = partial.title || partial.videoId;
                  const nextSession: LiveSession = {
                    videoId: partial.videoId,
                    title,
                    sourceLang: partial.sourceLang,
                    cues: partial.cues,
                    voiceId: voice,
                    autoPlay: opts?.autoPlay,
                  };
                  setBgProgress(bg);
                  if (firstReady) {
                    pendingReady = nextSession;
                    setPrep({ pct: 95, stage: "Đang chuẩn bị giọng đọc…" });
                    prewarmTask = prewarmFirstLiveCue(partial.cues, voice, speedRef.current, partial.sourceLang).finally(() => {
                      prewarmDone = true;
                      if (!isActive() || !pendingReady) return;
                      setSession(pendingReady);
                      setLoading(false);
                      setLoadingVideoId(null);
                      setPrep(null);
                      recordOpen(pendingReady.videoId, pendingReady.title);
                    });
                  } else if (prewarmDone) {
                    setSession(nextSession);
                  } else {
                    pendingReady = nextSession;
                  }
                },
                onChunk: (start, translations, bg, skipped) => {
                  if (!isActive()) return;
                  setBgProgress(bg);
                  if (pendingReady && !prewarmDone && pendingReady.videoId === videoId) {
                    pendingReady = { ...pendingReady, cues: applyChunkToCues(pendingReady.cues, start, translations, skipped) };
                  }
                  setSession((prev) =>
                    !prev || prev.videoId !== videoId
                      ? prev
                      : { ...prev, cues: applyChunkToCues(prev.cues, start, translations, skipped) },
                  );
                },
              },
              ac.signal,
            );
            break;
          } catch (streamErr) {
            if (!isActive() || (streamErr as Error).name === "AbortError") throw streamErr;
            // Đã mở player (20 câu đầu) nhưng stream dịch ngầm bị đứt → tự nối lại tối đa 3 lần vào luồng inflight/cache trên server
            if (becameReady && bgAttempt < BG_RECONNECT_DELAYS_MS.length) {
              const delay = BG_RECONNECT_DELAYS_MS[bgAttempt++];
              setBgProgress((prev) => (prev ? { ...prev, reconnecting: true } : prev));
              await waitAbortable(delay, ac.signal);
              continue;
            }
            if (becameReady) {
              throw new Error("Mất kết nối khi dịch phần còn lại. Bấm “Tải tiếp” dưới video để lấy đủ phụ đề.");
            }
            throw streamErr;
          }
        }

        if (prewarmTask) await prewarmTask;
        if (!isActive() || !data) return;
        if (!becameReady) {
          setPrep({ pct: 95, stage: "Đang chuẩn bị giọng đọc…" });
          await prewarmFirstLiveCue(data.cues, voice, speedRef.current, data.sourceLang);
          if (!isActive()) return;
        }
        const title = data.title || data.videoId;
        setSession({
          videoId: data.videoId,
          title,
          sourceLang: data.sourceLang,
          cues: data.cues,
          voiceId: voice,
          autoPlay: opts?.autoPlay,
        });
        setBgProgress(null);
        if (!becameReady) recordOpen(data.videoId, title);
      } catch (e) {
        if (isActive() && (e as Error).name !== "AbortError") {
          setErr((e as Error).message);
        }
      } finally {
        if (abortRef.current === ac) {
          inFlightRef.current = false;
          setLoading(false);
          setLoadingVideoId(null);
          setPrep(null);
          setBgProgress(null);
        }
      }
    },
    [recordOpen],
  );

  // Tự mở khi truy cập link có ?v=...
  useEffect(() => {
    const id = extractVideoId(initialV);
    if (id && autoLoadedRef.current !== id) {
      autoLoadedRef.current = id;
      void loadVideo(id, voiceIdRef.current);
    }
  }, [initialV, loadVideo]);

  const parsedInputId = extractVideoId(url.trim());
  const isLoadingCurrent = loading && !!loadingVideoId && parsedInputId === loadingVideoId;
  const isSwitchingLink = loading && !!parsedInputId && parsedInputId !== loadingVideoId;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (!trimmed) return;
    if (extractVideoId(trimmed)) {
      if (isLoadingCurrent) return;
      void loadVideo(trimmed, voiceId, { autoPlay: true });
      return;
    }
    const ch = extractChannelInput(trimmed);
    if (ch) {
      setErr("");
      loadCustomChannel(ch);
      return;
    }
    setErr("Link YouTube không hợp lệ. Vui lòng dán link video hoặc link kênh YouTube (ví dụ: https://www.youtube.com/@EasyGerman)");
  };

  const cancelLoad = (clearAndFocus = true) => {
    abortRef.current?.abort();
    abortRef.current = null;
    inFlightRef.current = false;
    setLoading(false);
    setLoadingVideoId(null);
    setPrep(null);
    setBgProgress(null);
    setErr("");
    if (clearAndFocus) {
      setUrl("");
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  };

  const clearInput = () => {
    setUrl("");
    setErr("");
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const openQuick = (videoId: string) => {
    setUrl(`https://youtu.be/${videoId}`);
    void loadVideo(videoId, voiceId, { autoPlay: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const removeRecent = (videoId: string) => {
    setRecent(recent.filter((r) => r.videoId !== videoId));
  };

  const pct = Math.max(displayPct, Math.min(96, prep?.pct ?? 0));
  const statusText = smartLoadingStatus(pct, elapsedSec);
  const hero = !session;
  const videoState = (id: string): VideoCardState =>
    loadingVideoId === id ? "loading" : session?.videoId === id ? "playing" : null;

  return (
    <div className="flex flex-col gap-8">
      {/* Ô dán link + chọn giọng. Chưa mở video: căn giữa làm điểm nhấn; đã mở: thanh công cụ gọn */}
      <form
        onSubmit={handleSubmit}
        className={`flex w-full flex-col gap-3 ${hero ? "mx-auto max-w-2xl" : ""}`}
      >
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className={`input-group min-w-0 flex-1 pr-1.5 ${hero ? "min-h-13 rounded-2xl" : ""}`}>
            <Link2 className="size-4 shrink-0 text-muted" aria-hidden />
            <input
              ref={inputRef}
              type="text"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              placeholder="Dán link video hoặc kênh YouTube"
              aria-label="Link video hoặc kênh YouTube"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (err) setErr("");
              }}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData("text").trim();
                const vid = extractVideoId(pasted);
                if (vid && vid !== loadingVideoId && vid !== session?.videoId) {
                  e.preventDefault();
                  setUrl(pasted);
                  setErr("");
                  void loadVideo(pasted, voiceId, { autoPlay: true });
                  return;
                }
                const ch = !vid ? extractChannelInput(pasted) : null;
                if (ch) {
                  e.preventDefault();
                  setUrl(pasted);
                  setErr("");
                  loadCustomChannel(ch);
                }
              }}
              required
            />
            {url && (
              <button
                type="button"
                onClick={clearInput}
                aria-label="Xoá link"
                className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-card-2 hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex shrink-0 gap-2">
            {isLoadingCurrent ? (
              <div
                role="status"
                aria-live="polite"
                className={buttonVariants({
                  variant: "primary",
                  size: hero ? "lg" : "md",
                  className: `pointer-events-none min-w-40 flex-1 tabular-nums sm:flex-none ${hero ? "rounded-2xl" : ""}`,
                })}
              >
                <Loader2 className="size-4 animate-spin" />
                <span>{pct}%</span>
              </div>
            ) : (
              <Button
                type="submit"
                variant="primary"
                size={hero ? "lg" : "md"}
                className={`min-w-40 flex-1 sm:flex-none ${hero ? "rounded-2xl" : ""}`}
                disabled={!url.trim()}
              >
                <Play className="size-4" />
                <span>{isSwitchingLink ? "Tải bài này" : "Xem thuyết minh"}</span>
              </Button>
            )}
            {loading && (
              <Button
                type="button"
                size={hero ? "lg" : "md"}
                onClick={() => cancelLoad(isLoadingCurrent)}
                className={`shrink-0 hover:text-red-400 ${hero ? "rounded-2xl" : ""}`}
                aria-label="Huỷ bài đang tải"
              >
                <X className="size-4" />
                <span className="max-sm:hidden">Huỷ</span>
              </Button>
            )}
          </div>
        </div>

        {loading && prep && (
          <div className="flex flex-col gap-1.5">
            <div className="h-1 w-full overflow-hidden rounded-full bg-card-2">
              <div
                className="h-full rounded-full bg-sec transition-[width] duration-300 ease-out"
                style={{ width: `${Math.max(6, pct)}%` }}
              />
            </div>
            <p className="text-xs text-muted">{statusText} Video sẽ tự mở khi sẵn sàng.</p>
          </div>
        )}

        {hero && !loading && (
          <div className="flex items-center justify-center gap-1 text-sm" role="radiogroup" aria-label="Giọng thuyết minh">
            <span className="mr-1 text-muted">Giọng</span>
            {VOICE_PILLS.map((v) => {
              const active = voiceId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  title={v.tag}
                  onClick={() => setVoiceId(v.id)}
                  className={`rounded-full px-3 py-1 font-semibold transition ${active ? "bg-sec-soft text-sec-text" : "text-muted hover:text-foreground"}`}
                >
                  {v.name}
                </button>
              );
            })}
          </div>
        )}

        {err && (
          <p role="alert" className="alert alert-err text-xs sm:text-sm">
            <TriangleAlert className="size-4 shrink-0" />
            <span>{err}</span>
          </p>
        )}
      </form>

      {/* Player thuyết minh trực tiếp */}
      {session && (
        <section className="card p-4 sm:p-5">
          <KokoroLivePlayer
            key={session.videoId}
            videoId={session.videoId}
            title={session.title}
            sourceLang={session.sourceLang}
            cues={session.cues}
            initialVoice={voiceId}
            onVoiceChange={setVoiceId}
            initialSpeed={speed}
            onSpeedChange={setSpeed}
            shareUrl={`/thuyet-minh?v=${session.videoId}`}
            bgProgress={bgProgress}
            autoPlay={session.autoPlay}
            onRetranslate={(mode) => void loadVideo(session.videoId, voiceId, { force: mode === "force", repair: mode === "repair" })}
            canForceRetranslate={isSignedIn}
            retranslating={loading && loadingVideoId === session.videoId}
          />
        </section>
      )}

      {/* Xem gần đây */}
      {recent.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-bold text-foreground sm:text-base">Xem gần đây</h2>
          <VideoGrid>
            {recent.map((r) => (
              <VideoCard
                key={r.videoId}
                id={r.videoId}
                title={r.title}
                state={videoState(r.videoId)}
                onOpen={() => openQuick(r.videoId)}
                onRemove={() => removeRecent(r.videoId)}
              />
            ))}
          </VideoGrid>
        </section>
      )}

      {/* Kênh YouTube: hàng chip chọn kênh + video mới nhất */}
      {displayedChannels.length > 0 && (
        <section ref={chSectionRef} id="dub-channels" className="flex scroll-mt-20 flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-foreground sm:text-base">Kênh YouTube</h2>
            <div className="flex items-center gap-1">
              {activeChannel && (
                <IconButton
                  disabled={isLoadingCh}
                  onClick={() => void fetchChannelVideos(activeChannel, true)}
                  aria-label="Làm mới video của kênh"
                  title="Làm mới"
                >
                  <RefreshCw className={`size-4 ${isLoadingCh ? "animate-spin" : ""}`} />
                </IconButton>
              )}
              {isAdmin && (
                <ButtonLink href="/admin/channels" size="sm" variant="ghost">
                  <Tv className="size-3.5" />
                  <span>Quản lý</span>
                </ButtonLink>
              )}
            </div>
          </div>

          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
            role="tablist"
            aria-label="Chọn kênh YouTube"
          >
            {displayedChannels.map((ch) => {
              const active = ch.key === activeChannel?.key;
              const isCustom = customChannel?.key === ch.key;
              return (
                <div
                  key={ch.key}
                  className={`flex shrink-0 items-center rounded-full border transition ${active
                    ? "border-sec bg-sec-soft text-sec-text"
                    : "border-line text-muted hover:border-line-strong hover:text-foreground"
                    }`}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveChannelKey(ch.key)}
                    title={ch.handle ? prettyHandle(ch.handle) : ch.title}
                    className={`flex items-center gap-2 py-1 pl-1 text-sm font-semibold whitespace-nowrap ${isCustom ? "pr-1" : "pr-3.5"}`}
                  >
                    {ch.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={ch.avatar} alt="" className="size-7 rounded-full bg-card-2 object-cover" />
                    ) : (
                      <span className="flex size-7 items-center justify-center rounded-full bg-card-2">
                        <Tv className="size-3.5" aria-hidden />
                      </span>
                    )}
                    <span className="max-w-44 truncate">{ch.title}</span>
                  </button>
                  {isCustom && (
                    <button
                      type="button"
                      onClick={() => {
                        setCustomChannel(null);
                        setActiveChannelKey(sortedChannels[0]?.key ?? null);
                      }}
                      aria-label="Đóng kênh vừa dán"
                      className="mr-1 flex size-6 items-center justify-center rounded-full transition hover:bg-card-2"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {activeChannel && channelErr && !activeVideos && (
            <div role="alert" className="alert alert-err flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="inline-flex items-center gap-2">
                <TriangleAlert className="size-4 shrink-0" />
                <span>{channelErr}</span>
              </span>
              <Button type="button" onClick={() => void fetchChannelVideos(activeChannel, false)} size="sm">
                Thử lại
              </Button>
            </div>
          )}

          {isLoadingCh && !activeVideos ? (
            <VideoGrid aria-hidden>
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <div className="aspect-video w-full animate-pulse rounded-xl bg-card-2" />
                  <div className="h-3.5 w-4/5 animate-pulse rounded bg-card-2" />
                </div>
              ))}
            </VideoGrid>
          ) : activeVideos && activeVideos.length > 0 ? (
            <VideoGrid>
              {activeVideos.map((v) => (
                <VideoCard
                  key={v.id}
                  id={v.id}
                  title={v.title}
                  badge={fmtDuration(v.duration)}
                  state={videoState(v.id)}
                  onOpen={() => openQuick(v.id)}
                />
              ))}
            </VideoGrid>
          ) : activeVideos ? (
            <p className="py-6 text-center text-sm text-muted">Kênh này chưa có video công khai nào.</p>
          ) : null}
        </section>
      )}

      {/* Gợi ý nghe thử: chỉ khi chưa có gì khác để chọn */}
      {suggestions.length > 0 && recent.length === 0 && displayedChannels.length === 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-sm font-bold text-foreground sm:text-base">Nghe thử</h2>
          <VideoGrid>
            {suggestions.map((item) => (
              <VideoCard
                key={item.videoId}
                id={item.videoId}
                title={item.title}
                badge={item.meta}
                state={videoState(item.videoId)}
                onOpen={() => openQuick(item.videoId)}
              />
            ))}
          </VideoGrid>
        </section>
      )}
    </div>
  );
}

/**
 * Cache Components giữ trang cũ (ẩn bằng <Activity>) khi chuyển tab → quay lại vẫn thấy video lần trước.
 * Key theo bfcacheId: mỗi lần bấm link vào trang là trạng thái mới; Back/Forward vẫn giữ video đang xem.
 */
export default function YouTubeDubClient(props: YouTubeDubClientProps) {
  const { bfcacheId } = useRouter();
  return <YouTubeDubClientInner key={bfcacheId} {...props} />;
}

type VideoCardState = "loading" | "playing" | null;

function VideoGrid({ children, ...rest }: { children: React.ReactNode; "aria-hidden"?: boolean }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 sm:gap-x-4 md:grid-cols-4" {...rest}>
      {children}
    </div>
  );
}

function VideoCard({
  id,
  title,
  badge,
  state,
  onOpen,
  onRemove,
}: {
  id: string;
  title: string;
  badge?: string;
  state: VideoCardState;
  onOpen: () => void;
  onRemove?: () => void;
}) {
  return (
    <div className="group relative flex min-w-0 flex-col gap-2">
      <button type="button" onClick={onOpen} className="flex flex-col gap-2 text-left" title={title}>
        <div
          className={`relative aspect-video w-full overflow-hidden rounded-xl bg-card-2 ${state ? "ring-2 ring-sec ring-offset-2 ring-offset-background" : ""}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`}
            alt=""
            loading="lazy"
            className="size-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          {state ? (
            <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-accent-dark px-1.5 py-0.5 text-xs font-semibold text-on-accent">
              {state === "loading" ? <Loader2 className="size-3 animate-spin" /> : <Play className="size-2.5 fill-current" />}
              {state === "loading" ? "Đang tải" : "Đang phát"}
            </span>
          ) : null}
          {badge && (
            <span className="absolute right-1.5 bottom-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-xs font-semibold text-white tabular-nums">
              {badge}
            </span>
          )}
        </div>
        <span className="line-clamp-2 text-xs leading-snug font-semibold text-foreground group-hover:text-sec-text sm:text-sm">
          {title}
        </span>
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label="Xoá khỏi danh sách gần đây"
          className="absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/65 text-white transition hover:bg-black/85 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        >
          <X className="size-3.5" />
        </button>
      )}
    </div>
  );
}
