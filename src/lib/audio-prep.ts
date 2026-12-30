import "server-only";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { whisperSafeMaxBytes } from "./ai-providers";
import { transcribeAudio, WHISPER_MAX_BYTES } from "./whisper";
import type { Segment } from "./subtitles";
import { findCutRuns, heardSame, replaceCutRun } from "./cut-text";
import { clampLongWords, dropPastEnd, findGaps, findSuspects, insertGap, parseSilences, planChunksAtSilences, snapToSilences, type Silence } from "./word-align";

/**
 * Chuẩn bị audio dài cho Whisper (dùng chung cho podcast và video YouTube):
 * - File nhỏ hơn giới hạn của mọi nhà cung cấp Whisper đang cấu hình → gửi nguyên file, không chạy ffmpeg.
 * - Lớn hơn → ffmpeg nén về mp3 mono 16kHz 32kbps (~14MB / giờ, tiếng nói vẫn rõ).
 * - Nén xong vẫn lớn hơn, hoặc dài hơn MAX_CHUNK_SECONDS → cắt thành nhiều đoạn, mỗi đoạn nhận dạng riêng rồi ghép (thời gian cộng offset).
 * Máy không có ffmpeg → chỉ nhận file nằm trong giới hạn như trước.
 */

const run = promisify(execFile);
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";

/** Trần file gốc tải về (tránh tốn đĩa / tiền Whisper vì livestream nhiều giờ) */
export const MAX_SOURCE_BYTES = 200 * 1024 * 1024;
/** Trần thời lượng gửi Whisper */
export const MAX_AUDIO_SECONDS = 3 * 3600;

/**
 * Thời lượng tối đa mỗi lần gửi Whisper. Groq bản miễn phí chỉ nhận ≤ 1800 giây audio / giờ / model / tổ chức:
 * gửi 1 khúc dài hơn → 413 "Request too large … seconds of audio per hour (ASPH)" với MỌI key, không chờ được.
 * Để 1500 giây (25 phút) cho chắc; đổi bằng WHISPER_MAX_CHUNK_SECONDS.
 */
export const maxChunkSeconds = () => {
  const v = Number(process.env.WHISPER_MAX_CHUNK_SECONDS);
  return Number.isFinite(v) && v >= 60 ? v : 1500;
};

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

/**
 * Mở audio của bài ra thư mục tạm để cắt nhiều đoạn nhỏ (lib/lesson-polish.ts). `work` xong thì thư mục bị xoá.
 */
