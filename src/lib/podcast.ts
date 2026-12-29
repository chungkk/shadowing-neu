import "server-only";
import { lookup } from "node:dns/promises";
import { getCached, setCached } from "./db";
import { maxSourceBytes, transcribeLongAudio } from "./audio-prep";
import { whisperEnabled, whisperVersion, type WhisperVersion } from "./whisper";
import { ensurePunctuation } from "./punctuate";
import { parseSubtitleFile, type Segment } from "./subtitles";
import { WHISPER, WHISPER_TRACKS, WHISPER_V2, isWhisper, whisperOptions, type Track, type Transcript } from "./youtube";
import {
  classifyPodcastInput,
  isPublicIp,
  parseFeed,
  podcastVideoId,
  type PodcastEpisode,
  type PodcastFeed,
  type PodcastTranscriptRef,
} from "./podcast-feed";

export { podcastChannelId, podcastVideoId, type PodcastEpisode, type PodcastFeed } from "./podcast-feed";

/**
 * Bài học từ podcast (chỉ admin dùng): đọc RSS / link Apple Podcasts / link file audio, lấy phụ đề tiếng Đức
 * (ưu tiên <podcast:transcript> có sẵn trong RSS, không có thì Whisper + thêm dấu câu như video YouTube).
 * Mọi request ra ngoài đi qua safeFetch: chỉ http(s), chỉ IP public (chống SSRF), giới hạn kích thước & thời gian.
 */

const UA = "Mozilla/5.0 (compatible; HalloVN-Podcast/1.0; +https://hallovn.de)";
const FEED_MAX_BYTES = 15 * 1024 * 1024;
const TRANSCRIPT_MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 5;

export class PodcastError extends Error {}

async function assertPublicHost(u: URL) {
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new PodcastError("Chỉ nhận link http(s).");
  if (u.port && u.port !== "80" && u.port !== "443") throw new PodcastError("Link dùng cổng lạ — không tải.");
  if (u.username || u.password) throw new PodcastError("Link không được chứa tài khoản / mật khẩu.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (/^localhost$|\.localhost$|\.local$|\.internal$/i.test(host)) throw new PodcastError("Không tải được địa chỉ nội bộ.");
  let addrs: { address: string }[];
  try {
    addrs = await lookup(host, { all: true });
  } catch {
    throw new PodcastError(`Không tìm thấy máy chủ ${host}.`);
  }
  if (!addrs.length || addrs.some((a) => !isPublicIp(a.address))) throw new PodcastError("Không tải được địa chỉ nội bộ.");
}

/**
 * fetch an toàn: kiểm tra từng bước chuyển hướng (chỉ IP public), đọc tối đa maxBytes.
 * bodyless: chỉ cần header (kiểm tra kiểu nội dung / link cuối sau chuyển hướng) — huỷ luồng ngay.
 */
async function safeFetch(
  url: string,
  { maxBytes, timeoutMs = 30_000, bodyless = false, headers = {} }: { maxBytes: number; timeoutMs?: number; bodyless?: boolean; headers?: Record<string, string> },
): Promise<{ url: string; contentType: string; data: Uint8Array }> {
  let current = new URL(url);
  const signal = AbortSignal.timeout(timeoutMs);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicHost(current);
    let res: Response;
    try {
      // Lỗi mạng thoáng qua (proxy WARP của container đang khởi động lại / đổi đường, máy chủ ngắt kết nối) → thử lại 2 lần
      for (let attempt = 0; ; attempt++) {
        try {
          res = await fetch(current, { redirect: "manual", signal, headers: { "user-agent": UA, ...headers }, cache: "no-store" });
          break;
        } catch (e) {
          if (signal.aborted || attempt >= 2) throw e;
          await new Promise((r) => setTimeout(r, 2_000 * (attempt + 1)));
        }
      }
    } catch (e) {
      // "fetch failed" của Node không nói gì — lý do thật (ECONNRESET, timeout, lỗi proxy…) nằm trong cause
      const cause = (e as Error & { cause?: { code?: string; message?: string } }).cause;
      const why = cause?.code || cause?.message || (e as Error).message;
      throw new PodcastError(signal.aborted ? "Hết thời gian chờ máy chủ podcast." : `Không kết nối được ${current.hostname}: ${why}`);
    }
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      await res.body?.cancel().catch(() => {});
      current = new URL(res.headers.get("location")!, current);
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new PodcastError(`Máy chủ podcast trả lỗi ${res.status}.`);
    }
    const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
    if (bodyless) {
      await res.body?.cancel().catch(() => {});
      return { url: current.toString(), contentType, data: new Uint8Array() };
    }
    const declared = Number(res.headers.get("content-length"));
    if (declared > maxBytes) {
      await res.body?.cancel().catch(() => {});
      throw new PodcastError(`File quá lớn (${(declared / 1048576).toFixed(0)}MB).`);
    }
    const reader = res.body?.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxBytes) {
          await reader.cancel().catch(() => {});
          throw new PodcastError(`File quá lớn (hơn ${(maxBytes / 1048576).toFixed(0)}MB).`);
        }
        parts.push(value);
      }
    }
    const data = new Uint8Array(size);
    let at = 0;
    for (const p of parts) {
      data.set(p, at);
      at += p.byteLength;
    }
    return { url: current.toString(), contentType, data };
  }
  throw new PodcastError("Chuyển hướng quá nhiều lần.");
}

