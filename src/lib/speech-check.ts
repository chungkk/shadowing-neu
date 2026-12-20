/**
 * So câu người học nói (Whisper nghe ra) với câu gốc: căn từng từ bằng LCS, không phân biệt hoa thường / dấu câu.
 * Từ của câu gốc khớp → ok; không khớp (nói sai hoặc bỏ sót) → !ok. score = % từ của câu gốc nói đúng.
 */
export type CheckedWord = { word: string; ok: boolean };

/** Chính tả: câu chỉ tính là xong khi đã chép VÀ luyện nói đạt từ mức này (% từ của câu gốc nói đúng) — web + app + server dùng chung */
export const SPEAK_PASS_SCORE = 80;
export type SpeechCheck = { heard: string; words: CheckedWord[]; score: number };

/** Chuẩn hoá để so: thường, ß → ss, bỏ dấu câu (giữ chữ có umlaut và số) */
const norm = (w: string) =>
  w
    .normalize("NFC")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}]/gu, "");

export function compareSpeech(target: string, heard: string): SpeechCheck {
  const shown = target.replace(/\*\*/g, "").split(/\s+/).filter(Boolean);
  const t = shown.map(norm);
  const h = heard.split(/\s+/).map(norm).filter(Boolean);
  // Bảng LCS (câu Shadowing ngắn, vài chục từ → O(n·m) thoải mái)
  const dp = Array.from({ length: t.length + 1 }, () => new Array<number>(h.length + 1).fill(0));
  for (let i = t.length - 1; i >= 0; i--)
    for (let j = h.length - 1; j >= 0; j--) dp[i][j] = t[i] && t[i] === h[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ok = new Array<boolean>(t.length).fill(false);
  for (let i = 0, j = 0; i < t.length && j < h.length; ) {
    if (t[i] && t[i] === h[j]) {
      ok[i] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  // "—", "…" chỉ là dấu câu: không tính, luôn coi là đúng
  const counted = t.filter(Boolean).length;
  const right = ok.filter((v, i) => v && t[i]).length;
  return {
    heard,
    words: shown.map((word, i) => ({ word, ok: ok[i] || !t[i] })),
    score: counted ? Math.round((right / counted) * 100) : 0,
  };
}

export type LiveSpeech = { words: CheckedWord[]; matched: number; total: number };

/**
 * Khi đang nói (nhận dạng trực tiếp trên máy): tô từng từ máy NGHE ĐƯỢC — khớp một từ của câu gốc (LCS) → ok.
 * matched / total = số từ của câu gốc đã nói đúng tới lúc này.
 */
export function liveMatch(target: string, heard: string): LiveSpeech {
  const t = target.replace(/\*\*/g, "").split(/\s+/).map(norm).filter(Boolean);
  const shown = heard.split(/\s+/).filter((w) => norm(w));
  const h = shown.map(norm);
  const dp = Array.from({ length: t.length + 1 }, () => new Array<number>(h.length + 1).fill(0));
  for (let i = t.length - 1; i >= 0; i--)
    for (let j = h.length - 1; j >= 0; j--) dp[i][j] = t[i] === h[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ok = new Array<boolean>(h.length).fill(false);
  for (let i = 0, j = 0; i < t.length && j < h.length; ) {
    if (t[i] === h[j]) {
      ok[j] = true;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return { words: shown.map((word, j) => ({ word, ok: ok[j] })), matched: dp[0]?.[0] ?? 0, total: t.length };
}
