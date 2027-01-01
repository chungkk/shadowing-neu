import "server-only";
import { connection } from "next/server";
import { parseYouTubeXml, type Segment } from "./subtitles";
import { getCached, setCached } from "./db";
import { whisperEnabled } from "./whisper";
import { listenAgain, maxSourceBytes, transcribeLongAudio } from "./audio-prep";
import { isPodcastId } from "./media";
import { addPunctuation, ensurePunctuation, lacksPunctuation, punctuationEnabled, punctuationIncomplete } from "./punctuate";
import { checkWithSubtitles, secondEarKey, type SubCheck } from "./sub-check";
import { trackKey, WHISPER_KEY } from "./track-key";
import { YtdlpMissingError, ytdlpAudio, ytdlpCaptions, ytdlpVideo } from "./ytdlp";
import { allow } from "./rate-limit";

export { extractVideoId } from "./youtube-id";

/** Giá trị `lang` đặc biệt: bỏ qua phụ đề YouTube, tạo bằng Whisper ("-v2": mã đã lưu trong DB, giữ nguyên; "whisper" = v1 cũ, không đọc nữa) */
export const WHISPER = WHISPER_KEY;
export const isWhisper = (code?: string) => code === WHISPER;

export type Track = { languageCode: string; name: string; auto: boolean };

export type Transcript = {
  contributedBy?: number; // id người dùng app đã gửi phụ đề này lên (lấy trên điện thoại)
  videoId: string;
  title: string;
  track: Track; // track đang dùng (languageCode = WHISPER nếu do Whisper tạo)
  tracks: Track[]; // các track có thể chọn (đã gồm Whisper nếu được cấu hình)
  segments: Segment[];
  checks?: SubCheck[]; // Whisper: những chỗ đã sửa / nghi ngờ khi đối chiếu với phụ đề YouTube
};

const UA = "com.google.android.youtube/20.10.38 (Linux; U; Android 14)";
const isGerman = (t: Track) => t.languageCode.startsWith("de");

/** Bản cache cũ có thể lẫn track ngôn ngữ khác → lọc lại; track đang dùng không phải tiếng Đức thì bỏ cache */
function germanOnly(t: Transcript | null): Transcript | null {
  if (!t || (!isWhisper(t.track.languageCode) && !isGerman(t.track))) return null;
  const hasWhisper = t.tracks.some((x) => x.languageCode.startsWith("whisper"));
  // Bản lưu cũ có thể còn lựa chọn đã bỏ (Whisper v1, "Original + Whisper") / tên cũ → dựng lại
  return {
    ...t,
    track: isWhisper(t.track.languageCode) ? WHISPER_TRACK : t.track,
    tracks: [...t.tracks.filter(isGerman), ...(hasWhisper ? [WHISPER_TRACK] : [])],
  };
}

export const WHISPER_TRACK: Track = { languageCode: WHISPER, name: "🤖 Whisper", auto: false };

type PlayerResponse = {
  playabilityStatus?: { status?: string; reason?: string };
  videoDetails?: {
    title?: string;
    lengthSeconds?: string;
    author?: string;
    shortDescription?: string;
    defaultAudioLanguage?: string;
  };
  captions?: {
    playerCaptionsTracklistRenderer?: {
      captionTracks?: {
        baseUrl: string;
        languageCode: string;
        kind?: string;
        name?: { simpleText?: string; runs?: { text: string }[] };
      }[];
    };
  };
  streamingData?: {
    adaptiveFormats?: AudioFormat[];
  };
};

type AudioFormat = {
  itag: number;
  url?: string;
  mimeType: string;
  contentLength?: string;
  bitrate?: number;
  isDrc?: boolean;
  // Video có nhiều track audio (YouTube tự lồng tiếng AI sang ngôn ngữ khác): mỗi itag có 1 bản / track
  audioTrack?: { displayName?: string; isAutoDubbed?: boolean; id?: string; audioIsDefault?: boolean };
};

function inferDefaultAudioLang(player: PlayerResponse): string | undefined {
  const direct = player.videoDetails?.defaultAudioLanguage?.trim();
  if (direct) return direct;
  const formats = player.streamingData?.adaptiveFormats ?? [];
  const orig = formats.find(
    (f) =>
      f.mimeType.startsWith("audio/") &&
      !f.audioTrack?.isAutoDubbed &&
      (f.audioTrack?.audioIsDefault || /acont(%3D|=)original/.test(f.url ?? "")) &&
      f.audioTrack?.id,
  );
  const idPart = orig?.audioTrack?.id?.split(".")[0]?.trim();
  return idPart || undefined;
}