const decoder = new TextDecoder("utf-8");
const isFeedType = (ct: string) => /xml|rss|atom/.test(ct);
const isAudioType = (ct: string) => /^(audio|video)\//.test(ct) || ct.startsWith("application/octet-stream");

/** Apple Podcasts → link RSS (iTunes Lookup API, công khai) */
async function appleFeed(podcastId: string): Promise<string> {
  const { data } = await safeFetch(`https://itunes.apple.com/lookup?id=${podcastId}&entity=podcast`, { maxBytes: 1024 * 1024 });
  const r = JSON.parse(decoder.decode(data)) as { results?: { feedUrl?: string }[] };
  const feedUrl = r.results?.find((x) => x.feedUrl)?.feedUrl;
  if (!feedUrl) throw new PodcastError("Apple Podcasts không công khai RSS của podcast này.");
  return feedUrl;
}

/** guid của 1 tập Apple Podcasts (link có ?i=…) — để chọn sẵn đúng tập trong danh sách. Lỗi → null */
async function appleEpisodeGuid(podcastId: string, episodeId: string): Promise<string | null> {
  // Tra thẳng mã tập hay trả rỗng (nhất là tập mới) → tra danh sách tập của kênh trước, không thấy mới tra mã tập
  for (const url of [
    `https://itunes.apple.com/lookup?id=${podcastId}&entity=podcastEpisode&limit=200`,
    `https://itunes.apple.com/lookup?id=${episodeId}&entity=podcastEpisode`,
  ]) {
    try {
      const { data } = await safeFetch(url, { maxBytes: 4 * 1024 * 1024 });
      const r = JSON.parse(decoder.decode(data)) as { results?: { trackId?: number; episodeGuid?: string }[] };
      const guid = r.results?.find((x) => String(x.trackId) === episodeId)?.episodeGuid;
      if (guid) return guid;
    } catch {
      /* thử cách sau */
    }
  }
  return null;
}

/** Đọc RSS (cache 10 phút để chọn tập / lấy phụ đề không phải tải lại) */
export async function fetchFeed(feedUrl: string, { fresh = false } = {}): Promise<PodcastFeed> {
  const key = `podfeed:${feedUrl}`;
  if (!fresh) {
    const cached = getCached<PodcastFeed>(key);
    if (cached) return cached;
  }
  const { data, contentType } = await safeFetch(feedUrl, { maxBytes: FEED_MAX_BYTES });
  const text = decoder.decode(data);
  if (!/<(rss|feed|channel)[\s>]/i.test(text.slice(0, 5000)) && !isFeedType(contentType)) {
    throw new PodcastError("Link này không phải RSS podcast.");
  }
  const feed = parseFeed(text, feedUrl);
  if (!feed.episodes.length) throw new PodcastError("RSS không có tập nào kèm file audio.");
  setCached(key, feed, 10 * 60_000);
  return feed;
}

export type PodcastLookup =
  | { kind: "feed"; feed: PodcastFeed; selectedGuid: string | null }
  | { kind: "audio"; episode: PodcastEpisode };

