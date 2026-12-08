import "server-only";
import { hasAnyWhisperProvider, isCloudflareDailyExhausted, isKeyDisabled, markProviderFailure, nextWhisperProviders, rateLimitWaitMs, type WhisperProvider } from "./ai-providers";
import type { Segment, Word } from "./subtitles";

/**
 * Nhận dạng giọng nói (Whisper):
 * - Mặc định xoay vòng 50/50 giữa 2 model độc lập trên Groq (whisper-large-v3 ↔ whisper-large-v3-turbo)
 *   để gấp đôi hạn mức miễn phí, và tự động chuyển dự phòng sang Cloudflare Workers AI (@cf/openai/whisper-large-v3-turbo)
 *   khi Groq báo 429 / lỗi.
 * - Không tự dùng OPENAI_API_KEY trả phí trừ khi đặt WHISPER_OPENAI_FALLBACK=1 hoặc trỏ TRANSCRIBE_API_URL tới OpenAI.
 */

/** Giới hạn file của Whisper API (Groq/OpenAI free tier: 25MB) */
export const WHISPER_MAX_BYTES = 24 * 1024 * 1024;

// Có Groq / Cloudflare / server Whisper offline (hoặc OpenAI khi bật rõ) → bật Whisper
export const whisperEnabled = () => hasAnyWhisperProvider();

// Đuôi file Whisper API (Groq/OpenAI) chấp nhận. Groq chỉ xét ĐUÔI TÊN FILE: tên "blob" / không đuôi → lỗi 400
// "file must be one of the following types", dù nội dung là m4a hợp lệ.
const EXTS = ["flac", "mp3", "mp4", "mpeg", "mpga", "m4a", "ogg", "opus", "wav", "webm"];
const MIME_EXT: Record<string, string> = {
  "audio/mp4": "m4a", "audio/m4a": "m4a", "audio/x-m4a": "m4a", "audio/aac": "m4a", "video/mp4": "mp4",
  "audio/webm": "webm", "video/webm": "webm", "audio/ogg": "ogg", "audio/opus": "opus",
  "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav",
  "audio/flac": "flac", "audio/x-flac": "flac",
};