export async function withAudioFile<T>(
  audio: Blob,
  work: (a: { dir: string; duration: number; silences: Silence[]; cut: (from: number, to: number, out: string) => Promise<void> }) => Promise<T>,
): Promise<T> {
  const dir = await mkdtemp(path.join(tmpdir(), "hallovn-polish-"));
  try {
    const input = path.join(dir, "in.bin");
    await writeFile(input, new Uint8Array(await audio.arrayBuffer()));
    const { silences, duration } = await detectSilences(input);
    return await work({ dir, duration, silences, cut: (from, to, out) => encode(input, out, from, Math.max(0.5, Math.min(to, duration || to) - from)) });
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Các khoảng lặng ≥ 0,25 giây + thời lượng audio */
async function detectSilences(input: string): Promise<{ silences: Silence[]; duration: number }> {
  const { stderr } = await run(
    FFMPEG,
    ["-hide_banner", "-nostats", "-i", input, "-vn", "-af", "silencedetect=noise=-35dB:d=0.25", "-f", "null", "-"],
    { timeout: 5 * 60_000, maxBuffer: 16 * 1024 * 1024 },
  );
  return { silences: parseSilences(stderr), duration: parseFfmpegDuration(stderr) ?? 0 };
}

/** Nghe thêm chừng này giây ở hai bên đoạn cụt để có từ mà ghép; không được thì thử khoảng khác */
const CUT_PADS = [6, 3, 10];

/** Đoạn Whisper trả về cụt chữ (xem cut-text.ts) → cắt riêng, nghe lại, thay vào. Nghe lại vẫn không ổn → giữ nguyên đoạn đó. */
export async function repairCutText(input: string, segments: Segment[], opts: { language?: string | null } = {}): Promise<Segment[]> {
  let out = segments;
  const dir = await mkdtemp(path.join(tmpdir(), "hallovn-cut-"));
  try {
    // Từ cuối lên đầu: thay một đoạn không làm lệch số dòng của các đoạn trước nó
    for (const run of findCutRuns(segments).reverse()) {
      const from = segments[run[0]].start;
      const to = segments[run[1]].end;
      let fixed: Segment[] | null = null;
      let intact = false;
      try {
        for (const pad of CUT_PADS) {
          const start = Math.max(0, from - pad);
          const clip = path.join(dir, "cut.mp3");
          await encode(input, clip, start, to + pad - start);
          const r = await transcribeAudio(new Blob([new Uint8Array(await readFile(clip))], { type: "audio/mpeg" }), "audio.mp3", start, opts);
          fixed = replaceCutRun(out, run, r.segments);
          intact = !fixed && heardSame(out, run, r.segments);
          if (fixed || intact) break;
        }
      } catch (e) {
        console.error(`[whisper] không nghe lại được đoạn cụt chữ ${from.toFixed(1)}–${to.toFixed(1)}s:`, e instanceof Error ? e.message.slice(0, 200) : e);
      }
      if (intact) continue;
      if (fixed) out = fixed;
      console.log(`[whisper] đoạn cụt chữ ${from.toFixed(1)}–${to.toFixed(1)}s: ${fixed ? "đã sửa" : "chưa sửa được"}`);
    }
    return out;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

const CHECK_PAD = 1.2; // giây mỗi bên khi nghe kiểm tra
const CHECK_PARALLEL = 3;

/**
 * Câu nghi bịa → cắt riêng cho bản turbo nghe lại: chỉ có nhạc thì turbo trả "Musik" (bị lọc → rỗng), còn large-v3 bịa ra
 * "Vielen Dank." / "Amen.". Đo trên 12 đoạn nhạc + 8 câu thật: bắt 10 / 12, không mất câu thật nào.
 * Chỉ bỏ khi nghe lại KHÔNG có lời nào; nghe ra chữ khác, hết hạn mức hay lỗi → giữ.
 */
async function dropInvented(input: string, segs: Segment[], duration: number, opts: { language?: string | null }): Promise<Segment[]> {
  const todo = findSuspects(segs, duration);
  if (!todo.length) return segs;
  const drop = new Set<number>();
  const dir = await mkdtemp(path.join(tmpdir(), "hallovn-check-"));
  try {
    const next = async (): Promise<void> => {
      for (let i = todo.shift(); i !== undefined; i = todo.shift()) {
        const s = segs[i];
        const start = Math.max(0, s.start - CHECK_PAD);
        try {
          const clip = path.join(dir, `${i}.mp3`);
          await encode(input, clip, start, s.end + CHECK_PAD - start);
          const r = await transcribeAudio(new Blob([new Uint8Array(await readFile(clip))], { type: "audio/mpeg" }), "audio.mp3", start, { ...opts, words: false, quick: true, only: /turbo/ });
          if (r.segments.length) continue;
          drop.add(i);
          console.log(`[whisper] bỏ câu bịa ${s.start.toFixed(1)}s: ${s.text.slice(0, 80)}`);
        } catch (e) {
          console.error(`[whisper] không kiểm tra được câu ${s.start.toFixed(1)}s:`, e instanceof Error ? e.message.slice(0, 200) : e);
        }
      }
    };
    await Promise.all(Array.from({ length: CHECK_PARALLEL }, next));
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
  return drop.size ? segs.filter((_, i) => !drop.has(i)) : segs;
}

/**
 * Sửa kết quả Whisper theo audio thật: đoạn cụt chữ → nghe lại; đoạn có tiếng mà không có chữ → cắt riêng gửi lại rồi ghép vào,
 * sau đó canh đầu câu theo khoảng lặng. Không có ffmpeg / lỗi giữa chừng → giữ những gì đã có.
 */
async function refineWithAudio(
  audio: Blob,
  segments: Segment[],
  opts: { language?: string | null },
): Promise<Segment[]> {
  if (!segments.length || !(await hasFfmpeg())) return segments;
  const dir = await mkdtemp(path.join(tmpdir(), "hallovn-refine-"));
  let out = segments;
  try {
    const input = path.join(dir, "in.bin");
    await writeFile(input, new Uint8Array(await audio.arrayBuffer()));
    out = await repairCutText(input, out, opts);
    const { silences, duration } = await detectSilences(input);
    out = dropPastEnd(out, duration);
    for (const [from, to] of findGaps(out, silences, duration)) {
      try {
        // Lần 2 cắt sát chỗ có tiếng đầu tiên: Whisper hay bỏ luôn cả đoạn khi mở đầu bằng nhạc / khoảng lặng
        const onset = silences.find(([, b]) => b > from + 0.5 && b < to - 3)?.[1];
        for (const start of onset === undefined ? [from] : [from, onset - 0.1]) {
          const clip = path.join(dir, "gap.mp3");
          await encode(input, clip, start, to - start - 0.1);
          const r = await transcribeAudio(new Blob([new Uint8Array(await readFile(clip))], { type: "audio/mpeg" }), "audio.mp3", start, opts);
          const filled = insertGap(out, [from, to], r.segments);
          if (filled === out) continue;
          console.log(`[whisper] bù đoạn bị sót ${from.toFixed(1)}–${to.toFixed(1)}s: +${filled.length - out.length} dòng`);
          out = filled;
          break;
        }
      } catch (e) {
        console.error(`[whisper] không nghe lại được đoạn ${from.toFixed(1)}–${to.toFixed(1)}s:`, e instanceof Error ? e.message.slice(0, 200) : e);
      }
    }
    return await dropInvented(input, snapToSilences(out, silences), duration, opts);
  } catch (e) {
    console.error("[whisper] không đối chiếu được với audio:", e instanceof Error ? e.message.slice(0, 200) : e);
    return out;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Audio → các file gửi được cho Whisper (1 file nếu đủ nhỏ) */
export async function prepareAudio(audio: Blob, filename: string): Promise<AudioChunk[]> {
  const limit = whisperChunkBytes();
  const ffmpeg = await hasFfmpeg();
  // Có ffmpeg thì luôn đo thời lượng: file nhỏ vẫn có thể dài quá giới hạn của Groq (Opus / AAC bitrate thấp)
  if (audio.size <= limit && !ffmpeg) return [{ blob: audio, filename, offset: 0 }];
  if (!ffmpeg) {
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
    const maxSec = Math.min(maxChunkSeconds(), Math.floor((limit * 0.9) / BYTES_PER_SEC));
    // Đủ nhỏ và đủ ngắn → gửi nguyên file gốc, không nén lại
    if (audio.size <= limit && duration <= maxSec) return [{ blob: audio, filename, offset: 0 }];

    // Ước lượng trước: nén cả bài vừa giới hạn → 1 file; không thì cắt sẵn theo thời lượng (khỏi nén 2 lần),
    // ở khoảng lặng gần điểm chia đều nhất để khỏi cắt giữa từ (từng thấy cụt / mất chữ đúng chỗ nối)
    let plan = [{ start: 0, length: duration }];
    if (duration > maxSec) {
      const silences = await detectSilences(input).then((r) => r.silences).catch(() => [] as Silence[]);
      plan = planChunksAtSilences(duration, maxSec, silences);
    }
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
 */
export async function transcribeLongAudio(
  audio: Blob,
  filename: string,
  opts: { language?: string | null } = {},
): Promise<{ segments: Segment[]; model: string }> {
  const chunks = await prepareAudio(audio, filename);
  const segments: Segment[] = [];
  let model = "";
  for (const c of chunks) {
    const r = await transcribeAudio(c.blob, c.filename, c.offset, opts);
    segments.push(...r.segments);
    model ||= r.model;
  }
  if (chunks.length > 1) segments.sort((a, b) => a.start - b.start);
  // Kẹp từ dài bất thường (Whisper nuốt nhạc nền vào từ) sau khi đã canh theo khoảng lặng
  return { segments: clampLongWords(await refineWithAudio(audio, segments, opts)), model };
}

/**
 * Nghe lại cả bài bằng model Whisper KHÁC `model` để làm phiếu thứ ba khi đối chiếu phụ đề (sub-check.ts).
 * Không canh giờ, không sửa gì. Hết hạn mức / chỉ có 1 model → null, đối chiếu vẫn chạy nhưng ít chỗ dám sửa hơn.
 */
export async function listenAgain(audio: Blob, filename: string, model: string): Promise<Segment[] | null> {
  try {
    const segments: Segment[] = [];
    const only = /turbo/.test(model) ? /whisper-large-v3$/ : /turbo/;
    for (const c of await prepareAudio(audio, filename)) segments.push(...(await transcribeAudio(c.blob, c.filename, c.offset, { only, noWait: true })).segments);
    return segments.sort((a, b) => a.start - b.start);
  } catch (e) {
    console.error("[whisper] không có lượt nghe thứ hai:", e instanceof Error ? e.message.slice(0, 200) : e);
    return null;
  }
}
