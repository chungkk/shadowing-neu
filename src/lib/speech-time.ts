/**
 * Đo thời gian nói thật trong bản ghi (bỏ khoảng lặng lúc bấm nút) để nhận xét nhịp nói so với bản gốc.
 * Chỉ là ước lượng → không chắc thì trả null, không nhận xét bừa.
 */
const FRAME_MS = 20;

/** Mili-giây từ lúc bắt đầu tới lúc dứt tiếng nói; null: quá nhỏ, ồn, hoặc tiếng bị cắt ở đầu / cuối bản ghi */
export function speechSpan(samples: Float32Array, sampleRate: number): number | null {
  const size = Math.max(1, Math.round((sampleRate * FRAME_MS) / 1000));
  const rms: number[] = [];
  for (let at = 0; at + size <= samples.length; at += size) {
    let sum = 0;
    for (let k = at; k < at + size; k++) sum += samples[k] * samples[k];
    rms.push(Math.sqrt(sum / size));
  }
  if (rms.length < 20) return null;
  const sorted = [...rms].sort((a, b) => a - b);
  const floor = sorted[Math.floor(sorted.length * 0.1)];
  const loud = sorted[Math.floor(sorted.length * 0.95)];
  if (loud < 0.01 || loud / Math.max(floor, 1e-4) < 4) return null;
  const threshold = Math.max(floor * 3, loud * 0.12);
  // Ít nhất 3 khung liền nhau mới là tiếng nói (bỏ tiếng "tách" khi bấm nút)
  let first = -1;
  let last = -1;
  for (let i = 0, run = 0; i < rms.length; i++) {
    run = rms[i] > threshold ? run + 1 : 0;
    if (run < 3) continue;
    if (first < 0) first = i - 2;
    last = i;
  }
  if (first <= 0 || last >= rms.length - 1) return null;
  const ms = (last - first + 1) * FRAME_MS;
  return ms < 400 ? null : ms;
}

export type Pace = "fast" | "match" | "slow" | "very-slow";

/** So thời gian nói với câu gốc; câu gốc quá ngắn thì sai số lớn → null */
export function paceOf(spokenMs: number | null, originalSec: number): Pace | null {
  if (spokenMs === null || originalSec < 1.5) return null;
  const ratio = spokenMs / 1000 / originalSec;
  return ratio < 0.7 ? "fast" : ratio <= 1.3 ? "match" : ratio <= 1.8 ? "slow" : "very-slow";
}

/** Bản ghi → thời gian nói; trình duyệt không giải mã được thì null */
export async function blobSpeechMs(blob: Blob): Promise<number | null> {
  try {
    const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer());
    return speechSpan(audio.getChannelData(0), audio.sampleRate);
  } catch {
    return null;
  }
}
