import type { Segment, Word } from "./subtitles";
import type { RawWord } from "./word-align";

/**
 * Đoạn Whisper bị cụt chữ. Groq tự chia audio dài thành các phần đều nhau; ở chỗ nối (1/4, 1/2, 3/4 bài…) 10–25 giây chữ trả về
 * mất hết dấu câu và mất phần chữ từ ä / ö / ü / ß trở đi ("möchtest" → "m", "Präsident" → "Pr", "über" → mất hẳn).
 * Cách sửa: nghe lại riêng đoạn đó rồi ghép vào theo các từ còn đúng ở hai bên. Thuần tính toán → test: npm run test:align
 */
const MIN_WORDS = 12; // ngắn hơn: có thể chỉ là một dòng giữa câu, không có dấu câu là bình thường
const MIN_LINE = 8; // …và có ít nhất một dòng dài thế này (vài dòng tiêu đề ngắn liền nhau vốn không có dấu câu)
const MIN_PUNCTUATED = 0.4; // cả bài vốn không có dấu câu → không kết luận được
const CONTEXT = 6; // số từ hai bên dùng để tìm chỗ ghép
const MIN_KEPT = 0.8; // phần chữ còn sót phải có lại gần đủ trong bản nghe lại

/** Chỉ còn chữ không dấu và số: chỗ nối của Groq bỏ cả dấu câu lẫn gạch nối */
const bare = (text: string) => /^[A-Za-z0-9'\s]*$/.test(text);
const count = (text: string) => text.split(/\s+/).filter(Boolean).length;
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** Từ theo cách Groq cắt: chỉ còn a–z, 0–9 */
const ascii = (text: string) => text.toLowerCase().match(/[a-z0-9]+/g) ?? [];

/** Phần còn lại của một từ khi bị cụt: bỏ dấu câu, gạch nối; mất từ ä / ö / ü / ß trở đi ("müssen" → "m", "weißt" → "wei", "über" → "") */
const cutForm = (w: string) => w.replace(/[\p{P}\p{S}\s]/gu, "").match(/^[A-Za-z0-9]*/)![0].toLowerCase();

/**
 * Groq chỉ làm cụt chữ theo DÒNG, còn danh sách TỪNG TỪ vẫn đủ chữ và dấu câu → dòng không có dấu câu / umlaut mà khớp chính xác
 * với một dãy từ liền nhau (sau khi cắt cụt dãy đó y như Groq) thì lấy lại chữ từ dãy từ. Không khớp → để nguyên (repairCutText nghe lại).
 */
export function restoreFromWords<T extends { start: number; end: number; text: string }>(segs: T[], words: RawWord[]): T[] {
  const forms = words.map((w) => cutForm(w.word));
  let used = 0; // mỗi từ chỉ dùng cho một dòng
  return segs.map((s) => {
    if (!bare(s.text)) return s;
    const want = cutForm(s.text);
    if (!want) return s;
    for (let i = used; i < words.length && words[i].start < s.end + 1; i++) {
      if (words[i].start < s.start - 1 || !forms[i] || !want.startsWith(forms[i])) continue;
      let got = "";
      let j = i;
      while (j < words.length && got.length < want.length && want.startsWith(got + forms[j])) got += forms[j++];
      if (got !== want) continue;
      // Từ mất hẳn ("über") ở đầu / cuối dòng
      let from = i;
      while (from > used && !forms[from - 1] && words[from - 1].start >= s.start - 0.3) from--;
      while (j < words.length && !forms[j] && words[j].start < s.end) j++;
      used = j;
      return { ...s, text: words.slice(from, j).map((w) => w.word.trim()).join(" ") };
    }
    return s;
  });
}

const LOOP_MIN = 5;
/** Từ không ai nói lặp nhiều lần liền → chắc chắn là kẹt; từ khác ("ganz ganz ganz…", "ja ja ja…") có thể là lời thật → giữ lại một từ */
const NEVER_LOOPED = /^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|und|oder|zu|in|im|an|am|von|mit|für|auf|ist|sich)$/i;

/** Whisper bị kẹt trên nền nhạc: "Die Die Die Die Die Entschuldigung…" → bỏ chuỗi lặp, giữ phần còn lại (từ có thể nói lặp thật thì rút còn một); bỏ cả các dòng sát bên chỉ có đúng từ đó */
export function dropLoops<T extends { text: string }>(segs: T[]): T[] {
  const drop = new Set<number>();
  const out = segs.map((s, i) => {
    const toks = s.text.split(/\s+/).filter(Boolean);
    const keep: string[] = [];
    for (let a = 0; a < toks.length; ) {
      let b = a + 1;
      // Có dấu câu ở giữa ("nein, nein, nein") là người nói lặp thật
      while (b < toks.length && toks[b].toLowerCase() === toks[a].toLowerCase() && /^\p{L}+$/u.test(toks[a])) b++;
      if (b - a < LOOP_MIN) keep.push(...toks.slice(a, b));
      else if (!NEVER_LOOPED.test(toks[a])) keep.push(toks[a]);
      else {
        const only = (k: number) => !!segs[k] && norm(segs[k].text) === norm(toks[a]);
        for (let k = i - 1; only(k); k--) drop.add(k);
        for (let k = i + 1; only(k); k++) drop.add(k);
      }
      a = b;
    }
    if (!keep.length) drop.add(i);
    return keep.length === toks.length ? s : { ...s, text: keep.join(" ") };
  });
  return out.filter((_, i) => !drop.has(i));
}

