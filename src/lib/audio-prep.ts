import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { whisperSafeMaxBytes } from "./ai-providers";
import { transcribeAudio, WHISPER_MAX_BYTES, type WhisperVersion } from "./whisper";
import type { Segment } from "./subtitles";
import { parseSilences, snapToSilences, type Silence } from "./word-align";

/**
 * Chuẩn bị audio dài cho Whisper (dùng chung cho podcast và video YouTube):
 * - File nhỏ hơn giới hạn của mọi nhà cung cấp Whisper đang cấu hình → gửi nguyên file, không chạy ffmpeg.
 * - Lớn hơn → ffmpeg nén về mp3 mono 16kHz 32kbps (~14MB / giờ, tiếng nói vẫn rõ).
 * - Nén xong vẫn lớn hơn → cắt thành nhiều đoạn, mỗi đoạn nhận dạng riêng rồi ghép (thời gian cộng offset).
 * Máy không có ffmpeg → chỉ nhận file nằm trong giới hạn như trước.
 */

const run = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";

/** Trần file gốc tải về (tránh tốn đĩa / tiền Whisper vì livestream nhiều giờ) */
export const MAX_SOURCE_BYTES = 200 * 1024 * 1024;
/** Trần thời lượng gửi Whisper */
export const MAX_AUDIO_SECONDS = 3 * 3600;

const BITRATE = 32_000; // bit/giây sau khi nén
const BYTES_PER_SEC = BITRATE / 8;

let ffmpegCheck: Promise<boolean> | null = null;
/** Máy có ffmpeg không (kiểm tra 1 lần) */
export function hasFfmpeg(): Promise<boolean> {
  ffmpegCheck ??= run(FFMPEG, ["-version"], { timeout: 10_000 }).then(
    () => true,
    () => false,
  );
  return ffmpegCheck;
}

/** Kích thước tối đa mỗi file gửi Whisper (chừa 5% cho chắc) */
export const whisperChunkBytes = () => Math.floor(whisperSafeMaxBytes(WHISPER_MAX_BYTES) * 0.95);

/** Giới hạn file gốc được nhận: có ffmpeg → nén / cắt được nên nhận file lớn; không có → như cũ */
export async function maxSourceBytes(): Promise<number> {
  return (await hasFfmpeg()) ? MAX_SOURCE_BYTES : whisperChunkBytes();
}

export type AudioChunk = { blob: Blob; filename: string; offset: number };