// Client VISIONOS (giống yt-dlp 2026.08): khi gửi kèm visitorData, link audio tải được trọn file
// mà không cần PO token. Client ANDROID chỉ cho tải ~1MB đầu (≈3 phút audio).
const VISIONOS_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
const VISIONOS_CLIENT = {
  clientName: "VISIONOS",
  clientVersion: "1.02",
  deviceMake: "Apple",
  deviceModel: "RealityDevice17,1",
  userAgent: VISIONOS_UA,
  osName: "visionOS",
  osVersion: "26.5.23O471",
  hl: "de",
};

// visitorData lấy từ trang watch, dùng lại trong 1 giờ
let visitor: { data: string; exp: number } | null = null;
async function getVisitorData(videoId: string): Promise<string | undefined> {
  if (visitor && visitor.exp > Date.now()) return visitor.data;
  const res = await fetch(`https://www.youtube.com/watch?v=${videoId}&hl=de`, {
    headers: { "User-Agent": VISIONOS_UA },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const data = (await res.text()).match(/"VISITOR_DATA":"([^"]+)"/)?.[1];
  if (data) visitor = { data, exp: Date.now() + 3600_000 };
  return data;
}

/** Gọi player API bằng client VISIONOS (cần visitorData). Lỗi / bị chặn → trả về null. */
async function fetchVisionPlayer(videoId: string): Promise<PlayerResponse | null> {
  try {
    const visitorData = await getVisitorData(videoId);
    if (!visitorData) return null;
    const res = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": VISIONOS_UA,
        "X-YouTube-Client-Name": "101",
        "X-YouTube-Client-Version": VISIONOS_CLIENT.clientVersion,
        "X-Goog-Visitor-Id": visitorData,
      },
      body: JSON.stringify({ context: { client: { ...VISIONOS_CLIENT, visitorData } }, videoId }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    const player: PlayerResponse = await res.json();
    if (player.playabilityStatus?.status !== "OK") {
      visitor = null; // visitorData có thể đã bị đánh dấu, lần sau lấy mới
      return null;
    }
    return player;
  } catch {
    return null;
  }
}

/** Lấy danh sách luồng audio tải được trọn file (client VISIONOS). Lỗi → trả về null. */
async function fetchAudioFormats(videoId: string): Promise<AudioFormat[] | null> {
  return (await fetchVisionPlayer(videoId))?.streamingData?.adaptiveFormats ?? null;
}

// Client ANDROID của Innertube trả về link phụ đề + link audio dùng được trực tiếp (không cần PO token).
// IP server (VPS/cloud) hay bị ANDROID đòi đăng nhập ("Sign in to confirm you're not a bot") → thử VISIONOS.
async function fetchPlayer(videoId: string): Promise<PlayerResponse> {
  const res = await fetch("https://www.youtube.com/youtubei/v1/player?prettyPrint=false", {
    method: "POST",
    headers: { "Content-Type": "application/json", "User-Agent": UA },
    body: JSON.stringify({
      context: { client: { clientName: "ANDROID", clientVersion: "20.10.38", hl: "de" } },
      videoId,
    }),
    cache: "no-store",
  });
  const player: PlayerResponse | null = res.ok ? await res.json() : null;
  const status = player?.playabilityStatus?.status;
  if (player && (!status || status === "OK")) return player;

  const vision = await fetchVisionPlayer(videoId);
  if (vision) return vision;
  if (!player) throw new Error(`YouTube trả về lỗi ${res.status}`);
  const reason = player.playabilityStatus?.reason ?? "";
  if (/in deinem Land|in your country/i.test(reason)) throw new GeoBlockedError();
  throw new Error(reason || `Video không khả dụng (${status})`);
}

/** Video dài quá giới hạn cho khách — báo trước khi tải gì (thông báo hiện thẳng cho người dùng) */
export class VideoTooLongError extends Error {
  constructor(duration: number, max: number) {
    super(
      `Video này dài ${Math.round(duration / 60)} phút — hiện chỉ hỗ trợ video tối đa ${Math.round(max / 60)} phút. ` +
        "Bạn chọn video ngắn hơn nhé.",
    );
  }
}

/** Video nói tiếng khác (thông báo hiện thẳng cho người dùng) */
export class NotGermanError extends Error {
  constructor() {
    super("Video này không nói tiếng Đức. Chọn một video tiếng Đức nhé.");
  }
}

/** Video bị chủ kênh giới hạn quốc gia (vd. ARD/WDR chỉ cho xem ở Đức) — yt-dlp cũng không tải được */
export class GeoBlockedError extends Error {
  constructor() {
    super(
      "Video này chỉ cho xem ở một số quốc gia (thường là video của đài truyền hình Đức như ARD, WDR, ZDF), " +
        "server không lấy được phụ đề. Hãy chọn video khác.",
    );
  }
}

function pickAudio(formats: AudioFormat[]): AudioFormat | undefined {
  // Bỏ bản DRC (đã nén dải động) — nghe khác bản gốc; 139 = m4a ~48kbps (≈21MB/giờ), 249 = webm opus ~50kbps
  const all = formats.filter((f) => f.mimeType.startsWith("audio/") && f.url && f.contentLength && !f.isDrc);
  // Chỉ lấy giọng GỐC: bản lồng tiếng (vd. tiếng Anh do AI) cùng itag 139 hay đứng trước → Whisper nghe tiếng Anh
  // rồi "dịch" sang tiếng Đức. Track gốc có xtags "acont=original" trong link.
  const original = all.filter(
    (f) => !f.audioTrack || /acont(%3D|=)original/.test(f.url ?? "") || /original/i.test(f.audioTrack.displayName ?? ""),
  );
  const ok = original.length ? original : all.filter((f) => !f.audioTrack?.isAutoDubbed);
  return (
    ok.find((f) => f.itag === 139) ??
    ok.find((f) => f.itag === 249) ??
    ok.sort((a, b) => (a.bitrate ?? 0) - (b.bitrate ?? 0))[0]
  );
}

/** Tải 1 khúc; YouTube thỉnh thoảng treo request vài chục giây → timeout ngắn + thử lại. */
async function fetchRange(url: string, ua: string, a: number, b: number): Promise<ArrayBuffer> {
  let lastStatus = 0;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(`${url}&range=${a}-${b}`, {
        headers: { "User-Agent": ua },
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      if (res.ok) return await res.arrayBuffer();
      lastStatus = res.status;
      if (res.status === 403 || res.status === 400) break; // bị chặn, thử lại vô ích
    } catch {
      // timeout / lỗi mạng → thử lại
    }
  }
  if (lastStatus === 403 || lastStatus === 400) {
    throw new Error(
      "YouTube chặn tải audio của video này. " +
        "Hãy dùng phụ đề YouTube của video.",
    );
  }
  throw new Error(`Không tải được audio${lastStatus ? ` (${lastStatus})` : " (hết thời gian chờ)"}`);
}

/**
 * Tải audio nhỏ nhất của video. YouTube bóp băng thông khi tải nguyên file (~7KB/s),
 * nhưng tải theo từng khúc `&range=` song song thì gần như tức thì.
 * Ưu tiên client VISIONOS (tải được video dài); không được thì dùng luồng của client ANDROID
 * (chỉ video ngắn dưới ~3 phút).
 */
async function downloadAudio(videoId: string, player: PlayerResponse): Promise<{ blob: Blob; filename: string }> {
  const visionFormats = await fetchAudioFormats(videoId);
  const vf = visionFormats && pickAudio(visionFormats);
  const af = pickAudio(player.streamingData?.adaptiveFormats ?? []);
  const f = vf ?? af;
  const ua = vf ? VISIONOS_UA : UA;
  if (!f) throw new Error("Không tìm thấy luồng audio của video.");

  const size = Number(f.contentLength);
  // Có ffmpeg → nhận audio lớn (nén / cắt đoạn trong lib/audio-prep.ts); không có → giới hạn của Whisper như cũ
  if (size > (await maxSourceBytes())) throw new Error("Video quá dài để tạo phụ đề bằng Whisper.");
  if (!vf && size > 2 * 1024 * 1024) {
    // Client ANDROID chỉ cho tải ~1–2MB đầu → báo luôn, khỏi tải dở
    throw new Error(
      "YouTube chặn tải audio của video này (hiện chỉ video ngắn dưới ~3 phút mới tải được). " +
        "Hãy dùng phụ đề YouTube của video.",
    );
  }

  const CHUNK = 1024 * 1024;
  const ranges: [number, number][] = [];
  for (let s = 0; s < size; s += CHUNK) ranges.push([s, Math.min(s + CHUNK, size) - 1]);

  // Hàng đợi 6 luồng song song (1 khúc chậm không chặn cả lượt)
  const parts: ArrayBuffer[] = new Array(ranges.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(6, ranges.length) }, async () => {
      while (next < ranges.length) {
        const i = next++;
        parts[i] = await fetchRange(f.url!, ua, ...ranges[i]);
      }
    }),
  );

  const mime = f.mimeType.split(";")[0];
  return { blob: new Blob(parts, { type: mime }), filename: mime === "audio/webm" ? "audio.webm" : "audio.m4a" };
}

