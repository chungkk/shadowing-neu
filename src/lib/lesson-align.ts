import "server-only";
import { markLessonAlign, nextLessonToAlign, saveAlignedLesson } from "./db";
import { MAX_SOURCE_BYTES } from "./audio-prep";
import { downloadEpisodeAudio } from "./podcast";
import { polishFailed, polishLesson, polishWaiting, preparePolish } from "./lesson-polish";
import { setAddingStep, showReadyLessons } from "./lesson-adding";
import { prewarmPhrases } from "./phrases";
import { alignInput, applyAlignment, type Segment, type Word } from "./subtitles";
import { ytdlpAudio } from "./ytdlp";

/**
 * Canh từng từ của bài học theo audio thật (dịch vụ services/align trên VPS, gọi qua ALIGN_URL). Chạy nền sau khi bài được tạo
 * hoặc sửa phụ đề: bài dùng được ngay với giờ của Whisper / YouTube, vài phút sau thì giờ chính xác hơn. Chữ không đổi.
 * Lỗi hoặc audio không khớp chữ → bài giữ nguyên giờ cũ.
 * Bài MỚI: trước khi canh, nhiều máy cùng nghe và sửa chữ (lib/lesson-polish.ts) — chữ đúng rồi mới canh giờ.
 */
const base = () => (process.env.ALIGN_URL ?? "").replace(/\/+$/, "");
export const alignEnabled = () => Boolean(base());

/** Dưới mức này: audio không phải lời trong phụ đề (bài tiếng Đức thật ≥ 0,57; video tiếng Hà Lan / Anh 0,19) */
export const MIN_GOOD = 0.45;
/** Audio itag 139 (HE-AAC) giải mã trễ hơn bản người học nghe trên YouTube (opus / AAC) */
const HE_AAC_DELAY = 0.096;
const POLL_MS = 5_000;
const JOB_TIMEOUT_MS = 3 * 60 * 60_000; // VPS (1 nhân ARM): canh ~21 phút cho 1 giờ audio; chép lời lâu hơn

const MAX_LOST = 5; // hỏi trạng thái hỏng liên tiếp chừng này lần mới bỏ (deploy / mạng chập chờn)
const MAX_SERVICE_FAILS = 3; // cùng 1 bài làm dịch vụ chết chừng này lần → tính là lỗi của bài, nhường bài khác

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

/** Dịch vụ sẵn sàng VÀ nhận đúng khoá (/health không kiểm tra khoá; việc không tồn tại: khoá đúng → 404, sai → 401) */
export async function alignHealthy(): Promise<{ ok: boolean; note: string }> {
  const r = await call<{ ok?: boolean }>("/health", { timeoutMs: 8_000 });
  if (!r.ok) return { ok: false, note: "Dịch vụ chưa sẵn sàng" };
  const res = await fetch(`${base()}/jobs/0`, { headers: { "X-Api-Key": (process.env.ALIGN_KEY ?? "").trim() }, cache: "no-store", signal: AbortSignal.timeout(8_000) });
  return res.status === 401 ? { ok: false, note: "Sai khoá ALIGN_KEY" } : { ok: true, note: "" };
}

/** Gửi audio cho dịch vụ và chờ kết quả: canh chữ ({words, breaks}) hoặc chép lời ({transcribe: true}) */
async function requestJob<T>(input: object, audio: Blob): Promise<T> {
  const meta = new Blob([JSON.stringify(input)]);
  const { id } = await call<{ id: string }>("/jobs", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", "X-Meta-Length": String(meta.size) },
    body: await new Blob([meta, audio]).arrayBuffer(),
    timeoutMs: 5 * 60_000,
  });
  let lost = 0;
  for (const end = Date.now() + JOB_TIMEOUT_MS; Date.now() < end; ) {
    await sleep(POLL_MS);
    let job: { status: string; result?: T; error?: string };
    try {
      job = await call(`/jobs/${id}`);
      lost = 0;
    } catch (e) {
      if (++lost >= MAX_LOST) throw e;
      continue;
    }
    if (job.status === "done" && job.result) return job.result;
    if (job.status === "error") throw new Error(job.error || "Dịch vụ canh chữ báo lỗi.");
  }
  throw new Error("Canh chữ quá lâu.");
}

