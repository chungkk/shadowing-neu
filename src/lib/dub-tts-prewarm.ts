import "server-only";
import {
  EDGE_TTS_MAX_CHARS,
  hasEdgeDubSpeech,
  isEdgeDubPending,
  isEdgeVoice,
  normalizeEdgeSpeed,
  synthesizeEdgeDub,
} from "./edge-tts";
import {
  canAcceptPiperPrewarm,
  hasPiperDubSpeech,
  isPiperDubPending,
  isServerPiperVoice,
  synthesizePiperDub,
} from "./piper-tts";
import { toForeignLang } from "./kokoro-vi/frontend";
import { allow } from "./rate-limit";

const MAX_FIT_SPEED = 1.45;

export function estimateViDurSec(text: string, speed: number): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const pauses = (text.match(/[,;:.!?…]/g) ?? []).length;
  return (words * 0.27 + pauses * 0.14 + 0.18) / Math.max(0.75, speed);
}

export function truncateTtsText(text: string, maxChars = EDGE_TTS_MAX_CHARS): string {
  const clean = text.trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, maxChars);
  const lastBreak = Math.max(cut.lastIndexOf(" "), cut.lastIndexOf(","), cut.lastIndexOf("."));
  return (lastBreak > maxChars * 0.6 ? cut.slice(0, lastBreak) : cut).trim();
}

export function computeCueFitSpeed(text: string, baseSpeed: number, slotSec: number): number {
  const normSpd = normalizeEdgeSpeed(baseSpeed);
  let firstSpd = normSpd;
  if (slotSec > 0.4 && normSpd < MAX_FIT_SPEED) {
    const estDur = estimateViDurSec(text, normSpd);
    if (estDur > slotSec + 0.15) {
      firstSpd = Math.min(MAX_FIT_SPEED, Math.ceil(((normSpd * estDur) / slotSec) * 20) / 20);
    }
  }
  return firstSpd;
}

export type PrewarmCueLike = {
  start_ms: number;
  end_ms: number;
  text: string;
  pending?: boolean;
};

/**
 * Tạo sẵn ngầm audio cho 3–4 câu đầu ngay khi chuẩn bị phụ đề xong (hoặc khi vừa mở từ cache),
 * khớp đúng công thức tốc độ `computeCueFitSpeed` của client để khi người dùng nhận phụ đề là audio đã sẵn trong RAM/đĩa.
 */
export function prewarmDubAudio(
  cues: PrewarmCueLike[],
  voiceId: string,
  speed = 1.15,
  startMs = 0,
  opts?: { quotaKey?: string | null; isAuthed?: boolean; playbackRate?: number; sourceLang?: string },
): void {
  // Phải khớp tham số `l` client gửi lên /api/v1/dub/tts thì audio làm sẵn mới trúng cache
  const lang = toForeignLang(opts?.sourceLang);
  const edgeVoice = isEdgeVoice(voiceId) ? voiceId : null;
  const piperVoice = !edgeVoice && isServerPiperVoice(voiceId) ? voiceId : null;
  if (!edgeVoice && !piperVoice) return;
  if (!cues.length) return;
  if (piperVoice && !canAcceptPiperPrewarm()) return;

  const rawRate = Number(opts?.playbackRate ?? 1);
  const clampedRate = Math.min(2, Math.max(0.5, Number.isFinite(rawRate) ? rawRate : 1));
  const rate = Math.round(clampedRate * 20) / 20;
  const quotaKey = opts?.quotaKey === null ? null : opts?.quotaKey || "anon";
  const isAuthed = Boolean(opts?.isAuthed);
  const baseIdx = Math.max(0, cues.findIndex((c) => startMs <= c.end_ms + 800));
  const limit = edgeVoice ? 4 : 3;
  let scheduled = 0;

  for (let i = baseIdx; i < cues.length && scheduled < limit; i++) {
    const cue = cues[i];
    if (!cue || cue.pending) continue;
    const text = truncateTtsText(cue.text).replace(/\s+/g, " ").trim();
    if (!text) continue;

    const next = cues[i + 1];
    const slotSec = next ? (next.start_ms - cue.start_ms) / 1000 / rate - 0.1 : 0;
    const fitSpd = computeCueFitSpeed(text, speed, slotSec);

    const alreadyWarm = edgeVoice
      ? hasEdgeDubSpeech(edgeVoice, fitSpd, text) || isEdgeDubPending(edgeVoice, fitSpd, text)
      : hasPiperDubSpeech(piperVoice!, fitSpd, text, lang) || isPiperDubPending(piperVoice!, fitSpd, text, lang);
    if (alreadyWarm) {
      scheduled++;
      continue;
    }

    if (quotaKey !== null) {
      const okPrewarm = allow(`dubprewarm:${quotaKey}`, isAuthed ? 60 : 24, 10 * 60_000);
      const okTts = allow(`dubtts:${quotaKey}`, isAuthed ? 900 : 400, 10 * 60_000);
      if (!okPrewarm || !okTts) break;
    }

    if (piperVoice && !canAcceptPiperPrewarm()) break;
    scheduled++;

    if (edgeVoice) {
      void synthesizeEdgeDub(text, edgeVoice, fitSpd).catch(() => {});
    } else if (piperVoice) {
      void synthesizePiperDub(text, piperVoice, fitSpd, { priority: "normal", lang }).catch(() => {});
    }
  }
}
