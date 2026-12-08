/**
 * Phần thuần (không mạng, không DB) của tính năng podcast: đọc RSS, nhận dạng link, kiểm tra IP, tạo mã bài.
 * Tách riêng để test được bằng node --test (tools/podcast.test.mjs).
 */
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { PODCAST_PREFIX } from "./media";

export type PodcastTranscriptRef = { url: string; type: string; language: string };

export type PodcastEpisode = {
  guid: string;
  title: string;
  audioUrl: string;
  audioType: string;
  duration: number | null; // giây
  pubDate: number | null; // ms
  link: string; // trang tập
  image: string; // ảnh bìa riêng của tập (trống → dùng ảnh kênh)
  transcripts: PodcastTranscriptRef[];
};

export type PodcastFeed = {
  feedUrl: string;
  title: string;
  link: string;
  image: string;
  language: string;
  episodes: PodcastEpisode[];
};

export const MAX_EPISODES = 300;

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

/** Giải mã &amp; &#228; &#xE4; … */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Nội dung chữ của 1 thẻ: bỏ CDATA, bỏ thẻ HTML lồng bên trong, giải mã entity */
function textOf(raw: string | undefined): string {
  if (!raw) return "";
  const s = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  return decodeEntities(s.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

const esc = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Nội dung thẻ đầu tiên <name …>…</name> (không phân biệt hoa thường) */
function tag(xml: string, name: string): string | undefined {
  const m = xml.match(new RegExp(`<${esc(name)}(?:\\s[^>]*)?>([\\s\\S]*?)</${esc(name)}>`, "i"));
  return m?.[1];
}

/** Các thuộc tính của mọi thẻ <name …> (cả dạng tự đóng) */
function tagAttrs(xml: string, name: string): Record<string, string>[] {
  const out: Record<string, string>[] = [];
  for (const m of xml.matchAll(new RegExp(`<${esc(name)}(\\s[^>]*?)?\\/?>`, "gi"))) {
    const attrs: Record<string, string> = {};
    for (const a of (m[1] ?? "").matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) attrs[a[1].toLowerCase()] = decodeEntities(a[3] ?? a[4] ?? "");
    out.push(attrs);
  }
  return out;
}

/** "1:02:03" / "62:03" / "3723" → giây */
export function parseDuration(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) return Math.round(Number(t));
  const parts = t.split(":").map(Number);
  if (parts.length > 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

const httpUrl = (s: string, base?: string): string => {
  if (!s.trim()) return ""; // new URL("", base) trả về chính base → ảnh bìa / link trống thành link RSS
  try {
    const u = new URL(s.trim(), base);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
};

/** RSS 2.0 (kèm iTunes / Podcasting 2.0) hoặc Atom → thông tin kênh + các tập có file audio */
export function parseFeed(xml: string, feedUrl: string): PodcastFeed {
  const firstItem = xml.search(/<(item|entry)[\s>]/i);
  const head = firstItem === -1 ? xml : xml.slice(0, firstItem);
  const channelImage =
    tagAttrs(head, "itunes:image")[0]?.href || textOf(tag(tag(head, "image") ?? "", "url")) || "";
  const feed: PodcastFeed = {
    feedUrl,
    title: textOf(tag(head, "title")),
    link: httpUrl(textOf(tag(head, "link")) || tagAttrs(head, "link").find((a) => a.rel !== "self" && a.href)?.href || "", feedUrl),
    image: httpUrl(channelImage, feedUrl),
    language: textOf(tag(head, "language")).toLowerCase(),
    episodes: [],
  };

  for (const m of xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)) {
    if (feed.episodes.length >= MAX_EPISODES) break;
    const it = m[2];
    const enclosure =
      tagAttrs(it, "enclosure").find((a) => a.url && (!a.type || /^(audio|video)\//i.test(a.type))) ??
      tagAttrs(it, "link")
        .filter((a) => a.rel === "enclosure" && a.href)
        .map((a) => ({ url: a.href, type: a.type ?? "" }))[0];
    const audioUrl = enclosure ? httpUrl(enclosure.url, feedUrl) : "";
    if (!audioUrl) continue;
    const pub = textOf(tag(it, "pubDate") ?? tag(it, "published") ?? tag(it, "updated"));
    const pubMs = pub ? Date.parse(pub) : NaN;
    feed.episodes.push({
      guid: textOf(tag(it, "guid") ?? tag(it, "id")) || audioUrl,
      title: textOf(tag(it, "title")) || "(không tên)",
      audioUrl,
      audioType: enclosure?.type ?? "",
      duration: parseDuration(textOf(tag(it, "itunes:duration"))),
      pubDate: Number.isFinite(pubMs) ? pubMs : null,
      link: httpUrl(textOf(tag(it, "link")) || tagAttrs(it, "link").find((a) => (!a.rel || a.rel === "alternate") && a.href)?.href || "", feedUrl),
      image: httpUrl(tagAttrs(it, "itunes:image")[0]?.href ?? "", feedUrl),
      transcripts: tagAttrs(it, "podcast:transcript")
        .filter((a) => a.url)
        .map((a) => ({ url: httpUrl(a.url, feedUrl), type: (a.type ?? "").toLowerCase(), language: (a.language ?? "").toLowerCase() }))
        .filter((t) => t.url),
    });
  }
  return feed;
}

/** Mã bài của 1 tập: "pod:" + 12 ký tự hex của sha256(guid) — tập không có guid thì băm link audio (bỏ query tracking) */
export function podcastVideoId(ep: { guid?: string | null; audioUrl: string }): string {
  const key = ep.guid?.trim() || ep.audioUrl.split("?")[0];
  return PODCAST_PREFIX + createHash("sha256").update(key).digest("hex").slice(0, 12);
}

/** Mã kênh podcast trong bảng yt_channels: "pod:" + 12 ký tự hex của sha256(link RSS) */
export function podcastChannelId(feedUrl: string): string {
  return PODCAST_PREFIX + createHash("sha256").update(feedUrl.trim()).digest("hex").slice(0, 12);
}

const AUDIO_EXT = /\.(mp3|m4a|aac|mp4|ogg|oga|opus|wav|flac|webm)$/i;

export type PodcastInput = { kind: "apple"; podcastId: string; episodeId: string | null } | { kind: "audio"; url: string } | { kind: "url"; url: string };

/** Admin dán gì: link Apple Podcasts / link file audio / link khác (RSS hoặc audio — phải tải về mới biết) */
export function classifyPodcastInput(input: string): PodcastInput | null {
  const s = input.trim();
  const url = httpUrl(/^[a-z][\w+.-]*:\/\//i.test(s) ? s : `https://${s}`);
  if (!url) return null;
  const u = new URL(url);
  if (/(^|\.)podcasts\.apple\.com$/i.test(u.hostname) || /(^|\.)itunes\.apple\.com$/i.test(u.hostname)) {
    const id = u.pathname.match(/\/id(\d+)/)?.[1];
    if (id) return { kind: "apple", podcastId: id, episodeId: u.searchParams.get("i")?.match(/^\d+$/)?.[0] ?? null };
  }
  if (AUDIO_EXT.test(u.pathname)) return { kind: "audio", url };
  return { kind: "url", url };
}

/** IP public (không phải loopback / mạng nội bộ / link-local / CGNAT / multicast / dành riêng) — chống SSRF */
export function isPublicIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 169 && b === 254) return false; // link-local, metadata đám mây
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && (b === 168 || (b === 0 && ip.split(".")[2] === "0"))) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    return true;
  }
  if (v === 6) {
    const s = ip.toLowerCase().replace(/^\[|\]$/g, "");
    const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicIp(mapped[1]);
    if (s === "::" || s === "::1") return false;
    if (/^f[cd]/.test(s)) return false; // fc00::/7 (ULA)
    if (/^fe[89ab]/.test(s)) return false; // fe80::/10
    if (/^ff/.test(s)) return false; // multicast
    if (/^2001:0?db8:/.test(s)) return false; // tài liệu
    if (/^::ffff:/.test(s) || /^64:ff9b:/.test(s)) return false; // dạng hex / NAT64 → không đoán, chặn
    return true;
  }
  return false;
}