/** Hết câu rồi viết thường: chỗ nối của Groq chép lặp lời hai bên ("Doch, doch. gefunden doch doch ich hatte arbeit"); bỏ qua viết tắt (z. B., bzw., Dr.) */
const ABBR = /(^|[^\p{L}])(bzw|usw|evtl|ggf|inkl|ca|etc|vgl|str|prof|dr|nr|hr|fr|st)$/iu;
const garbled = (text: string) => [...text.matchAll(/(?<=\p{L}{2})[.!?] (?=\p{Ll})/gu)].some((m) => !ABBR.test(text.slice(0, m.index)));

/** Các đoạn [dòng đầu, dòng cuối] nghi bị cụt chữ / lẫn chữ ở chỗ nối */
export function findCutRuns(segs: Segment[]): [from: number, to: number][] {
  if (segs.filter((s) => /[.,!?…]/.test(s.text)).length < segs.length * MIN_PUNCTUATED) return [];
  const runs: [number, number][] = [];
  for (let i = 0; i < segs.length; i++) {
    if (garbled(segs[i].text)) {
      runs.push([i, i]);
      continue;
    }
    if (!bare(segs[i].text)) continue;
    let j = i;
    while (j + 1 < segs.length && bare(segs[j + 1].text)) j++;
    const sizes = segs.slice(i, j + 1).map((s) => count(s.text));
    if (sizes.reduce((a, b) => a + b, 0) >= MIN_WORDS && Math.max(...sizes) >= MIN_LINE) runs.push([i, j]);
    i = j;
  }
  return runs;
}

/** Tỉ lệ từ của `old` xuất hiện lại đúng thứ tự trong `now` */
export function keptRatio(old: string, now: string): number {
  const a = ascii(old);
  const b = ascii(now);
  if (!a.length) return 1;
  let row = new Array<number>(b.length + 1).fill(0);
  for (const x of a) {
    const next = [0];
    for (let j = 0; j < b.length; j++) next.push(x === b[j] ? row[j] + 1 : Math.max(row[j + 1], next[j]));
    row = next;
  }
  return row[b.length] / a.length;
}

const wordsOf = (segs: Segment[]) => segs.flatMap((s) => s.words?.map((w) => w[1]) ?? s.text.split(/\s+/).filter(Boolean)).map(norm).filter(Boolean);

/**
 * Vị trí cắt trong `heard` ngay sau các từ `before` (hoặc ngay trước các từ `after`): chỗ khớp nhiều từ liền nhau nhất, gần `time` nhất.
 * Không khớp được từ 2 từ trở lên → cắt theo giờ.
 */
function cutPoint(heard: Word[], context: string[], time: number, side: "before" | "after"): number {
  const h = heard.map((w) => norm(w[1]));
  let best = -1;
  let bestScore = 0;
  for (let p = 0; p <= h.length; p++) {
    let n = 0;
    if (side === "before") while (n < context.length && p - 1 - n >= 0 && h[p - 1 - n] === context[context.length - 1 - n]) n++;
    else while (n < context.length && p + n < h.length && h[p + n] === context[n]) n++;
    if (n < Math.min(2, context.length) || !n) continue;
    const at = side === "before" ? (heard[p - 1][2] ?? heard[p - 1][0]) : heard[p][0];
    const score = n - Math.abs(at - time) / 2;
    if (Math.abs(at - time) <= 4 && (best < 0 || score > bestScore)) [best, bestScore] = [p, score];
  }
  if (best >= 0) return best;
  const p = heard.findIndex((w) => w[0] >= time - 0.2);
  return p < 0 ? heard.length : p;
}

/** Bản nghe lại có nguyên văn các dòng này → không cụt, chỉ là câu tình cờ không có dấu câu và umlaut */
export function heardSame(segs: Segment[], [from, to]: [number, number], found: Segment[]): boolean {
  return ` ${wordsOf(found).join(" ")} `.includes(` ${wordsOf(segs.slice(from, to + 1)).join(" ")} `);
}

/**
 * Bản nghe lại ngắn, ít ngữ cảnh nên đôi khi nghe sai từ mà bản cũ đang đúng ("Barbara" → "Barber"). Chỗ hai bản khác nhau mà bản mới
 * không có umlaut / gạch nối thì bản cũ không thể bị cụt ở đó → lấy lại từ cũ, dấu câu và giờ của bản mới.
 */
