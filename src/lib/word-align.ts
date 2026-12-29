import type { Segment, Word } from "./subtitles";

/** Ghép chữ của Whisper (theo segment, có dấu câu) với mốc thời gian từng từ. Thuần tính toán → test: npm run test:align */

export type RawWord = { word: string; start: number; end: number };

const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// Mốc segment và mốc từ của Whisper lệch nhau một chút (từ đầu câu hay bắt đầu TRƯỚC segment vài phần trăm giây)
// → tìm từ rộng ra hai bên; từ của câu trước đã bị câu trước dùng rồi nên không lẫn.
const SEG_SLACK = 1; // giây
// Nhạc hiệu đầu bài: Whisper kéo từ đầu tiên về tận 0:00 → từ dài bất thường thì chỉ giữ phần cuối
const FIRST_WORD_MAX = 2;
const FIRST_WORD_KEEP = 1;

/** Gắn thời gian từng từ cho mọi segment, lần lượt từ đầu tới cuối bài (mỗi từ của API chỉ dùng 1 lần). */
export function alignSegments(segs: { start: number; end: number; text: string }[], words: RawWord[]): Segment[] {
  let from = 0;
  const out = segs.map((s, si): Segment => {
    const text = s.text.trim();
    while (from < words.length && words[from].start < s.start - SEG_SLACK) from++;
    let to = from;
    while (to < words.length && words[to].start < s.end + SEG_SLACK) to++;
    const r = attachWordTimes(text, words.slice(from, to), s.start, s.end);
    if (!r.used) return { start: s.start, end: s.end, text };
    from += r.used;
    const ws = r.words;
    const [t0, w0, e0] = ws[0];
    if (si === 0 && e0 !== undefined && e0 - t0 > FIRST_WORD_MAX) ws[0] = [e0 - FIRST_WORD_KEEP, w0, e0];
    const last = ws[ws.length - 1];
    return { start: Math.min(s.start, ws[0][0]), end: Math.max(s.end, last[2] ?? last[0]), text, words: ws };
  });
  // Nới mốc xong có thể chồng lên câu sau → cắt lại
  return out.map((s, i) => (out[i + 1] && s.end > out[i + 1].start ? { ...s, end: Math.max(s.start, out[i + 1].start) } : s));
}

/**
 * Chữ của segment (có dấu câu, chữ hoa) + thời gian từ API: ghép hai dãy từ sao cho khớp được NHIỀU TỪ NHẤT theo đúng
 * thứ tự (LCS) — không lấy từ giống gần nhất, vì từ lặp trong câu ("Dunkelheit. Nichts als Dunkelheit") sẽ khớp nhầm chỗ.
 * Từ không khớp → lấy mốc của các từ API nằm giữa 2 từ khớp bên cạnh, không có thì nội suy.
 * `used` = số từ API đã dùng tới (câu sau tìm tiếp từ đó).
 */
export function attachWordTimes(
  text: string,
  words: RawWord[],
  segStart: number,
  segEnd: number,
): { words: Word[]; used: number } {
  const toks = text.split(/\s+/).filter(Boolean);
  const a = toks.map(norm);
  const b = words.map((w) => norm(w.word));
  const n = a.length;
  const m = b.length;
  // len[i][j] = số từ khớp nhiều nhất của a[i..] với b[j..]
  const len = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      len[i][j] = a[i] && a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
    }
  }
  const match: number[] = new Array(n).fill(-1);
  for (let i = 0, j = 0; i < n && j < m; ) {
    if (a[i] && a[i] === b[j]) match[i++] = j++;
    else if (len[i + 1][j] >= len[i][j + 1]) i++;
    else j++;
  }
  const lastMatch = match.reduce((x, k) => Math.max(x, k), -1);
  if (lastMatch < 0) return { words: [], used: 0 };

  const out: Word[] = [];
  let prev = -Infinity;
  for (let i = 0; i < n; i++) {
    const k = match[i];
    if (k >= 0) {
      const t = Math.max(words[k].start, prev);
      // Mốc hết segment sát lúc dứt lời hơn mốc hết từ (Whisper kéo từ cuối câu qua cả khoảng lặng) → lấy mốc sớm hơn
      const e = segEnd > t ? Math.min(words[k].end, segEnd) : words[k].end;
      out.push(Number.isFinite(e) && e > t ? [t, toks[i], e] : [t, toks[i]]);
      prev = t;
      continue;
    }
    // Cụm từ không khớp [i..r) nằm giữa 2 từ khớp
    let r = i;
    while (r < n && match[r] < 0) r++;
    const jl = i > 0 ? match[i - 1] : -1;
    const jr = r < n ? match[r] : m;
    const free = words.slice(jl + 1, jr).filter((w) => w.start >= segStart - 0.2 && w.start < segEnd);
    const left = free[0]?.start ?? (jl >= 0 ? (words[jl].end ?? words[jl].start) : Math.min(segStart, words[jr]?.start ?? segStart));
    const right = Math.max(left, jr < m ? words[jr].start : segEnd);
    for (let x = i; x < r; x++) {
      const t = Math.max(prev, left + ((right - left) * (x - i)) / (r - i));
      out.push([t, toks[x]]);
      prev = t;
    }
    i = r - 1;
  }
  return { words: out, used: lastMatch + 1 };
}