async function alignLesson(l: NonNullable<ReturnType<typeof nextLessonToAlign>>) {
  // Có bài bị lưu lệch thứ tự dòng (câu ở 8:29 đứng trước câu ở 8:08) → máy canh phải dồn chữ; xếp lại theo giờ
  let segments = (JSON.parse(l.segments) as Segment[]).sort((a, b) => a.start - b.start);
  if (!segments.length) return markLessonAlign(l.id, l.segments, "skipped", "Bài không có phụ đề");
  // Admin đã chỉnh giờ từng câu bằng tay → tôn trọng
  if (segments.some((s) => s.fixed)) return markLessonAlign(l.id, l.segments, "skipped", "Giờ do admin chỉnh tay");
  const { blob, filename } = l.audioUrl ? await downloadEpisodeAudio(l.audioUrl) : await ytdlpAudio(l.videoId, MAX_SOURCE_BYTES);
  let polished: (() => void) | null = null;
  if (polishWaiting(l.id)) {
    try {
      setAddingStep(l.id, "listen");
      const nano = async (audio: Blob) => (await requestJob<{ words: Word[] }>({ transcribe: true }, audio)).words;
      const p = await polishLesson(l, segments, { blob, filename }, nano, () => setAddingStep(l.id, "fix"));
      segments = p.segments;
      polished = p.commit;
    } catch (e) {
      // Còn lượt → thử lại cả bài sau; hết lượt → canh giờ với chữ đang có
      if (e instanceof ServiceDownError || polishFailed(l.id)) throw e;
      console.error(`[polish] bài ${l.id}: bỏ qua hoàn thiện chữ:`, (e as Error).message.slice(0, 200));
    }
  }
  setAddingStep(l.id, "time");
  const r = await requestJob<Result>(alignInput(segments), blob);
  const pct = `${Math.round(r.good * 100)}%`;
  if (r.good < MIN_GOOD) {
    console.warn(`[align] bài ${l.id}: audio không khớp chữ (${pct}) → giữ giờ cũ`);
    return markLessonAlign(l.id, l.segments, "skipped", `Audio không khớp chữ (${pct})`, r.good);
  }
  const offset = !l.audioUrl && filename.endsWith(".m4a") ? -HE_AAC_DELAY : 0;
  if (!saveAlignedLesson(l.id, l.segments, applyAlignment(segments, r.words, offset), r.good)) return;
  console.log(`[align] bài ${l.id}: xong (${pct} từ chắc chắn)`);
  if (polished) {
    polished();
    prewarmPhrases(segments); // chữ đã đổi → phân tích lại cụm từ
  }
}

const g = globalThis as unknown as { __alignRunning?: Promise<void>; __alignServiceFails?: Map<number, number> };

/** Canh lần lượt mọi bài đang chờ. Đang chạy → dùng chung lượt đó */
export function runLessonAlign(): Promise<void> {
  if (!alignEnabled()) return Promise.resolve();
  preparePolish();
  showReadyLessons();
  const fails = (g.__alignServiceFails ??= new Map());
  return (g.__alignRunning ??= (async () => {
    for (let l = nextLessonToAlign(); l; l = nextLessonToAlign()) {
      try {
        await alignLesson(l);
        fails.delete(l.id);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error(`[align] bài ${l.id}:`, msg.slice(0, 200));
        if (e instanceof ServiceDownError) {
          const n = (fails.get(l.id) ?? 0) + 1;
          fails.set(l.id, n);
          // Dịch vụ vẫn sống mà bài này cứ hỏng → lỗi của bài; dịch vụ tắt hẳn → chờ lượt sau, không trừ lượt của bài
          if (n < MAX_SERVICE_FAILS || !(await alignHealthy().catch(() => ({ ok: false }))).ok) return;
          fails.delete(l.id);
        }
        markLessonAlign(l.id, l.segments, "error", msg);
      } finally {
        setAddingStep(l.id, null);
      }
      showReadyLessons(); // xong bài nào hiện bài đó, không chờ cả hàng
      await sleep(3_000);
    }
  })().finally(() => {
    g.__alignRunning = undefined;
  }));
}