/** Admin dán link → danh sách tập của RSS (Apple Podcasts đổi sang RSS), hoặc 1 tập nếu là link file audio */
export async function lookupPodcast(input: string): Promise<PodcastLookup> {
  const c = classifyPodcastInput(input);
  if (!c) throw new PodcastError("Link không hợp lệ.");
  if (c.kind === "apple") {
    const [feedUrl, guid] = await Promise.all([appleFeed(c.podcastId), c.episodeId ? appleEpisodeGuid(c.podcastId, c.episodeId) : null]);
    return { kind: "feed", feed: await fetchFeed(feedUrl), selectedGuid: guid };
  }
  const audioEpisode = (url: string, type = ""): PodcastLookup => {
    const name = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "").replace(/\.[^.]+$/, "");
    return {
      kind: "audio",
      episode: { guid: "", title: name || "Audio", audioUrl: url, audioType: type, duration: null, pubDate: null, link: "", image: "", transcripts: [] },
    };
  };
  if (c.kind === "audio") {
    await assertPublicHost(new URL(c.url)); // link nội bộ → báo ngay, không đợi tới lúc tải audio
    return audioEpisode(c.url);
  }
  // Không rõ: hỏi header trước — audio thì khỏi tải cả file
  const head = await safeFetch(c.url, { maxBytes: 0, bodyless: true });
  if (isAudioType(head.contentType)) return audioEpisode(c.url, head.contentType.split(";")[0]);
  return { kind: "feed", feed: await fetchFeed(c.url), selectedGuid: null };
}

/** Tìm lại 1 tập trong RSS theo guid (link audio cũ hết hạn / đổi) */
export async function findEpisode(feedUrl: string, guid: string, { fresh = false } = {}): Promise<PodcastEpisode | null> {
  const feed = await fetchFeed(feedUrl, { fresh });
  return feed.episodes.find((e) => e.guid === guid) ?? null;
}

// ---- Phụ đề ----

/** Mã track phụ đề lấy từ RSS (<podcast:transcript>) */
export const RSS_TRACK_CODE = "de";
const RSS_TRACK: Track = { languageCode: RSS_TRACK_CODE, name: "Transcript của podcast", auto: false };