async function fetchCaptions(url: string): Promise<Segment[]> {
  // srv3: phụ đề tự động có thời gian từng từ (để cắt câu chính xác)
  const res = await fetch(url.replace(/&fmt=[^&]*/, "") + "&fmt=srv3", { cache: "no-store" });
  if (!res.ok) throw new Error(`Không tải được phụ đề (${res.status})`);
  return parseYouTubeXml(await res.text());
}

/** Thử cách thường (Innertube); lỗi thì dùng yt-dlp. Server không có yt-dlp → báo lỗi gốc. */
async function orYtdlp<T>(primary: () => Promise<T>, fallback: () => Promise<T>): Promise<T> {
  try {
    return await primary();
  } catch (e) {
    if (e instanceof GeoBlockedError) throw e; // yt-dlp cũng bị chặn theo quốc gia → khỏi thử, giữ lý do rõ ràng
    try {
      return await fallback();
    } catch (err) {
      throw err instanceof YtdlpMissingError ? e : err;
    }
  }
}

type Source = {
  title: string;
  duration?: number; // giây (YouTube có thể không trả về)
  channel?: string;
  description?: string;
  defaultAudioLang?: string;
  tracks: { track: Track; load: () => Promise<Segment[]> }[];
  audio: () => Promise<{ blob: Blob; filename: string }>;
};

