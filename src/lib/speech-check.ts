/**
 * So câu người học nói (Whisper nghe ra) với câu gốc: căn từng từ bằng LCS, không phân biệt hoa thường / dấu câu.
 * Từ của câu gốc khớp → ok; không khớp (nói sai hoặc bỏ sót) → !ok. score = % từ của câu gốc nói đúng.
 */
export type CheckedWord = { word: string; ok: boolean };

/** Nói đạt từ mức này (% từ của câu gốc nói đúng). Luyện nói không bắt buộc để xong câu Chính tả — web + app dùng chung */
export const SPEAK_PASS_SCORE = 80;
export type SpeechCheck = { heard: string; words: CheckedWord[]; score: number };

const ONES = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf", "dreizehn", "vierzehn", "fünfzehn", "sechzehn", "siebzehn", "achtzehn", "neunzehn"];
const TENS = ["", "", "zwanzig", "dreissig", "vierzig", "fünfzig", "sechzig", "siebzig", "achtzig", "neunzig"];

/** 21 → "einundzwanzig" (0–9999, viết liền; 1100–1999 đọc kiểu năm: "neunzehnhundert…") */
function numberWord(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return (n % 10 ? `${n % 10 === 1 ? "ein" : ONES[n % 10]}und` : "") + TENS[Math.floor(n / 10)];
  const [unit, name] = n < 1000 || (n >= 1100 && n < 2000) ? [100, "hundert"] : [1000, "tausend"];
  const head = Math.floor(n / unit);
  return (head === 1 ? "ein" : numberWord(head)) + name + (n % unit ? numberWord(n % unit) : "");
}

/** Chuẩn hoá để so: thường, ß → ss, bỏ dấu câu (giữ chữ có umlaut); máy hay ghi số bằng chữ số → đổi ra chữ ("20" = "zwanzig") */
const norm = (w: string) => {
  const s = w
    .normalize("NFC")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/[^\p{L}\p{N}]/gu, "");
  return /^\d{1,4}$/.test(s) && !/\d[.,]\d/.test(w) ? numberWord(Number(s)) : s;
};

/** Máy viết tách / liền khác câu gốc mà đọc như nhau ("Super Markt" / "Supermarkt", "wird es" / "wird's") → viết lại theo câu gốc */
function alignSpelling(target: string[], heard: string[]): string[] {
  const words = new Set(target);
  const pairs = new Map<string, [string, string]>();
  target.forEach((w, i) => {
    const next = target[i + 1];
    if (!w || !next) return;
    pairs.set(w + next, [w, next]);
    if (next === "es") pairs.set(`${w}s`, [w, next]);
  });
  const out: string[] = [];
  for (let i = 0; i < heard.length; i++) {
    const [a, b] = [heard[i], heard[i + 1]];
    const joined = b && !(words.has(a) && words.has(b)) ? [a + b, ...(b === "es" ? [`${a}s`] : [])].find((w) => words.has(w)) : undefined;
    if (joined) {
      out.push(joined);
      i++;
    } else if (!words.has(a) && pairs.has(a)) out.push(...pairs.get(a)!);
    else out.push(a);
  }
  return out;
}

export function compareSpeech(target: string, heard: string): SpeechCheck {
  const shown = target.replace(/\*\*/g, "").split(/\s+/).filter(Boolean);
  const t = shown.map(norm);
  const h = alignSpelling(t, heard.split(/\s+/).map(norm).filter(Boolean));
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

/** Các từ của câu gốc máy không nghe thấy (bỏ dấu câu quanh từ) */
export const missedWords = (r: SpeechCheck) => r.words.filter((w) => !w.ok).map((w) => w.word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""));

/** Nói đạt: đủ SPEAK_PASS_SCORE và không thiếu từ phủ định — bỏ "nicht" / "kein" là đổi nghĩa cả câu */
export const speechPassed = (r: SpeechCheck) => r.score >= SPEAK_PASS_SCORE && !missedWords(r).some((w) => /^(nicht|nie|kein(e|en|em|er|es)?)$/i.test(w));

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
