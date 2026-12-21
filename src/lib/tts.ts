import "server-only";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { TTS_DIR } from "./db";

/**
 * Giọng đọc tiếng Đức tự nhiên (neural, như người Đức thật) cho app — thay giọng máy của expo-speech.
 * - Mặc định OpenAI gpt-4o-mini-tts (chung OPENAI_API_KEY), dặn đọc chuẩn hochdeutsch, không lơ lớ.
 * - Có AZURE_SPEECH_KEY + AZURE_SPEECH_REGION → dùng Azure (giọng de-DE bản xứ, rẻ, rất tự nhiên).
 * - Có ELEVENLABS_API_KEYS (nhiều key cách nhau dấu phẩy) → ưu tiên ElevenLabs, key hết quota thì chuyển key sau.
 * - TTS_VOICE đổi giọng (OpenAI: marin, cedar, coral…; Azure: de-DE-SeraphinaMultilingualNeural, de-DE-ConradNeural…;
 *   ElevenLabs: voice ID).
 * File mp3 lưu trong TTS_DIR (cạnh DB, trên volume VPS) → mỗi câu chỉ trả tiền tạo 1 lần.
 */

const AZURE_KEY = process.env.AZURE_SPEECH_KEY;
const AZURE_REGION = process.env.AZURE_SPEECH_REGION;
const OPENAI_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_TTS_MODEL ?? "gpt-4o-mini-tts";
const ELEVEN_KEYS = (process.env.ELEVENLABS_API_KEYS ?? process.env.ELEVENLABS_API_KEY ?? "")
  .split(",")
  .map((k) => k.trim())
  .filter(Boolean);
const ELEVEN_MODEL = process.env.ELEVENLABS_MODEL ?? "eleven_multilingual_v2";

const provider = ELEVEN_KEYS.length ? "elevenlabs" : AZURE_KEY && AZURE_REGION ? "azure" : OPENAI_KEY ? "openai" : null;
const VOICE =
  process.env.TTS_VOICE ??
  // ElevenLabs: Matilda (nữ, ấm, đọc tiếng Đức tự nhiên với multilingual v2)
  (provider === "elevenlabs" ? "XrExE9yKIg1WjnnlVkGX" : provider === "azure" ? "de-DE-SeraphinaMultilingualNeural" : "marin");
const MODEL = provider === "elevenlabs" ? ELEVEN_MODEL : OPENAI_MODEL;

const INSTRUCTIONS =
  "Sprich wie eine Muttersprachlerin aus Deutschland: reines Hochdeutsch ohne fremden Akzent, " +
  "natürlich und freundlich wie im Alltag, deutlich artikuliert, ruhiges Tempo. Lies nur den Text, ohne etwas hinzuzufügen.";

/** Câu dài nhất được đọc (ký tự) — câu học chỉ 1–2 dòng */
export const TTS_MAX_CHARS = 400;

export const ttsEnabled = () => provider !== null;

const escapeXml = (s: string) => s.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

// Key ElevenLabs hết quota / bị khoá / quá tải → bỏ qua 1 giờ rồi thử lại
const KEY_COOLDOWN_MS = 60 * 60 * 1000;
const keyBlockedUntil = new Map<string, number>();
let nextKey = 0;

async function elevenSpeech(text: string): Promise<Buffer> {
  let lastError = "Mọi key ElevenLabs đều hết quota";
  for (let i = 0; i < ELEVEN_KEYS.length; i++) {
    const key = ELEVEN_KEYS[(nextKey + i) % ELEVEN_KEYS.length];
    if ((keyBlockedUntil.get(key) ?? 0) > Date.now()) continue;
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: ELEVEN_MODEL }),
    });
    if (res.ok) {
      nextKey = (nextKey + i) % ELEVEN_KEYS.length;
      return Buffer.from(await res.arrayBuffer());
    }
    lastError = `Lỗi tạo giọng đọc (${res.status}): ${(await res.text()).slice(0, 200)}`;
    // 401 sai key / hết quota, 402 hết tiền, 429 quá tải → đổi key; lỗi khác (vd. câu không hợp lệ) thì dừng
    if (![401, 402, 429].includes(res.status)) throw new Error(lastError);
    keyBlockedUntil.set(key, Date.now() + KEY_COOLDOWN_MS);
  }
  throw new Error(lastError);
}