async function fromInnertube(videoId: string): Promise<Source> {
  const player = await fetchPlayer(videoId);
  const channel = player.videoDetails?.author?.trim() || undefined;
  const rawDesc = player.videoDetails?.shortDescription;
  const description = typeof rawDesc === "string" && rawDesc.trim() ? rawDesc.slice(0, 1500) : undefined;
  return {
    title: player.videoDetails?.title ?? videoId,
    duration: Number(player.videoDetails?.lengthSeconds) || undefined,
    channel,
    description,
    defaultAudioLang: inferDefaultAudioLang(player),
    tracks: (player.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? []).map((t) => {
      const track: Track = {
        languageCode: t.languageCode,
        name: t.name?.simpleText ?? t.name?.runs?.map((r) => r.text).join("") ?? t.languageCode,
        auto: t.kind === "asr",
      };
      return {
        track,
        load: () =>
          orYtdlp(
            () => fetchCaptions(t.baseUrl),
            () => ytdlpCaptions(videoId, track),
          ),
      };
    }),
    audio: () =>
      orYtdlp(
        () => downloadAudio(videoId, player),
        async () => ytdlpAudio(videoId, await maxSourceBytes()),
      ),
  };
}

async function fromYtdlp(videoId: string): Promise<Source> {
  const { title, duration, channel, description, defaultAudioLang, tracks } = await ytdlpVideo(videoId);
  return {
    title,
    duration,
    channel,
    description,
    defaultAudioLang,
    tracks: tracks.map(({ languageCode, name, auto }) => {
      const track: Track = { languageCode, name, auto };
      return { track, load: () => ytdlpCaptions(videoId, track) };
    }),
    audio: async () => ytdlpAudio(videoId, await maxSourceBytes()),
  };
}

/**
 * Lấy phụ đề cho video:
 * - `lang` = khoá track (trackKey: "de" = thủ công, "a.de" = tự động) → track YouTube đó
 * - `lang` = WHISPER     → tạo bằng Whisper
 * - không truyền         → ưu tiên phụ đề tiếng Đức có sẵn trên YouTube (tự động > thủ công, xem pickDefault);
 *                          không có tiếng Đức / tải phụ đề lỗi → tự dùng Whisper (Groq) nếu được phép
 * Chỉ dùng phụ đề tiếng Đức. Kết quả lưu vĩnh viễn trong SQLite (cả YouTube lẫn Whisper):
 * ai lấy phụ đề video nào thì người sau mở cùng video có ngay.
 * `whisper: false` (khách chưa đăng nhập) → không được chạy Whisper mới (tốn tiền API),
 * nhưng vẫn dùng được kết quả Whisper đã có trong cache.
 * `maxSeconds`: video dài hơn → báo lỗi trước khi tải phụ đề / audio (phụ đề đã lưu sẵn vẫn mở được).
 * `germanOnly`: biết chắc video nói tiếng khác → báo lỗi, không dùng phụ đề dịch hay Whisper.
 */
