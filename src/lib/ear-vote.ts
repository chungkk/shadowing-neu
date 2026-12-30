import type { Segment } from "./subtitles";
import { BAND, distance, HUM, joined, norm, pairUp, styleOnly, toks, wordsOf, type Conflict, type Tok } from "./sub-compare";

/**
 * Bỏ phiếu giữa nhiều "tai" cùng nghe một audio (phụ đề gốc của bài, Whisper, Nano, Gemini…).
 * Chữ của bài chỉ bị thay khi ≥ 2 tai khác nghe GIỐNG NHAU và đông hơn phe giữ chữ cũ; còn lại chỉ ghi "chưa chắc".
 * Thuần tính toán → test: npm run test:compare
 */
export type Ear = {
  name: string;
  segs: Segment[];
  band?: number; // giây: giờ của tai này có thể lệch tới chừng này (Gemini không trả giờ từng từ)
  weight?: number; // tai cùng họ với một tai khác (Whisper v3 + turbo) → dưới 1
};
export type Reading = { ear: string; words: string[] };
/** Chỗ từ [from, to) của bài mà ít nhất một tai nghe khác. from = to: các tai nghe thêm chữ bài không có */
export type Spot = { from: number; to: number; time: number; heard: string[]; readings: Reading[] };
export type Verdict = { spot: Spot; text: string[]; votes: number; against: number };

const MAX_WORDS = 14; // chỗ khác nhau dài hơn → tai đó mất dấu ở đây, không cho bỏ phiếu
const SAME = 0.12; // khác không quá chừng này = nghe như nhau (sai một chữ cái trong từ dài)
const MIN_MATCH = 0.5; // tai khớp ít hơn → nghe audio / ngôn ngữ khác, bỏ hẳn

const PAUSE = 4; // giây: bài bỏ trống lâu hơn chừng này (nhạc, đoạn tiếng Anh) → không tự chèn chữ vào đó
const EDGE = 2; // giây: tai có giờ từng từ → chỉ lấy các từ sát lời của bài, từ của đoạn bài bỏ trống không dính vào
const SOURCE = 0.998; // giống bài tới mức này trên cả nghìn từ → chính là bản bài lấy chữ, không phải một tai độc lập

/** Bỏ các từ cách mọi từ của bài quá `band` giây: bài bỏ qua cả đoạn (phỏng vấn tiếng Anh…) thì phép căn theo giờ không nối qua được */
function nearBase(base: Tok[], b: Tok[], band: number): Tok[] {
  let i = 0;
  return b.filter(({ t }) => {
    while (i < base.length - 1 && base[i + 1].t <= t) i++;
    return Math.abs(t - base[i].t) <= band || (i + 1 < base.length && base[i + 1].t - t <= band);
  });
}

const lean = (ws: string[]) => ws.filter((w) => norm(w) && !HUM.test(norm(w)));
export const key = (ws: string[]) => joined(lean(ws));

type Gap = { from: number; to: number; words: string[] };
type Heard = { ear: Ear; gaps: Gap[]; lost: [number, number][] };

/** Tỉ lệ từ của bài mà tai này nghe y hệt, và các chỗ khác nhau */
function hear(base: Tok[], ear: Ear): { heard: Heard; match: number } {
  const all = toks([...ear.segs].sort((x, y) => x.start - y.start)).filter((t) => t.n);
  // Giờ trong bản nghe phải tăng dần, không thì không căn được
  for (let i = 1; i < all.length; i++) all[i].t = Math.max(all[i].t, all[i - 1].t);
  const b = nearBase(base, all, (ear.band ?? BAND) > 10 ? ear.band! : EDGE);
  const heard: Heard = { ear, gaps: [], lost: [] };
  if (!b.length) return { heard, match: 0 };
  const same = pairUp(base, b, ear.band).filter(([i, j]) => base[i].n === b[j].n);
  let pi = -1;
  let pj = -1;
  for (const [i, j] of [...same, [base.length, b.length] as [number, number]]) {
    if (i > pi + 1 || j > pj + 1) {
      const words = b.slice(pj + 1, j).map((t) => t.w);
      const pause = i === pi + 1 && pi >= 0 && i < base.length && base[i].t - base[pi].t > PAUSE;
      if (pause || i - pi - 1 > MAX_WORDS || words.length > MAX_WORDS) heard.lost.push([pi + 1, i]);
      else heard.gaps.push({ from: pi + 1, to: i, words });
    }
    pi = i;
    pj = j;
  }
  return { heard, match: same.length / Math.min(base.length, b.length) };
}

const touch = (a: { from: number; to: number }, b: { from: number; to: number }) => a.from <= b.to && b.from <= a.to && (a.from < b.to && b.from < a.to ? true : a.from === a.to || b.from === b.to);

/** Mọi chỗ có tai nghe khác bài, kèm cách nghe của từng tai ở đúng chỗ đó */
export function findSpots(segs: Segment[], ears: Ear[]): { spots: Spot[]; match: Record<string, number> } {
  const base = toks(segs);
  const match: Record<string, number> = {};
  const all: Heard[] = [];
  for (const ear of ears) {
    const h = hear(base, ear);
    match[ear.name] = Math.round(h.match * 1000) / 1000;
    const source = base.length > 300 && h.match >= SOURCE;
    if (h.match >= MIN_MATCH && !source) all.push(h.heard);
  }
  // Gộp các chỗ chồng lên nhau của mọi tai → mép chỗ nào cũng là từ mà các tai đều nghe giống bài
  const areas: { from: number; to: number }[] = [];
  for (const g of all.flatMap((h) => h.gaps).sort((x, y) => x.from - y.from || x.to - y.to)) {
    const last = areas[areas.length - 1];
    if (last && touch(last, g)) last.to = Math.max(last.to, g.to);
    else areas.push({ from: g.from, to: g.to });
  }
  const spots = areas.map(({ from, to }): Spot => {
    const readings: Reading[] = [];
    for (const h of all) {
      if (h.lost.some(([a, b]) => a <= to && b >= from)) continue;
      const mine = h.gaps.filter((g) => g.from >= from && g.to <= to && touch({ from, to }, g));
      const words: string[] = [];
      let i = from;
      for (const g of mine) {
        for (; i < g.from; i++) words.push(base[i].w);
        words.push(...g.words);
        i = g.to;
      }
      for (; i < to; i++) words.push(base[i].w);
      readings.push({ ear: h.ear.name, words });
    }
    return { from, to, time: base[Math.min(from, base.length - 1)].t, heard: base.slice(from, to).map((t) => t.w), readings };
  });
  return { spots, match };
}