async function synthesize(text: string): Promise<Buffer> {
  if (provider === "elevenlabs") return elevenSpeech(text);
  const res =
    provider === "azure"
      ? await fetch(`https://${AZURE_REGION}.tts.speech.microsoft.com/cognitiveservices/v1`, {
          method: "POST",
          headers: {
            "Ocp-Apim-Subscription-Key": AZURE_KEY!,
            "Content-Type": "application/ssml+xml",
            "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
          },
          body: `<speak version="1.0" xml:lang="de-DE"><voice name="${VOICE}"><lang xml:lang="de-DE">${escapeXml(text)}</lang></voice></speak>`,
        })
      : await fetch("https://api.openai.com/v1/audio/speech", {
          method: "POST",
          headers: { Authorization: `Bearer ${OPENAI_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({ model: OPENAI_MODEL, voice: VOICE, input: text, instructions: INSTRUCTIONS, response_format: "mp3" }),
        });
  if (!res.ok) throw new Error(`Lỗi tạo giọng đọc (${res.status}): ${(await res.text()).slice(0, 200)}`);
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

const MAX_TRIES = 3;
/** Tạo giọng, gặp file câm thì tạo lại (thêm dấu chấm cho AI hiểu là một câu trọn); vẫn câm → lỗi, app dùng giọng máy */
async function audibleSpeech(text: string): Promise<Buffer> {
  for (let i = 0; i < MAX_TRIES; i++) {
    const audio = await synthesize(i > 0 && /[\p{L}\p{N}]$/u.test(text) ? `${text}.` : text);
    if (!(await isSilent(audio))) return audio;
  }
  throw new Error("Giọng đọc tạo ra không có tiếng");
}

/** File câm đã lưu từ trước đều ngắn (≤ 31 KB) → chỉ đo lại file nhỏ, mỗi file 1 lần từ lúc server chạy */
const RECHECK_MAX_BYTES = 48 * 1024;
const audible = new Set<string>();

/** File cache của 1 câu — đổi nhà cung cấp / giọng thì tạo lại */
const fileFor = (text: string) =>
  path.join(TTS_DIR, createHash("sha1").update(`${provider}|${MODEL}|${VOICE}|${text}`).digest("hex") + ".mp3");

/** Đã có file sẵn (đọc lại không tốn tiền API → không tính vào giới hạn lượt) */
export async function hasSpeech(text: string): Promise<boolean> {
  const file = fileFor(text);
  if (pending.has(file)) return true;
  try {
    await fs.promises.access(file);
    return true;
  } catch {
    return false;
  }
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
  const file = fileFor(text);
  try {
    const saved = await fs.promises.readFile(file);
    if (audible.has(file) || saved.length > RECHECK_MAX_BYTES) return saved;
    if (!(await isSilent(saved))) {
      audible.add(file);
      return saved;
    }
  } catch {}
  let job = pending.get(file);
  if (!job) {
    job = audibleSpeech(text)
      .then(async (audio) => {
        await fs.promises.mkdir(TTS_DIR, { recursive: true });
        const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
        try {
          await fs.promises.writeFile(tmp, audio);
          await fs.promises.rename(tmp, file);
        } catch {
          await fs.promises.rm(tmp, { force: true }).catch(() => {});
        }
        if (++writes % 100 === 0) void pruneCache(); // thỉnh thoảng kiểm tra dung lượng (chạy nền, không chặn request)
        return audio;
      })
      .finally(() => pending.delete(file));
    pending.set(file, job);
  }
  return job;
}