/** Thời lượng (giây) đọc từ dòng "Duration: 01:02:03.45" ffmpeg in ra */
export function parseFfmpegDuration(stderr: string): number | null {
  const m = stderr.match(/Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}

/** Chia [0, duration) thành các đoạn dài ≤ maxSec, đều nhau */
export function planChunks(duration: number, maxSec: number): { start: number; length: number }[] {
  const n = Math.max(1, Math.ceil(duration / maxSec));
  const len = duration / n;
  return Array.from({ length: n }, (_, i) => ({ start: i * len, length: i === n - 1 ? duration - i * len : len }));
}

async function probeDuration(file: string): Promise<number | null> {
  // ffmpeg không có output → luôn "lỗi" (exit 1) nhưng stderr vẫn có dòng Duration
  try {
    await run(FFMPEG, ["-hide_banner", "-i", file], { timeout: 60_000 });
  } catch (e) {
    return parseFfmpegDuration(String((e as { stderr?: string }).stderr ?? ""));
  }
  return null;
}

async function encode(input: string, output: string, start?: number, length?: number) {
  const range = start === undefined ? [] : ["-ss", start.toFixed(2), "-t", (length ?? 0).toFixed(2)];
  await run(
    FFMPEG,
    ["-hide_banner", "-loglevel", "error", "-y", ...range, "-i", input, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "libmp3lame", "-b:a", "32k", output],
    { timeout: 15 * 60_000 },
  );
}

/** Các khoảng lặng ≥ 0,25 giây trong audio; không có ffmpeg / lỗi → rỗng (giữ nguyên mốc của Whisper) */
async function detectSilences(audio: Blob): Promise<Silence[]> {
  if (!(await hasFfmpeg())) return [];
  const dir = await mkdtemp(path.join(tmpdir(), "hallovn-silence-"));
  try {
    const input = path.join(dir, "in.bin");
    await writeFile(input, new Uint8Array(await audio.arrayBuffer()));
    const { stderr } = await run(
      FFMPEG,
      ["-hide_banner", "-nostats", "-i", input, "-vn", "-af", "silencedetect=noise=-35dB:d=0.25", "-f", "null", "-"],
      { timeout: 5 * 60_000, maxBuffer: 16 * 1024 * 1024 },
    );
    return parseSilences(stderr);
  } catch (e) {
    console.error("[whisper] không dò được khoảng lặng:", e instanceof Error ? e.message.slice(0, 200) : e);
    return [];
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Audio → các file gửi được cho Whisper (1 file nếu đủ nhỏ) */
export async function prepareAudio(audio: Blob, filename: string): Promise<AudioChunk[]> {
  const limit = whisperChunkBytes();
  if (audio.size <= limit) return [{ blob: audio, filename, offset: 0 }];
  if (!(await hasFfmpeg())) {
    throw new Error(`File audio quá lớn để tạo phụ đề bằng Whisper (${(audio.size / 1048576).toFixed(0)}MB, máy chủ chưa có ffmpeg để nén).`);
  }
  if (audio.size > MAX_SOURCE_BYTES) throw new Error("File audio quá lớn (tối đa 200MB).");

  const dir = await mkdtemp(path.join(tmpdir(), "hallovn-audio-"));
  try {
    const ext = path.extname(filename).replace(/[^.\w]/g, "") || ".bin";
    const input = path.join(dir, `in${ext}`);
    await writeFile(input, new Uint8Array(await audio.arrayBuffer()));
    const duration = await probeDuration(input);
    if (!duration) throw new Error("Không đọc được thời lượng file audio.");
    if (duration > MAX_AUDIO_SECONDS) throw new Error(`Audio dài quá ${MAX_AUDIO_SECONDS / 3600} giờ — không tạo phụ đề được.`);

    // Ước lượng trước: nén cả bài vừa giới hạn → 1 file; không thì cắt sẵn theo thời lượng (khỏi nén 2 lần)
    const maxSec = Math.floor((limit * 0.9) / BYTES_PER_SEC);
    const plan = duration <= maxSec ? [{ start: 0, length: duration }] : planChunks(duration, maxSec);
    const chunks: AudioChunk[] = [];
    for (const [i, c] of plan.entries()) {
      const out = path.join(dir, `part${i}.mp3`);
      await encode(input, out, plan.length === 1 ? undefined : c.start, c.length);
      if ((await stat(out)).size > limit) throw new Error("Nén audio xong vẫn quá lớn để gửi Whisper.");
      chunks.push({ blob: new Blob([new Uint8Array(await readFile(out))], { type: "audio/mpeg" }), filename: "audio.mp3", offset: plan.length === 1 ? 0 : c.start });
    }
    return chunks;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/**
 * Nhận dạng audio dài: nén / cắt khi cần rồi gửi lần lượt từng đoạn cho Whisper, ghép kết quả.
 * Phiên bản trả về = phiên bản thấp nhất đã dùng (1 đoạn rơi về v1 → cả bài coi là v1).
 */
export async function transcribeLongAudio(
  audio: Blob,
  filename: string,
  opts: { version?: WhisperVersion; language?: string | null } = {},
): Promise<{ segments: Segment[]; version: WhisperVersion }> {
  const chunks = await prepareAudio(audio, filename);
  const segments: Segment[] = [];
  let version: WhisperVersion = "v2";
  for (const c of chunks) {
    const r = await transcribeAudio(c.blob, c.filename, c.offset, opts);
    if (r.version === "v1") version = "v1";
    segments.push(...r.segments);
  }
  if (chunks.length > 1) segments.sort((a, b) => a.start - b.start);
  return { segments: version === "v2" ? snapToSilences(segments, await detectSilences(audio)) : segments, version };
}
