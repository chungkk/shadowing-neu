import "server-only";
import { markLessonAlign, nextLessonToAlign, saveAlignedLesson } from "./db";
import { MAX_SOURCE_BYTES } from "./audio-prep";
import { downloadEpisodeAudio } from "./podcast";
import { alignInput, applyAlignment, type Segment } from "./subtitles";
import { ytdlpAudio } from "./ytdlp";

/**
 * Canh từng từ của bài học theo audio thật (dịch vụ services/align trên VPS, gọi qua ALIGN_URL). Chạy nền sau khi bài được tạo
 * hoặc sửa phụ đề: bài dùng được ngay với giờ của Whisper / YouTube, vài phút sau thì giờ chính xác hơn. Chữ không đổi.
 * Lỗi hoặc audio không khớp chữ → bài giữ nguyên giờ cũ.
 */
const base = () => (process.env.ALIGN_URL ?? "").replace(/\/+$/, "");
export const alignEnabled = () => Boolean(base());

/** Dưới mức này: audio không phải lời trong phụ đề (bài tiếng Đức thật ≥ 0,57; video tiếng Hà Lan / Anh 0,19) */
export const MIN_GOOD = 0.45;
/** Audio itag 139 (HE-AAC) giải mã trễ hơn bản người học nghe trên YouTube (opus / AAC) */
const HE_AAC_DELAY = 0.096;
const POLL_MS = 5_000;
const JOB_TIMEOUT_MS = 3 * 60 * 60_000; // VPS (1 nhân ARM) cần ~35–40 phút cho 1 giờ audio

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Dịch vụ tắt / đang bận → dừng lượt này, không tính là lỗi của bài */
class ServiceDownError extends Error {}

type Result = { words: [number, number][]; good: number; shift: number };

async function call<T>(path: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(base() + path, {
      ...init,
      headers: { ...(init.headers as Record<string, string>), "X-Api-Key": (process.env.ALIGN_KEY ?? "").trim() },
      cache: "no-store",
      signal: AbortSignal.timeout(init.timeoutMs ?? 15_000),
    });
  } catch (e) {
    throw new ServiceDownError(`Không gọi được dịch vụ canh chữ: ${(e as Error).message}`);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.ok) return data;
  const msg = `Dịch vụ canh chữ (${res.status}): ${data.error ?? ""}`;
  throw res.status === 400 ? new Error(msg) : new ServiceDownError(msg);
}

export const alignHealthy = () => call<{ ok?: boolean }>("/health", { timeoutMs: 8_000 }).then((r) => r.ok === true);

async function requestAlignment(segments: Segment[], audio: Blob): Promise<Result> {
  const meta = new Blob([JSON.stringify(alignInput(segments))]);
  const { id } = await call<{ id: string }>("/jobs", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", "X-Meta-Length": String(meta.size) },
    body: await new Blob([meta, audio]).arrayBuffer(),
    timeoutMs: 5 * 60_000,
  });
  for (const end = Date.now() + JOB_TIMEOUT_MS; Date.now() < end; ) {
    await sleep(POLL_MS);
    const job = await call<{ status: string; result?: Result; error?: string }>(`/jobs/${id}`);
    if (job.status === "done" && job.result) return job.result;
    if (job.status === "error") throw new Error(job.error || "Dịch vụ canh chữ báo lỗi.");
  }
  throw new Error("Canh chữ quá lâu.");
}

async function alignLesson(l: NonNullable<ReturnType<typeof nextLessonToAlign>>) {
  const segments = JSON.parse(l.segments) as Segment[];
  if (!segments.length) return markLessonAlign(l.id, "skipped", "Bài không có phụ đề");
  // Admin đã chỉnh giờ từng câu bằng tay → tôn trọng
  if (segments.some((s) => s.fixed)) return markLessonAlign(l.id, "skipped", "Giờ do admin chỉnh tay");
  const { blob, filename } = l.audioUrl ? await downloadEpisodeAudio(l.audioUrl) : await ytdlpAudio(l.videoId, MAX_SOURCE_BYTES);
  const r = await requestAlignment(segments, blob);
  const pct = `${Math.round(r.good * 100)}%`;
  if (r.good < MIN_GOOD) {
    console.warn(`[align] bài ${l.id}: audio không khớp chữ (${pct}) → giữ giờ cũ`);
    return markLessonAlign(l.id, "skipped", `Audio không khớp chữ (${pct})`, r.good);
  }
  const offset = !l.audioUrl && filename.endsWith(".m4a") ? -HE_AAC_DELAY : 0;
  if (saveAlignedLesson(l.id, l.segments, applyAlignment(segments, r.words, offset), r.good)) console.log(`[align] bài ${l.id}: xong (${pct} từ chắc chắn)`);
}

const g = globalThis as unknown as { __alignRunning?: Promise<void> };

/** Canh lần lượt mọi bài đang chờ. Đang chạy → dùng chung lượt đó */
export function runLessonAlign(): Promise<void> {
  if (!alignEnabled()) return Promise.resolve();
  return (g.__alignRunning ??= (async () => {
    for (let l = nextLessonToAlign(); l; l = nextLessonToAlign()) {
      try {
        await alignLesson(l);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error(`[align] bài ${l.id}:`, msg.slice(0, 200));
        if (e instanceof ServiceDownError) return;
        markLessonAlign(l.id, "error", msg);
      }
      await sleep(3_000);
    }
  })().finally(() => {
    g.__alignRunning = undefined;
  }));
}