/** Khoảng lặng trong audio: [bắt đầu lặng, có tiếng trở lại] (giây) */
export type Silence = [start: number, end: number];

const ONSET_PAD = 0.05; // phát sớm hơn lúc có tiếng một chút, khỏi cụt phụ âm đầu
const LATE_MAX = 0.6; // từ báo trễ hơn lúc có tiếng tới mức này vẫn coi là chính từ đó
const EDGE = 0.15; // tiếng còn nghe được trước khoảng lặng ngắn hơn thế này → từ thật ra nằm sau khoảng lặng
const TAIL_SIL_MIN = 0.3; // chỉ cắt cuối từ ở khoảng lặng đủ dài (khoảng ngắn hơn có thể chỉ là phụ âm tắc)
const TAIL_PAD = 0.08; // giữ chút đuôi sau lúc hết tiếng (âm cuối nhỏ dần dưới ngưỡng -35 dB)

/**
 * Mốc từ của Whisper hay lệch 0,2–0,8 giây quanh chỗ ngừng → canh theo khoảng lặng thật của audio:
 * - Từ bắt đầu TRONG khoảng lặng → dời tới lúc có tiếng.
 * - Từ bắt đầu SAU lúc có tiếng, từ trước đó nói xong trước khoảng lặng → tiếng đó chính là từ này, kéo mốc về.
 * - Từ cuối trước khoảng lặng kéo dài vào / qua khoảng lặng → cắt cuối từ về lúc hết tiếng.
 */
export function snapToSilences(segs: Segment[], silences: Silence[]): Segment[] {
  const out = segs.map((s) => (s.words ? { ...s, words: s.words.map((w): Word => [...w]) } : { ...s }));
  const flat = out.flatMap((s) => s.words ?? []);
  let i = 0;
  for (const [a, b] of silences) {
    while (i < flat.length && flat[i][0] < a - EDGE) i++;
    const w = flat[i];
    if (!w) break;
    const onset = Math.max(a, b - ONSET_PAD);
    const end = w[2] ?? flat[i + 1]?.[0] ?? Infinity;
    const early = w[0] < onset && end > b + ONSET_PAD;
    const late = w[0] > onset && w[0] - b <= LATE_MAX;
    // Whisper đôi khi trả 2 từ chồng giờ nhau → không dời vượt qua từ kế tiếp
    if ((early || late) && onset <= (flat[i + 1]?.[0] ?? Infinity)) w[0] = onset;
  }
  // Cuối từ: từ nói ngay trước khoảng lặng mà Whisper kéo dài vào trong / qua khoảng lặng → cắt về lúc hết tiếng
  let k = 0;
  for (const [a, b] of silences) {
    if (b - a < TAIL_SIL_MIN) continue;
    while (k + 1 < flat.length && flat[k + 1][0] < a - EDGE) k++;
    const w = flat[k];
    if (!w || w[0] >= a - EDGE) continue;
    const nextStart = flat[k + 1]?.[0] ?? Infinity;
    if (nextStart < a) continue; // từ kế tiếp nằm trước khoảng lặng → không phải từ cuối trước khoảng lặng
    const end = w[2] ?? nextStart;
    const cutTo = a + TAIL_PAD;
    if (end > cutTo + 0.05 && cutTo > w[0] + 0.05) w[2] = cutTo;
  }
  for (const s of out) {
    if (!s.words?.length) continue;
    s.start = s.words[0][0];
    const last = s.words[s.words.length - 1];
    // Segment kết thúc theo từ cuối (đã cắt) nếu từ cuối có mốc hết — khỏi kéo câu qua khoảng lặng
    s.end = Math.max(s.start + 0.1, last[2] !== undefined ? Math.min(s.end, Math.max(last[2], last[0] + 0.1)) : s.end);
  }
  return out.map((s, k) => (out[k + 1] && s.end > out[k + 1].start ? { ...s, end: Math.max(s.start, out[k + 1].start) } : s));
}