export async function getYouTubeTranscript(
  videoId: string,
  lang?: string,
  {
    whisper = false,
    quotaKey,
    maxSeconds,
    background = false,
    germanOnly: onlyGerman = false,
  }: { whisper?: boolean; quotaKey?: string; maxSeconds?: number; background?: boolean; germanOnly?: boolean } = {},
): Promise<Transcript> {
  // luôn chạy lúc request (đọc cache có hạn dùng Date.now()). background: gọi từ việc chạy nền (tự đăng bài) — không có request
  if (!background) await connection();
  if (isPodcastId(videoId)) throw new Error("Bài podcast — phụ đề lấy qua lib/podcast.ts, không phải YouTube.");
  // "ytp:" — bản có thêm dấu câu cho phụ đề tự động (đổi tiền tố để không dùng lại cache cũ chưa có dấu câu)
  const cacheKey = `ytp:${videoId}:${lang || "default"}`;
  const cached = germanOnly(getCached<Transcript>(cacheKey));
  // Bản lưu cũ từng ghi nhầm phụ đề tự động vào khoá "de" của bản thủ công → video có đúng track đang hỏi thì bỏ qua, lấy lại
  const wrongTrack = !!cached && !!lang && trackKey(cached.track) !== lang && cached.tracks.some((t) => trackKey(t) === lang);
  // germanOnly: bản lưu có thể là phụ đề dịch của video tiếng khác → chỉ tin khi có phụ đề tự động tiếng Đức (= video nói tiếng Đức), không thì hỏi lại YouTube
  const trusted = (t: Transcript) => !onlyGerman || t.tracks.some((x) => x.auto && isGerman(x));
  if (cached && !wrongTrack && trusted(cached)) return cached;

  // Whisper đã từng chạy cho video này → dùng lại, khỏi tốn tiền
  if (isWhisper(lang) || !lang) {
    const w = germanOnly(getCached<Transcript>(`yt:${videoId}:${WHISPER}`));
    if (w && trusted(w) && (lang || !w.tracks.some((t) => isGerman(t)))) return w;
  }

  // Cùng video đang được lấy (người khác vừa mở) → chờ chung một lần, không gọi YouTube/LLM/Whisper lặp lại
  const flightKey = `${videoId}:${lang || "default"}:${whisper ? 1 : 0}:${maxSeconds ?? 0}:${onlyGerman ? 1 : 0}`;
  const pending = inflight.get(flightKey);
  if (pending) return pending;

  // Chỉ tính hạn mức khi thật sự phải lấy mới (mở video đã có cache thì không tốn lượt)
  if (quotaKey && !allow(`ytfetch:${quotaKey}`, FETCH_MAX, FETCH_WINDOW)) {
    throw new Error("Bạn mở quá nhiều video mới trong thời gian ngắn. Thử lại sau ít phút nhé.");
  }
  if (active.n >= MAX_CONCURRENT_FETCHES) {
    throw new Error("Máy chủ đang bận lấy phụ đề cho video khác. Thử lại sau ít phút nhé.");
  }
  active.n++;
  const p = fetchTranscript(videoId, cacheKey, lang, whisper, quotaKey, maxSeconds, onlyGerman).finally(() => {
    active.n--;
    inflight.delete(flightKey);
  });
  inflight.set(flightKey, p);
  return p;
}

// Lấy phụ đề mới tốn tài nguyên (yt-dlp chạy tới vài phút, LLM thêm dấu câu, Whisper) → giới hạn
const FETCH_MAX = 10; // video mới / người (hoặc IP với khách) / 10 phút
const FETCH_WINDOW = 10 * 60_000;
const WHISPER_PER_DAY = 5; // lần chạy Whisper / người / ngày
const MAX_CONCURRENT_FETCHES = 3; // số lần lấy phụ đề chạy cùng lúc trên server

// Để ở globalThis → dùng chung giữa các route (mỗi route có bản module riêng)
const gy = globalThis as unknown as { __ytInflight?: Map<string, Promise<Transcript>>; __ytActive?: { n: number } };
const inflight = (gy.__ytInflight ??= new Map());
const active = (gy.__ytActive ??= { n: 0 });