/** Đếm phiếu một chỗ. null = không có cách nghe nào khác bài đáng kể */
export function decide(spot: Spot, ears: Ear[]): (Verdict & { sure: boolean }) | null {
  const weight = new Map(ears.map((e) => [e.name, e.weight ?? 1]));
  const old = key(spot.heard);
  const keeps = (r: Reading) => key(r.words) === old || (!!spot.heard.length && !!r.words.length && styleOnly(spot.heard, r.words));
  const others = spot.readings.filter((r) => !keeps(r));
  const kept = spot.readings.filter(keeps).reduce((n, r) => n + weight.get(r.ear)!, 0);
  let best: Verdict | null = null;
  for (const r of others) {
    const k = key(r.words);
    if (!k) continue; // tai không nghe thấy gì: không đủ để xoá chữ của bài
    let votes = 0;
    let exact = 0;
    let against = 1 + kept;
    for (const o of others) {
      const ko = key(o.words);
      const toNew = distance(ko, k);
      if (toNew <= SAME && toNew <= distance(ko, old)) {
        votes += weight.get(o.ear)!;
        if (!toNew) exact++;
      } else if (distance(ko, old) <= SAME) against += weight.get(o.ear)!;
    }
    if (exact < 2) votes = Math.min(votes, 1);
    if (!best || votes > best.votes) best = { spot, text: r.words, votes, against };
  }
  if (!best) return null;
  return { ...best, sure: best.votes >= 2 && best.votes > best.against };
}

const ENDS = /[.!?…]["»“”']?$/;
const lowerFirst = (w: string) => /^\p{Ll}/u.test(w.replace(/^[^\p{L}]+/u, ""));

/** Chữ sẽ ghi vào bài: bỏ tiếng đệm; giữa câu mà có tai viết thường chữ đầu → viết thường (Whisper hay tưởng là đầu câu) */
export function writing(v: Verdict, before: string | undefined): string[] {
  const k = key(v.text);
  const same = v.spot.readings.map((r) => lean(r.words)).filter((ws) => joined(ws) === k);
  const mid = before !== undefined && !ENDS.test(before);
  return (mid && same.find((ws) => lowerFirst(ws[0]))) || same[0] || lean(v.text);
}

/**
 * Đổi kết quả bỏ phiếu thành các chỗ thay cho `applyChoices`. Chỗ vắt qua hai dòng → chia chữ mới theo dòng sao cho mỗi nửa giống
 * nửa cũ nhất; chữ thêm vào giữa hai từ → gắn với từ bên cạnh cùng câu. Không chia được → bỏ (trả trong `left`).
 */
export function toChoices(segs: Segment[], verdicts: Verdict[]): { picks: { conflict: Conflict; text: string[] }[]; done: Verdict[]; left: Verdict[] } {
  const words = segs.flatMap((s) => wordsOf(s).map((w) => w[1]));
  let n = 0;
  const ends = segs.map((s) => (n += wordsOf(s).length));
  const picks: { conflict: Conflict; text: string[] }[] = [];
  const done: Verdict[] = [];
  const left: Verdict[] = [];
  const add = (from: number, to: number, text: string[], time: number) => picks.push({ conflict: { from, to, heard: words.slice(from, to), alt: text, time }, text });
  let busy = -1; // từ cuối cùng đã dùng cho một chỗ thay
  for (const v of [...verdicts].sort((a, b) => a.spot.from - b.spot.from)) {
    const { from, to, time } = v.spot;
    const text = writing(v, words[from - 1]);
    if (!text.length) {
      left.push(v);
      continue;
    }
    if (from === to) {
      const prev = from - 1;
      if (prev > busy && prev >= 0 && !ENDS.test(words[prev])) add(prev, from, [words[prev], ...text], time);
      else if (from < words.length) add(from, from + 1, [...text, words[from]], time);
      else {
        left.push(v);
        continue;
      }
      busy = Math.max(busy, prev > busy && prev >= 0 && !ENDS.test(words[prev]) ? prev : from);
      done.push(v);
      continue;
    }
    const cuts = ends.filter((e) => e > from && e < to);
    if (from <= busy || cuts.length > 1) {
      left.push(v);
      continue;
    }
    if (!cuts.length) add(from, to, text, time);
    else {
      const cut = cuts[0];
      const a = joined(words.slice(from, cut));
      const b = joined(words.slice(cut, to));
      let at = 0;
      let low = Infinity;
      for (let i = 1; i < text.length; i++) {
        const d = distance(joined(text.slice(0, i)), a) + distance(joined(text.slice(i)), b);
        if (d < low) [low, at] = [d, i];
      }
      if (!at) {
        left.push(v);
        continue;
      }
      add(from, cut, text.slice(0, at), time);
      add(cut, to, text.slice(at), time);
    }
    busy = to - 1;
    done.push(v);
  }
  return { picks, done, left };
}