/** Đọc kết quả lọc `silencedetect` của ffmpeg (stderr) */
export function parseSilences(stderr: string): Silence[] {
  const out: Silence[] = [];
  let start: number | null = null;
  for (const m of stderr.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (m[1] === "start") start = Math.max(0, Number(m[2]));
    else if (start !== null) {
      out.push([start, Number(m[2])]);
      start = null;
    }
  }
  return out;
}

const GAP_MIN = 6; // giây không có chữ
const GAP_SOUND_MIN = 3; // …mà trong đó có tiếng ít nhất chừng này
const GAP_TAIL_MIN = 20; // cuối bài thường là nhạc kết / lời chào kèm địa chỉ web (đã lọc có chủ ý) → chỉ xét khi sót dài
const GAP_MAX_COUNT = 8; // video nhiều nhạc → chỉ thử vài đoạn dài nhất, khỏi tốn hạn mức

/**
 * Khoảng audio có tiếng mà không có chữ — Whisper đôi khi bỏ sót phần còn lại của cửa sổ 30 giây (hay gặp sau nhạc hiệu).
 * Tính theo lúc hết từ cuối / bắt đầu từ đầu, vì mốc segment có thể kéo dài qua cả đoạn sót. Nhạc cũng là "có tiếng" → người gọi lọc.
 */
export function findGaps(segs: Segment[], silences: Silence[], duration: number): [start: number, end: number][] {
  const gaps: [number, number][] = [];
  let at = 0;
  const visit = (start: number, min = GAP_MIN) => {
    if (start - at >= min) {
      const quiet = silences.reduce((n, [a, b]) => n + Math.max(0, Math.min(b, start) - Math.max(a, at)), 0);
      if (start - at - quiet >= GAP_SOUND_MIN) gaps.push([at, start]);
    }
  };
  for (const s of segs) {
    const last = s.words?.[s.words.length - 1];
    visit(s.words?.[0]?.[0] ?? s.start);
    at = Math.max(at, last ? (last[2] ?? s.end) : s.end);
  }
  visit(duration, GAP_TAIL_MIN);
  return gaps
    .sort((x, y) => y[1] - y[0] - (x[1] - x[0]))
    .slice(0, GAP_MAX_COUNT)
    .sort((x, y) => x[0] - y[0]);
}

/** Whisper hay chép thêm "Vielen Dank." vào phần đệm sau khi audio đã hết → bỏ câu bắt đầu ở sau điểm hết audio. Không biết thời lượng (0) → giữ nguyên */
export const dropPastEnd = (segs: Segment[], duration: number): Segment[] => (duration > 0 ? segs.filter((s) => s.start < duration) : segs);

const SUSPECT_MAX = 12; // số câu nghe kiểm tra tối đa mỗi bài

/**
 * Câu nghi bịa trên nền nhạc / tiếng động: câu ngắn nằm sát một khoảng trống dài, hoặc câu đứng một mình giữa hai khoảng trống.
 * Trả về chỉ số dòng, nghi nhất (khoảng trống dài nhất) trước.
 */
export function findSuspects(segs: Segment[], duration: number): number[] {
  const from = (s: Segment) => s.words?.[0]?.[0] ?? s.start;
  const to = (s: Segment) => s.words?.at(-1)?.[2] ?? s.end;
  return segs
    .map((s, i) => {
      const before = from(s) - (i ? to(segs[i - 1]) : 0);
      const after = (segs[i + 1] ? from(segs[i + 1]) : duration) - to(s);
      const n = s.text.split(/\s+/).filter(Boolean).length;
      return { i, gap: Math.max(before, after), suspect: (n <= 4 && Math.max(before, after) >= 3) || (n <= 12 && Math.min(before, after) >= 4) };
    })
    .filter((x) => x.suspect)
    .sort((x, y) => y.gap - x.gap)
    .slice(0, SUSPECT_MAX)
    .map((x) => x.i);
}

const FILL_MIN_WORDS = 4; // ít từ hơn → nhiều khả năng là câu bịa trên nền nhạc ("Vielen Dank.")

