import "server-only";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Worker } from "node:worker_threads";
import { sniffAudioExt } from "./whisper";

/**
 * TinyASR của Telegram: nghe tiếng Đức ngay trên server (vendor/tinyasr, thêm ~180 MB RAM khi đang chạy), không key, không hạn mức.
 * Chỉ dùng cho bản ghi ngắn khi chấm nói; phụ đề bài học vẫn dùng Whisper. Tắt: TINYASR=off.
 */
const DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "vendor", "tinyasr");
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";

const MAX_SECONDS = 60;
const DECODE_MS = 10_000;
/** Tính cả lúc xếp hàng; quá giờ thì nơi gọi chuyển sang Whisper */
const RUN_MS = 12_000;
/** Một luồng nghe từng câu một; đông hơn chừng này thì thà sang Whisper còn hơn bắt người học chờ */
const MAX_WAITING = 3;
/** Không ai chấm nữa → đóng luồng, trả RAM (mở lại ~0,2 giây) */
const IDLE_MS = 10 * 60_000;

export const tinyAsrEnabled = () => process.env.TINYASR !== "off" && existsSync(/*turbopackIgnore: true*/ path.join(DIR, "worker.mjs"));

type Job = { resolve: (text: string) => void; reject: (e: Error) => void };
type Engine = { worker: Worker; jobs: Map<number, Job>; idle?: ReturnType<typeof setTimeout> };
// Trên globalThis: Next nạp module thành nhiều bản, mà chỉ nên có một luồng giữ model
const shared = ((globalThis as unknown as { __tinyAsr?: { engine: Engine | null; seq: number } }).__tinyAsr ??= { engine: null, seq: 0 });

function close(engine: Engine, reason: Error) {
  if (shared.engine === engine) shared.engine = null;
  clearTimeout(engine.idle);
  for (const job of engine.jobs.values()) job.reject(reason);
  engine.jobs.clear();
  void engine.worker.terminate();
}

function open(): Engine {
  if (shared.engine) return shared.engine;
  // Lấy Worker kiểu này để Turbopack không gói worker.mjs vào chunk: `new Worker()` import thẳng thì chạy bản build báo
  // "Cannot find module worker.mjs", chú thích turbopackIgnore cũng không tránh được (Next 16.4)
  const threads = process.getBuiltinModule("node:worker_threads");
  const worker: Worker = new threads.Worker(path.join(/*turbopackIgnore: true*/ DIR, "worker.mjs"));
  worker.unref(); // không giữ tiến trình sống khi server tắt
  const engine: Engine = { worker, jobs: new Map() };
  worker.on("message", (m: { id: number; text?: string; error?: string }) => {
    const job = engine.jobs.get(m.id);
    engine.jobs.delete(m.id);
    if (m.error !== undefined) job?.reject(new Error(m.error));
    else job?.resolve(m.text ?? "");
  });
  worker.on("error", (e) => close(engine, e as Error));
  worker.on("exit", () => close(engine, new Error("TinyASR dừng giữa chừng")));
  return (shared.engine = engine);
}

function run(pcm: Float32Array<ArrayBuffer>): Promise<string> {
  const engine = open();
  if (engine.jobs.size >= MAX_WAITING) return Promise.reject(new Error("TinyASR đang bận"));
  clearTimeout(engine.idle);
  const id = ++shared.seq;
  return new Promise<string>((resolve, reject) => {
    // Treo → đóng cả luồng: wasm đang chạy không dừng giữa chừng được
    const timer = setTimeout(() => close(engine, new Error("TinyASR quá giờ")), RUN_MS);
    const done = () => {
      clearTimeout(timer);
      if (engine.jobs.size || shared.engine !== engine) return;
      clearTimeout(engine.idle);
      engine.idle = setTimeout(() => close(engine, new Error("TinyASR nghỉ")), IDLE_MS);
      engine.idle.unref();
    };
    engine.jobs.set(id, {
      resolve: (text) => (done(), resolve(text)),
      reject: (e) => (done(), reject(e)),
    });
    engine.worker.postMessage({ id, pcm }, [pcm.buffer]);
  });
}

/** Bản ghi (m4a, webm, ogg…) → 16 kHz mono. Ghi ra file tạm vì m4a có mục lục ở cuối file, ffmpeg không đọc qua ống được */
async function decode(audio: Blob): Promise<Float32Array<ArrayBuffer>> {
  const bytes = new Uint8Array(await audio.arrayBuffer());
  if (!sniffAudioExt(bytes)) throw new Error("Không đúng định dạng audio"); // file người dùng gửi: không đưa thứ lạ (vd. playlist) cho ffmpeg
  const dir = await mkdtemp(path.join(tmpdir(), "hallovn-speech-"));
  try {
    const input = path.join(dir, "in.bin");
    await writeFile(input, bytes);
    const out = await new Promise<Buffer>((resolve, reject) =>
      execFile(
        /*turbopackIgnore: true*/ FFMPEG,
        ["-nostdin", "-loglevel", "error", "-protocol_whitelist", "file", "-i", input, "-t", String(MAX_SECONDS), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "pipe:1"],
        { encoding: "buffer", timeout: DECODE_MS, maxBuffer: (MAX_SECONDS + 1) * 16_000 * 4 },
        (e, stdout) => (e ? reject(e) : resolve(stdout)),
      ),
    );
    const pcm = new Float32Array(Math.floor(out.length / 4));
    new Uint8Array(pcm.buffer).set(out.subarray(0, pcm.byteLength));
    return pcm;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Nghe một bản ghi ngắn tiếng Đức → chữ ("" = không nghe thấy tiếng nói). Bận / lỗi / quá giờ → ném lỗi */
export async function tinyTranscribe(audio: Blob): Promise<string> {
  return run(await decode(audio));
}