async function fetchTranscript(
  videoId: string,
  cacheKey: string,
  lang: string | undefined,
  whisper: boolean,
  quotaKey: string | undefined,
  maxSeconds?: number,
  onlyGerman = false,
): Promise<Transcript> {

  // IP server (VPS) bị YouTube chặn ("…kein Bot…") → dùng yt-dlp + PO token
  const { title, duration, description, defaultAudioLang, tracks: allTracks, audio } = await orYtdlp(
    () => fromInnertube(videoId),
    () => fromYtdlp(videoId),
  );
  if (maxSeconds && duration && duration > maxSeconds) throw new VideoTooLongError(duration, maxSeconds);
  // Phụ đề tự động luôn theo tiếng nói trong video → biết được tiếng gì khi YouTube không ghi
  const spoken = defaultAudioLang ?? allTracks.find((t) => t.track.auto)?.track.languageCode;
  if (onlyGerman && spoken && !spoken.startsWith("de")) throw new NotGermanError();
  const canWhisper = whisper && whisperEnabled();
  // App học tiếng Đức → chỉ dùng phụ đề tiếng Đức (bỏ các track ngôn ngữ khác)
  const de = allTracks.filter((t) => isGerman(t.track));
  const tracks = [...de.map((t) => t.track), ...(canWhisper ? [WHISPER_TRACK] : [])];

  /** Chạy Whisper (tính hạn mức / ngày), lưu kết quả */
  const runWhisper = async (): Promise<Transcript> => {
    if (quotaKey && !allow(`whisper:${quotaKey}`, WHISPER_PER_DAY, 24 * 3600_000)) {
      throw new Error(`Mỗi ngày chỉ tạo được ${WHISPER_PER_DAY} phụ đề bằng Whisper. Mai thử lại nhé.`);
    }
    const { blob, filename } = await audio();
    // Audio lớn → nén / cắt đoạn (lib/audio-prep.ts)
    const r = await transcribeLongAudio(blob, filename);
    // Whisper đôi khi viết liền một mạch, ít dấu chấm → không cắt được câu. Thêm dấu câu bằng LLM
    // (giữ nguyên chữ + thời gian từng từ), giống phụ đề tự động của YouTube
    let segments = await ensurePunctuation(r.segments);
    if (!segments.length) throw new Error("Whisper không nhận dạng được câu nào.");
    // Đối chiếu với phụ đề có sẵn của video để sửa tên riêng / từ nghe sai: bản tự động trước, rồi bản kênh đăng.
    // Chỉ là phần thêm → không lấy được phụ đề hay lượt nghe thứ hai thì giữ chữ Whisper
    const checks: SubCheck[] = [];
    const refs = [de.find((t) => t.track.auto), de.find((t) => !t.track.auto)].filter((t) => !!t);
    if (refs.length) {
      const [again, ...loaded] = await Promise.all([listenAgain(blob, filename, r.model), ...refs.map((t) => t.load().catch(() => null))]);
      if (again) setCached(secondEarKey(videoId), again, null);
      for (const [i, ref] of loaded.entries()) {
        const c = ref?.length ? await checkWithSubtitles(segments, ref, { kind: refs[i].track.auto ? "auto" : "human", again, title, about: description }) : null;
        if (!c) continue;
        segments = c.segments;
        checks.push(c.check);
      }
      console.log(`[whisper] ${videoId}: đối chiếu ${checks.length} phụ đề, sửa ${checks.flatMap((c) => c.fixes).length} chỗ, nghi ngờ ${checks.flatMap((c) => c.doubts).length} chỗ`);
    }
    const result: Transcript = { videoId, title, track: WHISPER_TRACK, tracks, segments, checks };
    setCached(`yt:${videoId}:${WHISPER}`, result, null);
    return result;
  };

  // Phụ đề YouTube có sẵn được ưu tiên (miễn phí, nhanh); Whisper chỉ là phương án sau
  let picked: (typeof de)[number] | undefined;
  if (!isWhisper(lang)) {
    picked =
      (lang && (de.find((t) => trackKey(t.track) === lang) || de.find((t) => t.track.languageCode === lang))) ||
      pickDefault(de); // không có tiếng Đức → Whisper (bên dưới)
  }
  if (picked) {
    let ytError: Error;
    try {
      let segments = await picked.load();
      // Phụ đề tự động không có dấu câu → nhờ mô hình ngôn ngữ thêm vào (để chia được thành câu)
      if (picked.track.auto) segments = await ensurePunctuation(segments);
      if (segments.length) {
        const result = { videoId, title, track: picked.track, tracks, segments };
        // Lưu vĩnh viễn: người sau mở cùng video có phụ đề ngay (cả theo mã track cụ thể).
        // Còn đoạn thiếu dấu câu (AI hết lượt) → chỉ giữ tạm, lần sau lấy lại
        const ttl = picked.track.auto && punctuationIncomplete(segments) ? INCOMPLETE_TTL : null;
        setCached(cacheKey, result, ttl);
        if (!lang) setCached(`ytp:${videoId}:${trackKey(picked.track)}`, result, ttl);
        return result;
      }
      ytError = new Error("Phụ đề rỗng hoặc không đọc được.");
    } catch (e) {
      ytError = e as Error;
    }
    // Chọn đích danh một bản mà tải lỗi → báo lỗi, không lặng lẽ thay bằng bản khác. Tự chọn → thử Whisper nếu được phép
    if (lang) throw new Error(`Chưa tải được “${picked.track.name}”: ${/429/.test(ytError.message) ? "YouTube đang từ chối vì quá nhiều yêu cầu, thử lại sau ít phút." : ytError.message}`);
    if (!canWhisper) throw ytError;
  }

  // Không có phụ đề tiếng Đức (hoặc tải lỗi) → tạo bằng Whisper (Groq)
  if (!whisper) {
    throw new Error(
      (isWhisper(lang) ? "" : "Video này không có phụ đề tiếng Đức. ") + "Đăng nhập để tạo phụ đề bằng Whisper (AI).",
    );
  }
  if (!whisperEnabled()) {
    throw new Error(
      (isWhisper(lang) ? "Whisper chưa được bật." : "Video này không có phụ đề tiếng Đức.") +
        " Cấu hình Whisper (TRANSCRIBE_API_KEY hoặc TRANSCRIBE_API_URL) trong .env.local để tự tạo phụ đề.",
    );
  }
  return runWhisper();
}

