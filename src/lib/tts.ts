import "server-only";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { TTS_DIR } from "./db";
import {
  getElevenLabsTtsConfig,
  getOpenAiTtsConfig,
  hasAnyTtsProvider,
  isShortText,
  markTtsFailure,
  nextTtsProviders,
  providersForText,
  type TtsProvider,
} from "./tts-providers";

/**
 * Giọng đọc tiếng Đức tự nhiên (neural, như người Đức thật) cho app — thay giọng máy của expo-speech.
 * Kết hợp song song ElevenLabs (xoay vòng nhiều API key) và OpenAI gpt-4o-mini-tts, tự dự phòng khi 1 bên lỗi / hết hạn mức.
 * File mp3 lưu trong TTS_DIR (cạnh DB, trên volume VPS) → mỗi câu chỉ tạo 1 lần.
 */

const INSTRUCTIONS =
  "Sprich wie eine Muttersprachlerin aus Deutschland: reines Hochdeutsch ohne fremden Akzent, " +
  "natürlich und freundlich wie im Alltag, deutlich artikuliert, ruhiges Tempo. Lies nur den Text, ohne etwas hinzuzufügen.";

/** Từ ngắn phải nói rõ là tiếng Đức, kẻo "Start", "System", "Winter" bị đọc kiểu Anh */
const instructionsFor = (text: string) =>
  isShortText(text)
    ? `${INSTRUCTIONS} Der Text ist ein deutsches Wort oder ein kurzer Ausdruck aus dem Wörterbuch: „${text}“. ` +
      "Sprich ihn nach deutschen Ausspracheregeln, auch wenn er im Englischen gleich geschrieben wird; " +
      "Fremdwörter so, wie sie in Deutschland üblich ausgesprochen werden."
    : INSTRUCTIONS;

/** Câu dài nhất được đọc (ký tự) — câu học chỉ 1–2 dòng */
export const TTS_MAX_CHARS = 400;

const PROVIDER_TIMEOUT_MS = 12_000;
const MAX_PROVIDER_ATTEMPTS = 6;

export const ttsEnabled = () => hasAnyTtsProvider();

async function synthesizeWithProvider(provider: TtsProvider, text: string): Promise<Buffer> {
  let res: Response;
  if (provider.vendor === "elevenlabs") {
    const body: Record<string, unknown> = {
      text,
      model_id: provider.model,
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    };
    // Flash / Turbo v2.5 hỗ trợ language_code giúp từ đơn tiếng Đức không bị nhầm sang tiếng Anh
    if (/flash|turbo/i.test(provider.model)) body.language_code = "de";

    res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(provider.voice)}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": provider.key,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      },
    );
  } else {
    res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${provider.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: provider.model,
        voice: provider.voice,
        input: text,
        instructions: instructionsFor(text),
        response_format: "mp3",
      }),
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    });
  }

  if (!res.ok) {
    const errBody = (await res.text().catch(() => "")).slice(0, 300);
    markTtsFailure(provider, res.status, res.headers.get("retry-after"), Date.now(), errBody);
    throw new Error(`Lỗi tạo giọng đọc ${provider.vendor} (${res.status}): ${errBody.slice(0, 200)}`);
  }
  return Buffer.from(await res.arrayBuffer());
}

/**
 * AI thỉnh thoảng trả mp3 câm với từ đơn ("wir", "Frau", "Stadt"…) — lưu lại là từ đó không bao giờ có tiếng.
 * File câm đo được đỉnh ≤ -49 dB, file có tiếng ≥ -16 dB → ngưỡng -40 dB. Không có ffmpeg / đo lỗi → coi như có tiếng.
 */
const SILENT_DB = -40;
const CHECK_TIMEOUT_MS = 5000;
function isSilent(audio: Buffer): Promise<boolean> {
  if (!audio.length) return Promise.resolve(true);
  return new Promise((resolve) => {
    const ff = spawn(process.env.FFMPEG_PATH || "ffmpeg", ["-hide_banner", "-nostats", "-i", "pipe:0", "-af", "volumedetect", "-f", "null", "-"], {
      stdio: ["pipe", "ignore", "pipe"],
      timeout: CHECK_TIMEOUT_MS,
    });
    let log = "";
    ff.stderr.on("data", (d) => (log += d));
    ff.stdin.on("error", () => {});
    ff.on("error", () => resolve(false));
    ff.on("close", () => {
      const peak = log.match(/max_volume: (-?[\d.]+|-inf) dB/)?.[1];
      resolve(peak === "-inf" || (peak !== undefined && Number(peak) < SILENT_DB));
    });
    ff.stdin.end(audio);
  });
}

const MAX_SILENCE_RETRIES = 2;
/** Tạo giọng xoay vòng & dự phòng; gặp file câm thì thử thêm dấu chấm hoặc chuyển sang nguồn kế tiếp */
async function audibleSpeech(text: string): Promise<{ audio: Buffer; provider: TtsProvider }> {
  const candidates = providersForText(nextTtsProviders(), text).slice(0, MAX_PROVIDER_ATTEMPTS);
  if (!candidates.length) throw new Error("Server chưa cấu hình giọng đọc.");

  let lastError: Error | null = null;
  for (const provider of candidates) {
    try {
      for (let i = 0; i < MAX_SILENCE_RETRIES; i++) {
        const input = i > 0 && /[\p{L}\p{N}]$/u.test(text) ? `${text}.` : text;
        const audio = await synthesizeWithProvider(provider, input);
        if (!(await isSilent(audio))) return { audio, provider };
      }
      lastError = new Error(`Giọng đọc ${provider.vendor} tạo ra không có tiếng`);
    } catch (e) {
      lastError = e instanceof Error ? e : new Error(String(e));
    }
  }
  throw lastError ?? new Error("Giọng đọc tạo ra không có tiếng");
}