/** Transcript tiếng Đức có định dạng có thời gian (SRT / VTT / JSON) — bỏ HTML / text thường */
export function pickTranscriptRef(refs: PodcastTranscriptRef[], feedLanguage: string): PodcastTranscriptRef | null {
  const german = (lang: string) => (lang || feedLanguage || "de").startsWith("de");
  const timed = refs.filter((r) => german(r.language) && /srt|subrip|vtt|json/.test(r.type));
  const rank = (r: PodcastTranscriptRef) => (/srt|subrip/.test(r.type) ? 0 : /vtt/.test(r.type) ? 1 : 2);
  return timed.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

/** JSON transcript chuẩn Podcasting 2.0: { segments: [{ startTime, endTime, body }] } */
export function parseJsonTranscript(text: string): Segment[] {
  const j = JSON.parse(text) as { segments?: { startTime?: number; endTime?: number; body?: string }[] };
  const srt = (j.segments ?? [])
    .filter((s) => typeof s.startTime === "number" && typeof s.body === "string" && s.body.trim())
    .map((s, i) => {
      const end = typeof s.endTime === "number" && s.endTime > s.startTime! ? s.endTime : s.startTime! + 2;
      return `${i + 1}\n${srtTime(s.startTime!)} --> ${srtTime(end)}\n${s.body!.trim()}`;
    })
    .join("\n\n");
  return parseSubtitleFile(srt);
}

function srtTime(t: number): string {
  const ms = Math.round(t * 1000);
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
}

async function loadRssTranscript(ref: PodcastTranscriptRef): Promise<Segment[]> {
  const { data } = await safeFetch(ref.url, { maxBytes: TRANSCRIPT_MAX_BYTES });
  const text = decoder.decode(data);
  let segments = /json/.test(ref.type) ? parseJsonTranscript(text) : parseSubtitleFile(text);
  if (segments.length) segments = await ensurePunctuation(segments);
  return segments;
}

/** Đuôi file theo link / kiểu nội dung — Whisper (Groq) xét đuôi tên file */
function audioFilename(url: string, contentType: string): string {
  const ext = new URL(url).pathname.match(/\.(mp3|m4a|aac|mp4|ogg|oga|opus|wav|flac|webm)$/i)?.[1]?.toLowerCase();
  if (ext) return `audio.${ext === "aac" ? "m4a" : ext === "oga" ? "ogg" : ext}`;
  if (/mpeg|mp3/.test(contentType)) return "audio.mp3";
  if (/mp4|m4a|aac/.test(contentType)) return "audio.m4a";
  if (/ogg|opus/.test(contentType)) return "audio.ogg";
  return "audio.mp3";
}

/** Tải audio của 1 tập */
export async function downloadEpisodeAudio(audioUrl: string, audioType = ""): Promise<{ blob: Blob; filename: string }> {
  const { data, contentType, url } = await safeFetch(audioUrl, { maxBytes: await maxSourceBytes(), timeoutMs: 10 * 60_000 });
  return {
    blob: new Blob([data.buffer as ArrayBuffer], { type: contentType.split(";")[0] || "audio/mpeg" }),
    filename: audioFilename(url, contentType || audioType),
  };
}

const gp = globalThis as unknown as { __podInflight?: Map<string, Promise<Transcript>> };
const inflight = (gp.__podInflight ??= new Map());

/**
 * Phụ đề tiếng Đức của 1 tập (cache vĩnh viễn như video YouTube, khoá theo mã "pod:…"):
 * - lang trống → transcript trong RSS nếu có, không có thì Whisper
 * - lang = "de" → transcript trong RSS · "whisper" / "whisper-v2" → Whisper
 */
export async function getPodcastTranscript(
  ep: PodcastEpisode,
  { lang, feedLanguage = "", whisper = true }: { lang?: string; feedLanguage?: string; whisper?: boolean } = {},
): Promise<Transcript> {
  const videoId = podcastVideoId(ep);
  const ref = pickTranscriptRef(ep.transcripts, feedLanguage);
  const canWhisper = whisper && whisperEnabled();
  const tracksFor = (track?: Track) => [...(ref ? [RSS_TRACK] : []), ...(canWhisper ? whisperOptions(track) : [])];
  const withTracks = (t: Transcript): Transcript => {
    // Bản lưu cũ mang tên "Whisper v1 / v2" → đổi theo tên hiện tại
    const track = isWhisper(t.track.languageCode) ? WHISPER_TRACKS[t.track.languageCode === WHISPER ? "v1" : "v2"] : t.track;
    return { ...t, track, tracks: tracksFor(track) };
  };

  const rssKey = `ytp:${videoId}:${RSS_TRACK_CODE}`;
  const whisperKey = (v: WhisperVersion) => `yt:${videoId}:${v === "v1" ? WHISPER : WHISPER_V2}`;
  const wanted: WhisperVersion = lang === WHISPER ? "v1" : lang === WHISPER_V2 ? "v2" : whisperVersion();

  if (!isWhisper(lang)) {
    const c = getCached<Transcript>(rssKey);
    if (c) return withTracks(c);
  }
  if (isWhisper(lang) || !ref) {
    const c = getCached<Transcript>(whisperKey(wanted)) ?? (lang ? null : getCached<Transcript>(whisperKey(wanted === "v1" ? "v2" : "v1")));
    if (c) return withTracks(c);
  }

  const flightKey = `${videoId}:${lang ?? ""}`;
  const pending = inflight.get(flightKey);
  if (pending) return pending;
  const run = async (): Promise<Transcript> => {
    if (ref && !isWhisper(lang)) {
      try {
        const segments = await loadRssTranscript(ref);
        if (segments.length) {
          const result: Transcript = { videoId, title: ep.title, track: RSS_TRACK, tracks: tracksFor(), segments };
          setCached(rssKey, result, null);
          setCached(`ytp:${videoId}:default`, result, null);
          return result;
        }
        if (!canWhisper) throw new PodcastError("Transcript trong RSS rỗng hoặc không đọc được.");
      } catch (e) {
        if (!canWhisper) throw e;
      }
    }
    if (!canWhisper) {
      throw new PodcastError(whisper ? "Tập này không có transcript tiếng Đức, và Whisper chưa được bật." : "Tập này chưa có transcript tiếng Đức.");
    }
    const { blob, filename } = await downloadEpisodeAudio(ep.audioUrl, ep.audioType);
    const r = await transcribeLongAudio(blob, filename, { version: wanted });
    let { segments } = r;
    if (r.version === "v2") segments = await ensurePunctuation(segments);
    if (!segments.length) throw new PodcastError("Whisper không nhận dạng được câu nào.");
    const track = WHISPER_TRACKS[r.version];
    const result: Transcript = { videoId, title: ep.title, track, tracks: tracksFor(track), segments };
    setCached(whisperKey(r.version), result, null);
    return result;
  };
  const p = run().finally(() => inflight.delete(flightKey));
  inflight.set(flightKey, p);
  return p;
}