const INCOMPLETE_TTL = 3600_000; // phụ đề còn thiếu dấu câu: giữ 1 giờ rồi làm lại

/**
 * Track tiếng Đức mặc định: phụ đề tự động (ASR của Google) trước — nghe sát lời nói, đúng thời gian từng từ;
 * phụ đề kênh tự đăng hay bị rút gọn / diễn đạt lại / lệch giờ. Bản tự động không có dấu câu → cần LLM thêm
 * dấu câu để chia câu; chưa bật LLM thì dùng bản thủ công (nếu có).
 */
function pickDefault<T extends { track: Track }>(de: T[]): T | undefined {
  const asr = de.find((t) => t.track.auto);
  const manual = de.find((t) => !t.track.auto);
  return (punctuationEnabled() ? asr ?? manual : manual ?? asr) ?? de[0];
}

/**
 * Kho câu (lib/corpus.ts): phụ đề tiếng Đức do NGƯỜI làm. Không Whisper, không ghi cache phụ đề.
 * `auto`: không có thì nhận cả phụ đề tự động — LLM thêm dấu câu (như khi tạo bài); chưa bật LLM thì bỏ qua.
 * Đã có phụ đề lưu sẵn (vd. video từng mở) → dùng luôn. Không có phụ đề dùng được → null.
 */
export async function getCorpusSubtitles(videoId: string, { auto = false } = {}): Promise<{ title: string; segments: Segment[]; auto: boolean } | null> {
  const saved = germanOnly(getCached<Transcript>(`ytp:${videoId}:default`));
  if (saved?.segments.length && !isWhisper(saved.track.languageCode) && (auto || !saved.track.auto)) return { title: saved.title, segments: saved.segments, auto: saved.track.auto };
  const { title, tracks } = await orYtdlp(
    () => fromInnertube(videoId),
    () => fromYtdlp(videoId),
  );
  const de = tracks.filter((t) => isGerman(t.track));
  const manual = de.find((t) => !t.track.auto);
  if (manual) return { title, segments: await manual.load(), auto: false };
  const asr = auto && punctuationEnabled() ? de.find((t) => t.track.auto) : undefined;
  if (!asr) return null;
  let segments = await asr.load();
  segments = await ensurePunctuation(segments);
  return { title, segments, auto: true };
}

/** Phụ đề đã lưu (không gọi YouTube) */
export async function getSavedTranscript(videoId: string, { background = false } = {}): Promise<Transcript | null> {
  if (!background) await connection();
  return (
    germanOnly(getCached<Transcript>(`ytp:${videoId}:default`)) ??
    germanOnly(getCached<Transcript>(`yt:${videoId}:${WHISPER}`))
  );
}