/** Nhận định dạng thật từ vài byte đầu file (không tin tên file / MIME do client gửi). */
export function sniffAudioExt(b: Uint8Array): string | null {
  const ascii = (from: number, len: number) => String.fromCharCode(...b.subarray(from, from + len));
  if (b.length < 12) return null;
  if (ascii(4, 4) === "ftyp") return "m4a"; // MP4 / M4A (cả bản DASH của YouTube)
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return "webm"; // Matroska / WebM
  if (ascii(0, 4) === "OggS") return "ogg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WAVE") return "wav";
  if (ascii(0, 4) === "fLaC") return "flac";
  if (ascii(0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "mp3";
  return null;
}

/** Tên file gửi Whisper: đuôi theo nội dung thật → theo đuôi tên gốc → theo MIME. Không xác định được → null. */
export function whisperFilename(head: Uint8Array, filename: string, mime: string): string | null {
  const fromName = filename.split(".").pop()?.toLowerCase() ?? "";
  const ext =
    sniffAudioExt(head) ??
    (filename.includes(".") && EXTS.includes(fromName) ? fromName : null) ??
    MIME_EXT[mime.split(";")[0].trim().toLowerCase()] ??
    null;
  return ext ? `audio.${ext}` : null;
}

/**
 * Phiên bản Whisper (biến WHISPER_VERSION, mặc định "v2"):
 * - v1: code cũ, chỉ lấy thời gian theo đoạn (segment) → cắt câu chia thời gian theo số ký tự
 * - v2: lấy thêm thời gian TỪNG TỪ (+ thời điểm hết từ) → cắt câu chính xác như phụ đề tự động YouTube.
 *       v2 lỗi → tự chạy lại bằng v1.
 * KHÔNG gửi tiêu đề video làm `prompt`: đo trên 9 video có phụ đề người làm (scripts/eval-whisper.mts),
 * Whisper bắt chước văn phong của prompt (tiêu đề không dấu chấm, viết HOA…) → sai chữ tăng 8% → 19%,
 * chấm câu ít đi rõ rệt.
 */
export type WhisperVersion = "v1" | "v2";
export const whisperVersion = (): WhisperVersion => (process.env.WHISPER_VERSION === "v1" ? "v1" : "v2");

/** Gửi 1 file audio lên Whisper (tự xoay vòng Groq v3 ↔ turbo → dự phòng Cloudflare), trả về segment có timestamp + phiên bản đã dùng.
 *  `language`: mặc định "de" (bài học tiếng Đức); truyền `null` để Whisper tự nhận diện ngôn ngữ (thuyết minh đa ngôn ngữ). */
export async function transcribeAudio(
  audio: Blob,
  filename: string,
  offset = 0,
  { prompt, version = whisperVersion(), language = "de" }: { prompt?: string; version?: WhisperVersion; language?: string | null } = {},
): Promise<{ segments: Segment[]; version: WhisperVersion }> {
  const list = nextWhisperProviders();
  if (!list.length) throw new Error("Chưa cấu hình Whisper trong .env.local (xem README).");

  const head = new Uint8Array(await audio.slice(0, 16).arrayBuffer());
  const name = whisperFilename(head, filename, audio.type);
  if (!name) {
    const hex = Buffer.from(head).toString("hex");
    console.error("[whisper] định dạng audio không nhận ra:", { filename, type: audio.type, size: audio.size, head: hex });
    throw new Error(`File ghi âm không đúng định dạng audio hỗ trợ (${filename || "không tên"}, ${audio.type || "không rõ kiểu"}).`);
  }

  const cleanPrompt = prompt?.replace(/\s+/g, " ").trim().slice(0, 200) || undefined;
  let base64Cache: string | null = null;
  let lastErr: Error = new Error("Không nhận dạng được giọng nói lúc này.");

  // Mọi nhà cung cấp đều báo hết hạn mức tạm thời (vd. Groq: 2 giờ audio / giờ / model, "try again in 1m51s")
  // → chờ đúng khoảng đó rồi thử lại thay vì báo lỗi; chờ quá lâu (hết hạn mức ngày) thì báo lỗi như cũ
  for (let round = 0; ; round++) {
    const providers = round ? nextWhisperProviders() : list;
    let shortestWait = Infinity;
    let onlyRateLimits = true;
    for (let idx = 0; idx < providers.length; idx++) {
      const p = providers[idx];
      if (p.maxBytes && audio.size > p.maxBytes) {
        lastErr = new Error(
          `File audio (${(audio.size / (1024 * 1024)).toFixed(1)}MB) vượt giới hạn an toàn của ${p.name}.`,
        );
        if (idx < providers.length - 1) console.error(`[whisper] bỏ qua ${p.name}:`, lastErr.message);
        continue;
      }

      try {
        const raw =
          p.protocol === "cloudflare-json"
            ? await callCloudflareWhisper(
                p,
                (base64Cache ??= Buffer.from(await audio.arrayBuffer()).toString("base64")),
                cleanPrompt,
                language,
                { sent: name, type: audio.type, size: audio.size },
              )
            : await callOpenAiMultipart(p, audio, name, version === "v2", cleanPrompt, language);

        return buildWhisperResult(raw, offset, version, cleanPrompt);
      } catch (e) {
        lastErr = e instanceof Error ? e : new Error(String(e));
        if (e instanceof WhisperRateLimitError) {
          if (e.waitMs !== null) shortestWait = Math.min(shortestWait, e.waitMs);
        } else if (!(e instanceof WhisperKeyError)) onlyRateLimits = false; // key bị khoá / sai: bỏ qua, không cản việc chờ hạn mức
        if (idx < providers.length - 1) {
          console.error(`[whisper] ${p.name} lỗi, chuyển sang dự phòng:`, lastErr.message);
        }
      }
    }
    if (!onlyRateLimits || round >= RATE_LIMIT_ROUNDS || shortestWait > RATE_LIMIT_MAX_WAIT_MS) {
      if (onlyRateLimits && shortestWait !== Infinity) {
        const min = Math.ceil(shortestWait / 60_000);
        throw new Error(`Whisper đang hết hạn mức miễn phí (Groq: 2 giờ audio mỗi giờ) — thử lại sau khoảng ${min} phút. Chi tiết: ${lastErr.message}`);
      }
      throw lastErr;
    }
    console.error(`[whisper] mọi nhà cung cấp đang hết hạn mức — chờ ${Math.round(shortestWait / 1000)}s rồi thử lại (lượt ${round + 1}/${RATE_LIMIT_ROUNDS})`);
    await new Promise((r) => setTimeout(r, shortestWait + 2_000));
  }
}

/** Thử lại tối đa 3 lượt, mỗi lượt chờ ≤ 4 phút (giới hạn theo giờ của Groq thường chỉ cần chờ 1–3 phút) */
const RATE_LIMIT_ROUNDS = 3;
const RATE_LIMIT_MAX_WAIT_MS = 4 * 60_000;

/** 429 hết hạn mức; waitMs = thời gian chờ nhà cung cấp gợi ý (null = không rõ / hết hạn mức ngày) */
class WhisperRateLimitError extends Error {
  constructor(
    message: string,
    readonly waitMs: number | null,
  ) {
    super(message);
  }
}

/** Key không dùng được (tổ chức bị khoá, key sai) — các key khác vẫn có thể chỉ đang hết hạn mức tạm thời */
class WhisperKeyError extends Error {}

/** Lỗi HTTP của Whisper: 429 → WhisperRateLimitError (để vòng ngoài biết chờ rồi thử lại), khác → Error */
function whisperHttpError(p: WhisperProvider, status: number, retryAfter: string | null, detail: string): Error {
  const message = `Lỗi API nhận dạng giọng nói (${p.name} ${status}): ${detail}`;
  if (isKeyDisabled(status, detail)) return new WhisperKeyError(message);
  if (status !== 429) return new Error(message);
  return new WhisperRateLimitError(message, isCloudflareDailyExhausted(detail) ? null : rateLimitWaitMs(retryAfter, detail));
}

type RawWord = { word: string; start: number; end: number };
type NormalizedWhisper = { segments: RawSegment[]; words: RawWord[] };

async function callOpenAiMultipart(
  p: WhisperProvider,
  audio: Blob,
  name: string,
  wantWords: boolean,
  prompt: string | undefined,
  language: string | null,
): Promise<NormalizedWhisper> {
  const send = async (withWords: boolean): Promise<Response> => {
    const body = new FormData();
    body.append("file", audio, name);
    body.append("model", p.model);
    if (language) body.append("language", language);
    body.append("response_format", "verbose_json");
    body.append("timestamp_granularities[]", "segment");
    if (withWords) {
      body.append("timestamp_granularities[]", "word");
      if (prompt) body.append("prompt", prompt);
    }
    return fetch(p.url, {
      method: "POST",
      headers: p.key ? { Authorization: `Bearer ${p.key}` } : {},
      body,
      // Tránh treo kết nối Whisper vô hạn làm kẹt inflight cho videoId trên server
      signal: AbortSignal.timeout(180_000),
    });
  };

  let res = await send(wantWords);
  // Server Whisper tự host có thể chưa hỗ trợ timestamp_granularities[]=word → thử lại v1 trên cùng server
  if (!res.ok && wantWords && p.vendor === "custom" && res.status === 400) {
    res = await send(false);
  }
  if (!res.ok) {
    const detail = await res.text();
    markProviderFailure(p, res.status, res.headers.get("retry-after"), Date.now(), detail);
    console.error("[whisper]", p.name, res.status, { sent: name, type: audio.type, size: audio.size }, detail.slice(0, 300));
    throw whisperHttpError(p, res.status, res.headers.get("retry-after"), detail);
  }
  const data: { segments?: RawSegment[]; words?: RawWord[] } = await res.json();
  return { segments: data.segments ?? [], words: data.words ?? [] };
}

async function callCloudflareWhisper(
  p: WhisperProvider,
  base64Audio: string,
  prompt: string | undefined,
  language: string | null,
  info: object,
): Promise<NormalizedWhisper> {
  const res = await fetch(p.url, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}` },
    body: JSON.stringify({
      audio: base64Audio,
      ...(language ? { language } : {}),
      ...(prompt ? { initial_prompt: prompt } : {}),
    }),
    signal: AbortSignal.timeout(180_000),
  });
  if (!res.ok) {
    const detail = await res.text();
    markProviderFailure(p, res.status, res.headers.get("retry-after"), Date.now(), detail);
    console.error("[whisper]", p.name, res.status, info, detail.slice(0, 300));
    throw whisperHttpError(p, res.status, res.headers.get("retry-after"), detail);
  }
  const data: { result?: { segments?: (RawSegment & { words?: RawWord[] })[] } } = await res.json();
  const rawSegs = data.result?.segments ?? [];
  const words = rawSegs.flatMap((s) => s.words ?? []);
  return { segments: rawSegs, words };
}

function buildWhisperResult(
  raw: NormalizedWhisper,
  offset: number,
  version: WhisperVersion,
  prompt: string | undefined,
): { segments: Segment[]; version: WhisperVersion } {
  // Whisper đôi khi chép lại nguyên prompt vào chỗ im lặng / có nhạc → bỏ
  const pn = prompt ? norm(prompt) : "";
  const segs = filterHallucinations(raw.segments).filter((s) => !pn || norm(s.text) !== pn);

  if (version === "v2") {
    const words = raw.words.filter((w) => w.word?.trim() && Number.isFinite(w.start));
    if (words.length > 0) {
      return {
        version: "v2",
        segments: segs.map((s) => {
          const inSeg = words.filter((w) => w.start >= s.start - 0.05 && w.start < s.end);
          const text = s.text.trim();
          return {
            start: s.start + offset,
            end: s.end + offset,
            text,
            ...(inSeg.length
              ? {
                  words: attachWordTimes(text, inSeg, s.start, s.end).map(
                    ([t, w, e]): Word => (e === undefined ? [t + offset, w] : [t + offset, w, e + offset]),
                  ),
                }
              : {}),
          };
        }),
      };
    }
    if (segs.length > 0) {
      // Đã nhận được segments nhưng API không trả thời gian từng từ → trả v1 ngay, không cần upload lại audio
      return {
        version: "v1",
        segments: segs.map((s) => ({ start: s.start + offset, end: s.end + offset, text: s.text.trim() })),
      };
    }
    return { segments: [], version: "v2" };
  }

  return {
    version: "v1",
    segments: segs.map((s) => ({ start: s.start + offset, end: s.end + offset, text: s.text.trim() })),
  };
}

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Chữ của segment (có dấu câu, chữ hoa) + thời gian từ API (từ thường không có dấu câu):
 * mỗi từ trong câu tìm từ khớp gần nhất phía trước (nhìn tới 3 từ); không khớp → nội suy giữa 2 từ khớp bên cạnh.
 * Từ khớp được giữ cả thời điểm hết từ (để câu dừng đúng lúc dứt lời).
 */
export function attachWordTimes(text: string, words: RawWord[], segStart: number, segEnd: number): Word[] {
  const toks = text.split(/\s+/).filter(Boolean);
  const times: (number | null)[] = toks.map(() => null);
  const ends: (number | undefined)[] = toks.map(() => undefined); // thời điểm hết từ (chỉ từ khớp được)
  let j = 0;
  toks.forEach((tok, i) => {
    const n = norm(tok);
    if (!n) return;
    for (let k = j; k < Math.min(j + 4, words.length); k++) {
      if (norm(words[k].word) === n) {
        times[i] = words[k].start;
        if (Number.isFinite(words[k].end)) ends[i] = words[k].end;
        j = k + 1;
        return;
      }
    }
  });
  // Nội suy chỗ trống; thời gian phải tăng dần và nằm trong segment
  let prev = segStart;
  return toks.map((tok, i): Word => {
    let t = times[i];
    if (t == null) {
      let k = i + 1;
      while (k < toks.length && times[k] == null) k++;
      const nextT = k < toks.length ? (times[k] as number) : segEnd;
      t = prev + (nextT - prev) / (k - i + 1);
    }
    t = Math.min(Math.max(t, prev), segEnd);
    prev = t;
    const e = ends[i];
    return e !== undefined && e > t ? [t, tok, Math.min(e, segEnd)] : [t, tok];
  });
}

type RawSegment = {
  start: number;
  end: number;
  text: string;
  no_speech_prob?: number;
  avg_logprob?: number;
  compression_ratio?: number;
};

// Câu Whisper hay "bịa" khi gặp nhạc / im lặng (học từ phụ đề TV Đức trong dữ liệu huấn luyện)
const CREDITS =
  /untertitel(ung)?\s*(:|von|des|der|im\s+auftrag|by|erstellt|wurden)|amara\.org|copyright\s+(wdr|swr|ndr|br|zdf|ard)|(wdr|swr|ndr|zdf|ard|funk)\s*(mediathek|,)?\s*20\d\d|www\.|\.(de|com|org)\b/i;
const NOISE_ONLY = /^[\s\p{P}\p{S}]*(musik|applaus|gelächter|lachen|stille|\.{3}|…)?[\s\p{P}\p{S}]*$/iu;
const OUTRO = /^(vielen\s+)?dank(e)?\s+(fürs|für's|für das|für ihre|für eure)\s+(zuschauen|zuhören|aufmerksamkeit)[.!]*$/i;

/** Bỏ câu bịa / lặp / không có tiếng nói khỏi kết quả Whisper. */
export function filterHallucinations(segs: RawSegment[]): RawSegment[] {
  const out: RawSegment[] = [];
  for (const s of segs) {
    const text = s.text.trim();
    const noSpeech = s.no_speech_prob ?? 0;
    const logprob = s.avg_logprob ?? 0;
    if (NOISE_ONLY.test(text)) continue;
    if (CREDITS.test(text)) continue;
    // Heuristic của OpenAI: khả năng "không có tiếng" cao + model không tự tin
    if (noSpeech > 0.6 && logprob < -1) continue;
    if (noSpeech > 0.9) continue;
    // Lặp vòng ("ja ja ja ja ...")
    if ((s.compression_ratio ?? 0) > 2.4) continue;
    // "Danke fürs Zuschauen" thật thì thường có tiếng rõ; bịa thì no_speech cao
    if (OUTRO.test(text) && noSpeech > 0.3) continue;
    // Câu y hệt câu trước (Whisper bị kẹt)
    if (out.length && out[out.length - 1].text.trim() === text) {
      out[out.length - 1] = { ...out[out.length - 1], end: s.end };
      continue;
    }
    out.push(s);
  }
  return out;
}