export function keepOldWords(oldText: string, body: Word[]): Word[] {
  const old = oldText.split(/\s+/).filter(Boolean);
  const a = old.map(norm);
  const b = body.map((w) => norm(w[1]));
  const len = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) len[i][j] = a[i] === b[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
  const out: Word[] = [];
  const plain = (w: string) => /^[A-Za-z]+$/.test(w.replace(/^[»«„“”"'(]+|[.,!?…:;»«“”"')]+$/g, ""));
  const gap = (i0: number, i1: number, j0: number, j1: number) => {
    const o = old.slice(i0, i1);
    const n = body.slice(j0, j1);
    // Chỗ nối cuối đoạn hay lẫn từ của câu sau; từ cũ là phần đầu của từ mới thì chính nó bị cụt; chỉ khác cách viết liền / rời → theo bản mới
    const cut = o.length === n.length && o.some((w, k) => b[j0 + k].startsWith(norm(w)));
    if (i1 === a.length || cut || a.slice(i0, i1).join("") === b.slice(j0, j1).join("")) return void out.push(...n);
    if (!o.length || !n.length || Math.abs(o.length - n.length) > 1 || !n.every((w) => plain(w[1])) || !o.every((w) => /^[A-Za-z]{3,}$/.test(w))) return void out.push(...n);
    const from = n[0][0];
    const last = n[n.length - 1];
    const to = last[2] ?? last[0];
    const head = n[0][1].match(/^[^A-Za-z]*/)![0];
    o.forEach((w, k) => {
      const same = o.length === n.length ? n[k] : undefined;
      const tail = same ? same[1].match(/[^A-Za-z]*$/)![0] : k === o.length - 1 ? last[1].match(/[^A-Za-z]*$/)![0] : "";
      const text = (k ? "" : head) + w + tail;
      const at = (x: number) => from + ((to - from) * x) / o.length;
      out.push(same ? (same[2] === undefined ? [same[0], text] : [same[0], text, same[2]]) : [at(k), text, at(k + 1)]);
    });
  };
  let i = 0;
  let j = 0;
  let i0 = 0;
  let j0 = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      gap(i0, i, j0, j);
      out.push(body[j]);
      i0 = ++i;
      j0 = ++j;
    } else if (len[i + 1][j] >= len[i][j + 1]) i++;
    else j++;
  }
  gap(i0, a.length, j0, b.length);
  return out;
}

/** Chuỗi từ → các dòng, ngắt ở cuối câu; giờ tăng dần và nằm trong [lo, hi] */
export function toLines(body: Word[], lo: number, hi: number): Segment[] {
  const out: Segment[] = [];
  let cur: Word[] = [];
  let prev = lo;
  const flush = () => {
    if (!cur.length) return;
    const last = cur[cur.length - 1];
    out.push({ start: cur[0][0], end: Math.max(cur[0][0] + 0.1, last[2] ?? last[0]), text: cur.map((w) => w[1]).join(" "), words: cur });
    cur = [];
  };
  for (const [t, w, e] of body) {
    const start = Math.min(hi, Math.max(prev, t));
    cur.push(e === undefined ? [start, w] : [start, w, Math.min(hi, Math.max(start, e))]);
    prev = start;
    if (/[.!?…]["»“”']?$/.test(w) && !/^\d+\.$/.test(w)) flush();
  }
  flush();
  return out;
}

/** Thay các dòng cụt bằng chữ nghe lại (`found`: giờ tính theo cả bài, có giờ từng từ). Không đủ tin → null, giữ bản cũ. */
export function replaceCutRun(segs: Segment[], [from, to]: [number, number], found: Segment[]): Segment[] | null {
  const heard = found.flatMap((s) => s.words ?? []);
  if (!heard.length) return null;
  const old = segs.slice(from, to + 1);
  const a = from ? cutPoint(heard, wordsOf(segs.slice(Math.max(0, from - 3), from)).slice(-CONTEXT), old[0].start, "before") : 0;
  const b = to + 1 < segs.length ? cutPoint(heard, wordsOf(segs.slice(to + 1, to + 4)).slice(0, CONTEXT), segs[to + 1].start, "after") : heard.length;
  const body = heard.slice(a, b);
  const text = body.map((w) => w[1]).join(" ");
  const oldText = old.map((s) => s.text).join(" ");
  if (!body.length || (bare(text) && count(text) >= MIN_WORDS) || count(text) < count(oldText) * 0.9 || keptRatio(oldText, text) < MIN_KEPT) return null;

  const lo = segs[from - 1]?.words?.at(-1)?.[0] ?? segs[from - 1]?.start ?? 0;
  const hi = segs[to + 1]?.start ?? Infinity;
  return [...segs.slice(0, from), ...toLines(keepOldWords(oldText, body), lo, hi), ...segs.slice(to + 1)];
}