/**
 * Lấy phụ đề của video YouTube ở BẤT KỲ ngôn ngữ nào (dùng cho thuyết minh tiếng Việt).
 * Ưu tiên: phụ đề thủ công tiếng Việt → phụ đề thủ công ngôn ngữ gốc → phụ đề tự động tiếng Việt → phụ đề tự động ngôn ngữ gốc.
 * Nếu `preferOriginal = true` và video không phải tiếng Việt gốc: bỏ qua track tiếng Việt có sẵn để dịch chuẩn từ ngôn ngữ gốc.
 */
export async function fetchAnyYouTubeSubtitles(
  videoId: string,
  {
    maxSeconds,
    skipPunctuate = false,
    preferOriginal = false,
  }: { maxSeconds?: number; skipPunctuate?: boolean; preferOriginal?: boolean } = {},
): Promise<{
  title: string;
  duration?: number;
  channel?: string;
  description?: string;
  lang: string;
  auto: boolean;
  segments: Segment[];
} | null> {
  await connection();
  const { title, duration, channel, description, defaultAudioLang, tracks } = await orYtdlp(
    () => fromInnertube(videoId),
    () => fromYtdlp(videoId),
  );
  if (maxSeconds && duration && duration > maxSeconds) throw new VideoTooLongError(duration, maxSeconds);
  if (!tracks.length) return null;

  const baseLang = (code?: string) => (code || "").toLowerCase().split(/[-_]/)[0];
  const origBase = baseLang(defaultAudioLang) || baseLang(tracks.find((x) => x.track.auto)?.track.languageCode);
  const isVi = (t: Track) => baseLang(t.languageCode) === "vi";
  const isOrig = (t: Track) => Boolean(origBase) && baseLang(t.languageCode) === origBase;
  const isEnOrDe = (t: Track) => {
    const b = baseLang(t.languageCode);
    return b === "en" || b === "de";
  };
  const useViPriority = !preferOriginal || origBase === "vi";
  const ordered = [
    ...new Set([
      ...(useViPriority ? tracks.filter((x) => !x.track.auto && isVi(x.track)) : []),
      ...tracks.filter((x) => !x.track.auto && isOrig(x.track)),
      ...(useViPriority ? tracks.filter((x) => x.track.auto && isVi(x.track)) : []),
      ...tracks.filter((x) => x.track.auto && isOrig(x.track)),
      ...tracks.filter((x) => !x.track.auto && isEnOrDe(x.track)),
      ...tracks.filter((x) => !x.track.auto),
      ...tracks.filter((x) => x.track.auto),
    ]),
  ];

  for (const cand of ordered) {
    try {
      let segments = await cand.load();
      if (segments.length) {
        if (!skipPunctuate && cand.track.auto && punctuationEnabled() && lacksPunctuation(segments)) {
          segments = await addPunctuation(segments, cand.track.languageCode);
        }
        return {
          title,
          duration,
          channel,
          description,
          lang: cand.track.languageCode,
          auto: cand.track.auto,
          segments,
        };
      }
    } catch {
      // Thử track kế tiếp
    }
  }
  return null;
}

/**
 * Tạo phụ đề bằng Whisper tự nhận diện ngôn ngữ (không ép tiếng Đức) — dùng làm fallback cho tab Thuyết minh
 * khi video YouTube không có bất kỳ track phụ đề nào.
 */
export async function transcribeAnyYouTubeAudio(
  videoId: string,
  { quotaKey, maxSeconds, skipPunctuate = false }: { quotaKey?: string; maxSeconds?: number; skipPunctuate?: boolean } = {},
): Promise<{ title: string; channel?: string; description?: string; segments: Segment[] }> {
  await connection();
  if (!whisperEnabled()) throw new Error("Whisper chưa được bật trên server.");
  if (quotaKey && !allow(`whisper:${quotaKey}`, WHISPER_PER_DAY, 24 * 3600_000)) {
    throw new Error(`Mỗi ngày chỉ tạo được ${WHISPER_PER_DAY} phụ đề bằng Whisper. Mai thử lại nhé.`);
  }
  const { title, duration, channel, description, audio } = await orYtdlp(
    () => fromInnertube(videoId),
    () => fromYtdlp(videoId),
  );
  if (maxSeconds && duration && duration > maxSeconds) throw new VideoTooLongError(duration, maxSeconds);
  const { blob, filename } = await audio();
  const r = await transcribeLongAudio(blob, filename, { language: null });
  let { segments } = r;
  if (!skipPunctuate && punctuationEnabled() && lacksPunctuation(segments)) {
    segments = await addPunctuation(segments, "auto");
  }
  if (!segments.length) throw new Error("Whisper không nhận dạng được lời thoại nào.");
  return { title, channel, description, segments };
}