/** Ghép câu nghe lại được của 1 khoảng trống vào bài; kết quả quá ít chữ hoặc nằm ngoài khoảng trống → bỏ. */
export function insertGap(segs: Segment[], [from, to]: [number, number], found: Segment[]): Segment[] {
  const fill = found.filter((s) => s.text && s.start >= from - 0.5 && s.start < to - 0.4);
  if (fill.reduce((n, s) => n + s.text.split(/\s+/).length, 0) < FILL_MIN_WORDS) return segs;
  const before = segs.filter((s) => s.start < fill[0].start).map((s) => (s.end > fill[0].start ? { ...s, end: fill[0].start } : s));
  const after = segs.filter((s) => s.start >= fill[0].start);
  return [...before, ...fill.map((s) => ({ ...s, end: Math.max(s.start + 0.1, Math.min(s.end, to)) })), ...after];
}

/** Độ dài tối đa hợp lý của 1 từ (giây), kể cả nói chậm — dài hơn là Whisper đã nuốt nhạc / khoảng lặng vào từ */
export const maxWordDur = (w: string) => Math.max(1, 0.4 + 0.18 * norm(w).length);

/**
 * Từ dài bất thường (vd "habe." 6 giây vì có nhạc nền, không bắt được khoảng lặng) → thu về độ dài hợp lý.
 * Lời nói thật nằm ở phía sát từ bên cạnh hơn: khoảng trống phía trước ngắn hơn → giữ đầu, cắt cuối; ngược lại giữ cuối.
 */
export function clampLongWords(segs: Segment[]): Segment[] {
  const out = segs.map((s) => (s.words ? { ...s, words: s.words.map((w): Word => [...w]) } : { ...s }));
  const flat = out.flatMap((s) => s.words ?? []);
  flat.forEach((w, i) => {
    const [t, word, e] = w;
    if (e === undefined) return;
    const max = maxWordDur(word);
    if (e - t <= max) return;
    const prev = flat[i - 1];
    const before = prev ? t - (prev[2] ?? prev[0]) : Infinity;
    const after = flat[i + 1] ? flat[i + 1][0] - e : Infinity;
    if (before <= after) w[2] = t + max;
    else w[0] = e - max;
  });
  for (const s of out) {
    if (!s.words?.length) continue;
    s.start = s.words[0][0];
    const last = s.words[s.words.length - 1];
    if (last[2] !== undefined) s.end = Math.max(s.start + 0.1, Math.min(s.end, Math.max(last[2], last[0] + 0.1)));
  }
  return out;
}

/**
 * Chia audio dài thành các khúc ≤ maxSec, cắt ở khoảng lặng gần điểm chia đều nhất (khỏi cắt giữa từ → mất / sai chữ ở chỗ nối).
 * Không tìm được khoảng lặng thích hợp → cắt ở điểm chia đều như cũ. Thuần tính toán.
 */
export function planChunksAtSilences(duration: number, maxSec: number, silences: Silence[]): { start: number; length: number }[] {
  if (duration <= maxSec) return [{ start: 0, length: duration }];
  const plan = (n: number) => {
    const cuts: number[] = [0];
    for (let k = 1; k < n; k++) {
      const prev = cuts[cuts.length - 1];
      const target = prev + (duration - prev) / (n - k + 1);
      const lo = Math.max(prev + maxSec * 0.5, target - maxSec * 0.08);
      const hi = Math.min(prev + maxSec - 1, target + maxSec * 0.08);
      let best: number | null = null;
      let bestScore = -Infinity;
      for (const [a, b] of silences) {
        const mid = (a + b) / 2;
        if (b - a < 0.3 || mid < lo || mid > hi) continue;
        // Ưu tiên khoảng lặng dài (chỗ ngắt câu), rồi tới gần điểm chia đều
        const score = Math.min(b - a, 1.5) - Math.abs(mid - target) / 120;
        if (score > bestScore) [best, bestScore] = [mid, score];
      }
      cuts.push(best ?? Math.min(target, prev + maxSec));
    }
    return cuts.map((c, i) => ({ start: c, length: (cuts[i + 1] ?? duration) - c }));
  };
  // Ít khúc nhất có thể (đỡ tốn lượt gọi); dời điểm cắt làm khúc cuối vượt maxSec → thêm 1 khúc
  const n = Math.ceil(duration / maxSec);
  for (const m of [n, n + 1]) {
    const p = plan(m);
    if (p.every((c) => c.length > 0 && c.length <= maxSec)) return p;
  }
  const len = duration / (n + 1);
  return Array.from({ length: n + 1 }, (_, i) => ({ start: i * len, length: i === n ? duration - i * len : len }));
}
