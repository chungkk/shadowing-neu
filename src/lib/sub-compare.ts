import type { Segment, Word } from "./subtitles";

/**
 * So chữ Whisper nghe được với một bản phụ đề khác của cùng audio (bản tự động YouTube, bản kênh đăng, file tải lên)
 * → tìm chỗ hai bên nghe khác nhau, và thay chữ tại đúng chỗ đó. Thuần tính toán → test: npm run test:compare
 */

export type Tok = { w: string; n: string; t: number };
/** Chỗ khác nhau: từ thứ [from, to) của Whisper ↔ `alt` của bản tham khảo */
export type Conflict = { from: number; to: number; heard: string[]; alt: string[]; time: number };

export const norm = (w: string) => w.toLowerCase().replace(/ß/g, "ss").replace(/[^\p{L}\p{N}]/gu, "");
export const wordsOf = (s: Segment): Word[] => {
  if (s.words?.length) return s.words;
  const ws = s.text.split(/\s+/).filter(Boolean);
  const step = (s.end - s.start) / Math.max(1, ws.length);
  return ws.map((w, i): Word => [s.start + i * step, w]);
};
export const toks = (segs: Segment[]): Tok[] => segs.flatMap((s) => wordsOf(s).map(([t, w]) => ({ w, n: norm(w), t })));

/** 0 = giống hệt, 1 = khác hẳn */
export function distance(a: string, b: string): number {
  if (a === b) return 0;
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length] / Math.max(1, a.length, b.length);
}

export const BAND = 8; // giây: từ của hai bản lệch giờ nhau quá chừng này thì không thể là một
const GAP = 0.7;
const MAX_WORDS = 6; // khác nhau dài hơn → hai bản nói chuyện khác (đoạn sót, nhiều người nói chồng) → không đụng

/** Căn hai dãy từ theo chữ + giờ; trả về các cặp đã ghép (cùng chữ hoặc thay nhau) */
export function pairUp(a: Tok[], b: Tok[], band = BAND): [number, number][] {
  const n = a.length;
  const lo = new Int32Array(n + 1);
  const hi = new Int32Array(n + 1);
  for (let i = 0, l = 0, h = 0; i <= n; i++) {
    const t = a[Math.min(i, n - 1)].t;
    while (l < b.length && b[l].t < t - band) l++;
    while (h < b.length && b[h].t <= t + band) h++;
    lo[i] = i ? l : 0;
    hi[i] = i === n ? b.length : Math.max(h, l);
  }
  const back: Uint8Array[] = [];
  let prev = new Float64Array(0);
  for (let i = 0; i <= n; i++) {
    const cost = new Float64Array(hi[i] - lo[i] + 1).fill(Infinity);
    const bt = new Uint8Array(cost.length);
    const at = (j: number) => (i && j >= lo[i - 1] && j <= hi[i - 1] ? prev[j - lo[i - 1]] : Infinity);
    for (let j = lo[i]; j <= hi[i]; j++) {
      const k = j - lo[i];
      if (!i && !j) {
        cost[k] = 0;
        continue;
      }
      const x = i ? a[i - 1].n : "";
      const y = j ? b[j - 1].n : "";
      const sub = i && j && Math.abs(a[i - 1].t - b[j - 1].t) <= band ? at(j - 1) + (x === y ? 0 : 0.5 + 0.7 * distance(x, y)) : Infinity;
      const del = at(j) + GAP;
      const ins = k ? cost[k - 1] + GAP : Infinity;
      cost[k] = Math.min(sub, del, ins);
      bt[k] = cost[k] === sub ? 1 : cost[k] === del ? 2 : 3;
    }
    back.push(bt);
    prev = cost;
  }
  const pairs: [number, number][] = [];
  if (!Number.isFinite(prev[b.length - lo[n]])) return pairs;
  for (let i = n, j = b.length; i || j; ) {
    const m = back[i][j - lo[i]];
    if (m === 1) pairs.push([--i, --j]);
    else if (m === 2) i--;
    else j--;
  }
  return pairs.reverse();
}

