/**
 * Âm thanh + rung phản hồi khi chép chính tả (trình duyệt). Âm tự tổng hợp bằng Web Audio — không tải file.
 * Rung chỉ trên máy cảm ứng có hỗ trợ (Android; iOS Safari không có navigator.vibrate).
 * Tắt / bật lưu ở localStorage `dict-sound` (mặc định bật) — dùng chung với useLocalStorage nên công tắc cập nhật ngay.
 */

export type Cue = "correct" | "wrong" | "combo" | "done";

export const CUES_KEY = "dict-sound";

/** [tần số Hz, bắt đầu sau (giây), dài (giây)] — cố ý ngắn và nhỏ: gõ đúng mỗi từ đều kêu nên không được gây mệt */
const NOTES: Record<Cue, [number, number, number][]> = {
  correct: [[1046, 0, 0.06]],
  wrong: [
    [233, 0, 0.11],
    [196, 0.1, 0.16],
  ],
  combo: [
    [784, 0, 0.08],
    [1046, 0.08, 0.08],
    [1568, 0.16, 0.2],
  ],
  done: [
    [523, 0, 0.1],
    [659, 0.1, 0.1],
    [784, 0.2, 0.22],
  ],
};
const VOLUME: Record<Cue, number> = { correct: 0.05, wrong: 0.08, combo: 0.09, done: 0.09 };
const VIBRATE: Record<Cue, number | number[]> = { correct: 8, wrong: [30, 40, 30], combo: [15, 30, 15, 30, 40], done: 25 };

let ctx: AudioContext | null = null;

export function cuesOn(): boolean {
  try {
    return localStorage.getItem(CUES_KEY) !== "false";
  } catch {
    return true;
  }
}

export function cue(kind: Cue) {
  if (typeof window === "undefined" || !cuesOn()) return;
  if (typeof navigator.vibrate === "function" && matchMedia("(pointer: coarse)").matches) navigator.vibrate(VIBRATE[kind]);
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    const t0 = ctx.currentTime;
    for (const [freq, at, dur] of NOTES[kind]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === "wrong" ? "triangle" : "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t0 + at);
      gain.gain.exponentialRampToValueAtTime(VOLUME[kind], t0 + at + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + at);
      osc.stop(t0 + at + dur + 0.02);
    }
  } catch {
    // Trình duyệt không cho phát (chưa có thao tác người dùng, không hỗ trợ Web Audio) → bỏ qua, không ảnh hưởng việc học
  }
}
