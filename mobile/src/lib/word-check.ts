/**
 * Chấm phát âm 1 từ / cụm ngắn: so chữ máy nghe được với từ gốc.
 * - right: máy nghe ra đúng từ (nói kèm mạo từ hay thêm từ khác vẫn được)
 * - near:  đúng từ nằm trong các phương án khác của máy, hoặc chỉ lệch ít chữ
 * - wrong: nghe ra từ khác
 */
export type Verdict = "right" | "near" | "wrong";

const NEAR = 0.6;

/** Máy hay ghi số bằng chữ số ("drei" → "3") */
const DIGITS = ["null", "eins", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"];

const words = (s: string) =>
  s
    .normalize("NFC")
    .toLowerCase()
    .replace(/ß/g, "ss")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((w) => (/^\d+$/.test(w) ? (DIGITS[Number(w)] ?? w) : w));

function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Độ giống (0–1) của từ gốc với đoạn giống nhất trong câu nghe được; ghép từ liền nhau vì máy có thể tách từ ghép */
function similarity(target: string, heard: string) {
  const t = words(target).join("");
  const h = words(heard);
  if (!t) return 0;
  let best = 0;
  for (let i = 0; i < h.length; i++) {
    let part = "";
    for (let j = i; j < h.length && part.length <= t.length * 2; j++) {
      part += h[j];
      best = Math.max(best, 1 - distance(t, part) / Math.max(t.length, part.length));
    }
  }
  return best;
}

export const saidWord = (target: string, heard: string) => similarity(target, heard) === 1;

/** heard: các phương án máy nghe được, chắc nhất đứng đầu */
export function judgeWord(target: string, heard: string[]): Verdict {
  if (heard.length && saidWord(target, heard[0])) return "right";
  if (heard.some((h) => saidWord(target, h)) || similarity(target, heard[0] ?? "") >= NEAR) return "near";
  return "wrong";
}