/** File câm đã lưu từ trước đều ngắn (≤ 31 KB) → chỉ đo lại file nhỏ, mỗi file 1 lần từ lúc server chạy */
const RECHECK_MAX_BYTES = 48 * 1024;
const audible = new Set<string>();

/** File cache của 1 câu — giữ tiền tố "openai|" để không mất toàn bộ cache OpenAI đã trả tiền trên VPS */
const cacheText = (text: string) => (isShortText(text) ? `de2|${text}` : text); // từ ngắn lưu trước 2027-01-01 có bản đọc kiểu Anh → tạo lại

const openAiFileFor = (text: string) => {
  const { model, voice } = getOpenAiTtsConfig();
  return path.join(TTS_DIR, createHash("sha1").update(`openai|${model}|${voice}|${cacheText(text)}`).digest("hex") + ".mp3");
};

const elevenLabsFileFor = (text: string) => {
  const { model, voice } = getElevenLabsTtsConfig();
  return path.join(TTS_DIR, createHash("sha1").update(`elevenlabs|${model}|${voice}|${cacheText(text)}`).digest("hex") + ".mp3");
};

const fileForProvider = (provider: TtsProvider, text: string) =>
  path.join(TTS_DIR, createHash("sha1").update(`${provider.vendor}|${provider.model}|${provider.voice}|${cacheText(text)}`).digest("hex") + ".mp3");

const cacheCandidatesFor = (text: string) => [openAiFileFor(text), elevenLabsFileFor(text)];

/** Đã có file sẵn từ bất kỳ nguồn nào (đọc lại không tốn tiền API → không tính vào giới hạn lượt) */
export async function hasSpeech(text: string): Promise<boolean> {
  if (pending.has(text)) return true;
  for (const file of cacheCandidatesFor(text)) {
    try {
      await fs.promises.access(file);
      return true;
    } catch {}
  }
  return false;
}

/**
 * Thư mục mp3 nằm chung volume với DB — đầy đĩa thì SQLite không ghi được → giới hạn dung lượng
 * (TTS_CACHE_MB, mặc định 2000 MB). Vượt thì xoá file lâu không dùng nhất (theo thời gian truy cập/sửa) tới còn 80%.
 */
const CACHE_MAX_BYTES = (Number(process.env.TTS_CACHE_MB) || 2000) * 1024 * 1024;
let writes = 0;
let pruning = false;
async function pruneCache() {
  if (pruning) return;
  pruning = true;
  try {
    const names = await fs.promises.readdir(TTS_DIR);
    const files: { name: string; size: number; used: number }[] = [];
    let total = 0;
    for (const name of names) {
      if (!name.endsWith(".mp3")) continue;
      try {
        const st = await fs.promises.stat(path.join(TTS_DIR, name));
        const used = Math.max(st.atimeMs, st.mtimeMs);
        files.push({ name, size: st.size, used });
        total += st.size;
      } catch {}
    }
    if (total <= CACHE_MAX_BYTES) return;
    for (const f of files.sort((a, b) => a.used - b.used)) {
      if (total <= CACHE_MAX_BYTES * 0.8) break;
      await fs.promises.rm(path.join(TTS_DIR, f.name), { force: true }).catch(() => {});
      total -= f.size;
    }
  } catch (e) {
    console.error("Dọn cache TTS lỗi:", e);
  } finally {
    pruning = false;
  }
}

// Nhiều người bấm cùng 1 câu lúc chưa có file → chỉ gọi API 1 lần
const pending = new Map<string, Promise<Buffer>>();

/** mp3 của `text` (tạo mới nếu chưa có file) */
export async function germanSpeech(text: string): Promise<Buffer> {
  for (const file of cacheCandidatesFor(text)) {
    try {
      const saved = await fs.promises.readFile(file);
      if (audible.has(file) || saved.length > RECHECK_MAX_BYTES) return saved;
      if (!(await isSilent(saved))) {
        audible.add(file);
        return saved;
      }
    } catch {}
  }

  let job = pending.get(text);
  if (!job) {
    job = audibleSpeech(text)
      .then(async ({ audio, provider }) => {
        const file = fileForProvider(provider, text);
        await fs.promises.mkdir(TTS_DIR, { recursive: true });
        const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
        try {
          await fs.promises.writeFile(tmp, audio);
          await fs.promises.rename(tmp, file);
          audible.add(file);
        } catch {
          await fs.promises.rm(tmp, { force: true }).catch(() => {});
        }
        if (++writes % 100 === 0) void pruneCache(); // thỉnh thoảng kiểm tra dung lượng (chạy nền, không chặn request)
        return audio;
      })
      .finally(() => pending.delete(text));
    pending.set(text, job);
  }
  return job;
}