export const HUM = /^(äh+m*|h?mm*h?m*|eh|öh|ah|oh|hui|hey|i+h*|ei+)$/;
export const joined = (ws: string[]) => ws.map(norm).join("");
// Khác cách viết chứ không khác lời: số ("3" ↔ "drei"; nghe lệch số thì không đoán được), nói gọn ("hab" ↔ "habe",
// "gibt's" ↔ "gibt es", "'n" ↔ "ein"), viết tắt ("z.B." ↔ "zum Beispiel")
const SHORT = /['’]|^\p{L}{1,2}\.\p{L}|^(ml|km|kg|cm|usw|bzw|ca)\.?$/u;
export const styleOnly = (a: string[], b: string[]) =>
  /\d/.test(a.join("") + b.join("")) ||
  [...a, ...b].some((w) => SHORT.test(w)) ||
  (a.length === b.length && a.every((w, i) => norm(w) === norm(b[i]) || norm(w) === `${norm(b[i])}e` || norm(b[i]) === `${norm(w)}e`));

/** Chỗ hai bản nghe khác nhau. `match` = tỉ lệ từ khớp (thấp → hai bản không cùng audio / ngôn ngữ, đừng dùng) */
export function findConflicts(whisper: Segment[], ref: Segment[], maxWords = MAX_WORDS): { conflicts: Conflict[]; match: number } {
  const a = toks(whisper);
  const b = toks(ref).filter((t) => t.n);
  if (!a.length || !b.length) return { conflicts: [], match: 0 };
  const pairs = pairUp(a, b);
  const same = pairs.filter(([i, j]) => a[i].n === b[j].n);
  const conflicts: Conflict[] = [];
  let pi = -1;
  let pj = -1;
  for (const [i, j] of [...same, [a.length, b.length] as [number, number]]) {
    const x = a.slice(pi + 1, i);
    const y = b.slice(pj + 1, j);
    const from = pi + 1;
    pi = i;
    pj = j;
    if (!x.length || !y.length || x.length > maxWords || y.length > maxWords) continue;
    // Tiếng đệm chỉ một bên ghi lại ("Transferrin äh") → bỏ khỏi hai đầu
    while (y.length && HUM.test(y[0].n)) y.shift();
    while (y.length && HUM.test(y[y.length - 1].n)) y.pop();
    const heard = x.map((t) => t.w);
    const alt = y.map((t) => t.w);
    if (!alt.length || heard.every((w) => HUM.test(norm(w)))) continue;
    if (joined(heard) === joined(alt) || styleOnly(heard, alt)) continue; // "Vitamin-D" ↔ "Vitamin D"
    conflicts.push({ from, to: from + heard.length, heard, alt, time: x[0].t });
  }
  return { conflicts, match: same.length / Math.min(a.length, b.length) };
}

const LIKE = 0.5;
/** Hai bên nghe na ná nhau (tên viết sai, nghe lệch một âm) — khác hẳn nghĩa là một bên diễn đạt lại */
export const soundsLike = (c: Conflict) => distance(joined(c.heard), joined(c.alt)) <= LIKE;

/** Whisper viết cụt: cả chỗ đó là phần đầu của chữ bên kia ("Repr" ↔ "Repräsentantenhaus") */
export function isCut(c: Conflict): boolean {
  const a = joined(c.heard);
  const b = joined(c.alt);
  // "hab" ↔ "habe", "ein" ↔ "einen": nói gọn / khác đuôi, không phải cụt
  return b.length >= a.length + 3 && b.startsWith(a) && c.heard.length === 1 && c.alt.length <= 2;
}

/** Chỗ nào lượt nghe thứ hai của Whisper nghe giống bản tham khảo → chữ sẽ dùng (ưu tiên cách viết của Whisper: có hoa / thường) */
export function votes(whisper: Segment[], conflicts: Conflict[], again: Segment[]): Map<Conflict, string[]> {
  const out = new Map<Conflict, string[]>();
  const other = findConflicts(whisper, again).conflicts;
  for (const c of conflicts) {
    const near = other.filter((x) => x.from < c.to && x.to > c.from);
    // Lượt hai khác ở chỗ rộng hơn chỗ đang xét → không so được
    if (!near.length || near.some((o) => o.from < c.from || o.to > c.to)) continue;
    // Cả chỗ đó theo lượt hai: từ nào lượt hai nghe giống lượt đầu thì lấy của lượt đầu
    const words: string[] = [];
    for (let i = c.from; i < c.to; ) {
      const o = near.find((x) => x.from === i);
      words.push(...(o ? o.alt : [c.heard[i - c.from]]));
      i = o ? o.to : i + 1;
    }
    const heard = joined(c.heard);
    const alt = joined(c.alt);
    const second = joined(words);
    if (second === alt) out.set(c, words);
    // Gần giống ("Pikse" ↔ "Piks") và xa hẳn chữ cũ → theo bản tham khảo
    else if (distance(second, alt) <= 0.2 && distance(second, heard) > distance(second, alt) + 0.1) out.set(c, c.alt);
  }
  return out;
}

/**
 * Chỗ hai lượt nghe của Whisper ra hai chữ khác nhau (Whisper không chắc) mà lượt hai nghe gần bản tham khảo hơn gần lượt đầu:
 * "schön im Trag. Gibt es" / "Schön in Krag, dürft ihr" ↔ "Schönen guten Tag. Darf ich". Chưa đủ để tự sửa, phải có AI chọn cùng.
 * Các chỗ khác nhau chồng lên nhau được xét chung cả cụm.
 */
export function leaning(whisper: Segment[], conflicts: Conflict[], again: Segment[]): Set<Conflict> {
  const out = new Set<Conflict>();
  const words = toks(whisper).map((t) => t.w);
  const fill = (list: Conflict[], from: number, to: number) => {
    const ws: string[] = [];
    for (let i = from; i < to; ) {
      const c = list.find((x) => x.from === i);
      ws.push(...(c ? c.alt : [words[i]]));
      i = c ? c.to : i + 1;
    }
    return joined(ws);
  };
  for (const o of findConflicts(whisper, again, MAX_WORDS * 2).conflicts) {
    const near = conflicts.filter((c) => o.from < c.to && o.to > c.from);
    if (!near.length) continue;
    const from = Math.min(o.from, near[0].from);
    const to = Math.max(o.to, near[near.length - 1].to);
    const second = fill([o], from, to);
    const toRef = distance(second, fill(near, from, to));
    if (toRef <= LIKE && toRef < distance(second, joined(words.slice(from, to)))) for (const c of near) out.add(c);
  }
  return out;
}

const TAIL = /[.,!?…:;"»“”')]+$/;
const HEAD = /^[„"»«“'(]+/;
/** Chữ để hiện cho admin: bỏ dấu câu hai đầu */
export const bare = (ws: string[]) => ws.join(" ").replace(TAIL, "").replace(HEAD, "");
const upper = (w: string) => w.replace(/\p{L}/u, (c) => c.toUpperCase());

/** Những chỗ nằm gọn trong một dòng: `applyChoices` chỉ thay được ở đó */
export function withinLine(segs: Segment[], conflicts: Conflict[]): Set<Conflict> {
  let k = 0;
  const ends = segs.map((s) => (k += wordsOf(s).length));
  return new Set(conflicts.filter((c) => !ends.some((e) => e > c.from && e < c.to)));
}

/** Thay chữ ở các chỗ đã chọn; dấu câu, dòng và khoảng giờ của Whisper giữ nguyên */
export function applyChoices(segs: Segment[], picks: { conflict: Conflict; text: string[] }[]): Segment[] {
  const byFrom = new Map(picks.map((p) => [p.conflict.from, p]));
  let k = 0;
  let prevEnds = true;
  const out: Segment[] = [];
  for (const s of segs) {
    const ws = wordsOf(s);
    const base = k;
    k += ws.length;
    const next: Word[] = [];
    for (let i = 0; i < ws.length; ) {
      const p = byFrom.get(base + i);
      const len = p ? p.conflict.to - p.conflict.from : 0;
      // Chỗ khác nhau vắt qua hai dòng → giữ nguyên, khỏi phải đoán chữ nào thuộc dòng nào
      if (!p || !p.text.length || i + len > ws.length) next.push(ws[i++]);
      else {
        const old = ws.slice(i, i + len);
        const start = old[0][0];
        const last = old[len - 1];
        const end = last[2] ?? ws[i + len]?.[0] ?? s.end;
        const text = bare(p.text).split(" ").filter(Boolean); // dấu câu ở giữa giữ lại ("guten Tag. Darf ich")
        text[0] = (old[0][1].match(HEAD)?.[0] ?? "") + (prevEnds ? upper(text[0]) : text[0]);
        text[text.length - 1] += last[1].match(TAIL)?.[0] ?? "";
        const total = text.reduce((n, w) => n + w.length + 1, 0);
        let at = start;
        for (const w of text) {
          const to = at + ((end - start) * (w.length + 1)) / total;
          next.push(last[2] === undefined ? [at, w] : [at, w, to]);
          at = to;
        }
        i += len;
      }
      prevEnds = /[.!?…]["»“”']?$/.test(next[next.length - 1][1]);
    }
    out.push(s.words?.length ? { ...s, words: next, text: next.map((w) => w[1]).join(" ") } : { ...s, text: next.map((w) => w[1]).join(" ") });
  }
  return out;
}

/** Admin bấm dùng chữ của bản kia cho một chỗ nghi ngờ: thay ở dòng chứa giờ đó. Không còn thấy chữ cũ (đã sửa tay) → null */
export function swapText(segs: Segment[], time: number, heard: string, now: string): Segment[] | null {
  const near = segs
    .map((s, i) => ({ i, d: time < s.start ? s.start - time : Math.max(0, time - s.end) }))
    .filter(({ i, d }) => d <= 2 && ` ${segs[i].text} `.includes(heard))
    .sort((a, b) => a.d - b.d)[0];
  if (!near) return null;
  return segs.map((s, i) => (i === near.i ? { start: s.start, end: s.end, text: s.text.replace(heard, () => now) } : s));
}
