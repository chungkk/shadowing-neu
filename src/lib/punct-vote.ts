import type { Ear } from "./ear-vote";
import type { Segment, Word } from "./subtitles";
import { BAND, norm, pairUp, toks, wordsOf } from "./sub-compare";

/**
 * Dấu câu của bài mới (lib/lesson-polish.ts), chạy sau khi chữ đã sửa xong. Trang học ghép câu theo dấu câu, nên một dấu chấm sai = câu
 * bị chặt đôi. Hai bước, đều KHÔNG đổi từ nào:
 *   1. Các tai tự đặt dấu câu khi nghe → sau mỗi từ, ≥ 2 tai đặt cùng loại dấu thì theo.
 *   2. Câu vẫn gãy → AI đọc lại (lib/punct-ai.ts), chỉ được đổi ở những chỗ các tai không thống nhất.
 * Đo trên #469 so với phụ đề người làm: dấu chấm thừa 5 → 0, thiếu 26 → 18. Thuần tính toán → test: npm run test:compare
 */
type Mark = "end" | "comma" | "none";
type Seen = { mark: Mark; tail: string; next: string };
export type Passage = { from: number; to: number; text: string; heard: string[] };
export type Repunctuate = (list: Passage[]) => Promise<(string | null)[]>;

const TAIL = /[.,!?…;:]+(?=["»“”']?$)/;
const LONG = 32; // từ: câu dài hơn → hay thiếu dấu chấm
const PASSAGE = 130; // từ: đoạn đưa cho AI không dài hơn chừng này
/** Câu mở đầu bằng các từ này mà đứng riêng = mệnh đề phụ bị chặt khỏi câu chính */
const SUB = /^(dass|damit|ob|sodass|weil|obwohl)$/;
const SHORT_OK = /^(ja|nein|nee|genau|okay|ok|gut|klar|stimmt|danke|doch|hallo|tschüss|super|richtig)$/;

const markOf = (w: string): Mark => (/[.!?…]["»“”']?$/.test(w) ? "end" : /[,;:]["»“”']?$/.test(w) ? "comma" : "none");
const tailOf = (w: string) => w.match(TAIL)?.[0] ?? "";
const setTail = (w: string, tail: string) => {
  const quote = w.match(/["»“”']$/)?.[0] ?? "";
  return (quote ? w.slice(0, -1) : w).replace(TAIL, "") + tail + quote;
};
const FIRST = /\p{L}/u;
const isUpper = (w: string) => /^\P{L}*\p{Lu}/u.test(w);
const setCase = (w: string, up: boolean) => w.replace(FIRST, (c) => (up ? c.toUpperCase() : c.toLowerCase()));

/** Mỗi tai đặt dấu gì sau từng từ của bài; chỉ tính chỗ tai đó nghe đúng cả từ này lẫn từ sau (bỏ sót "ne?" thì dấu ở đó không tin được) */
function listen(words: { w: string; n: string; t: number }[], ears: Ear[]): { seen: Seen; weight: number }[][] {
  const out: { seen: Seen; weight: number }[][] = words.map(() => []);
  for (const ear of ears) {
    // Từ cuối mỗi khúc của tai chép theo khúc (Gemini): dấu chấm ở đó do hết khúc, không phải hết câu
    const cut = new Set<object>();
    const all = [...ear.segs]
      .sort((a, b) => a.start - b.start)
      .flatMap((s) => {
        const ts = toks([s]).filter((t) => t.n);
        if ((ear.band ?? 0) > 10 && ts.length) cut.add(ts[ts.length - 1]);
        return ts;
      });
    if (!all.length) continue;
    const pairs = new Map(pairUp(words, all, ear.band ?? BAND).filter(([i, j]) => words[i].n && words[i].n === all[j].n));
    for (const [i, j] of pairs)
      if (pairs.get(i + 1) === j + 1 && !cut.has(all[j])) out[i].push({ seen: { mark: markOf(all[j].w), tail: tailOf(all[j].w), next: all[j + 1].w }, weight: ear.weight ?? 1 });
  }
  return out;
}

/** Các câu [đầu, cuối) theo dấu hết câu */
function sentences(words: string[]): [number, number][] {
  const out: [number, number][] = [];
  let from = 0;
  words.forEach((w, i) => {
    if (markOf(w) !== "end" && i < words.length - 1) return;
    out.push([from, i + 1]);
    from = i + 1;
  });
  return out;
}

export async function votePunctuation(
  segs: Segment[],
  ears: Ear[],
  { ask, lockedLines = [] }: { ask?: Repunctuate; lockedLines?: boolean[] } = {},
): Promise<{ segments: Segment[]; changed: number }> {
  const base = toks(segs);
  const words = base.map((t) => t.w);
  const locked = segs.flatMap((s, i) => wordsOf(s).map(() => !!lockedLines[i]));
  const votes = listen(base, ears);
  const firm = words.map(() => false); // các tai cùng một ý → AI không được đổi

  votes.forEach((vs, i) => {
    const sum: Record<Mark, number> = { end: 0, comma: 0, none: 0 };
    for (const v of vs) sum[v.seen.mark] += v.weight;
    const [mark, n] = (Object.entries(sum) as [Mark, number][]).sort((a, b) => b[1] - a[1])[0];
    if (n < 2) return;
    firm[i] = vs.every((v) => v.seen.mark === mark);
    const was = markOf(words[i]);
    if (mark === was || locked[i]) return;
    const like = vs.filter((v) => v.seen.mark === mark);
    words[i] = setTail(words[i], like[0].seen.tail);
    // Hết câu ↔ giữa câu: chữ hoa / thường của từ sau theo tai nghe như vậy (danh từ vẫn viết hoa)
    if ((mark === "end") !== (was === "end") && i + 1 < words.length && !locked[i + 1]) words[i + 1] = setCase(words[i + 1], isUpper(like[0].seen.next));
  });

  if (ask) {
    const list = broken(words, base, votes, firm);
    const answers = list.length
      ? await ask(
          list.map(([from, to]) => ({
            from,
            to,
            text: words.slice(from, to).join(" "),
            heard: ears.filter((e) => (e.band ?? 0) <= 10).map((e) => toks(e.segs).filter((t) => t.t > base[from].t - 1 && t.t < base[to - 1].t + 1).map((t) => t.w).join(" ")),
          })),
        )
      : [];
    list.forEach(([from, to], k) => {
      const now = answers[k]?.split(/\s+/).filter(Boolean);
      if (!now || now.length !== to - from || now.some((w, i) => norm(w) !== base[from + i].n)) return; // AI đổi / thêm / bớt chữ → bỏ cả đoạn
      const old = words.slice(from, to);
      const parts = sentences(old);
      const scrap = ([a, b]: [number, number]) => b - a <= 3 && !(b - a === 1 && SHORT_OK.test(base[from + a].n));
      let kept = true; // dấu sau từ trước không theo AI → chữ hoa / thường của từ này cũng không theo
      for (let i = from; i < to; i++) {
        const x = i - from;
        const w = now[x];
        const take = !kept && !locked[i];
        // Mép đoạn: AI không thấy phần sau → giữ dấu cũ
        let open = !firm[i] && !locked[i] && i < to - 1 && !/[:;]/.test(tailOf(w));
        // AI hay nối cả hai câu đã trọn vẹn → chỉ được bỏ dấu hết câu khi một bên là mảnh câu, câu sau là mệnh đề phụ hoặc viết thường
        if (open && markOf(old[x]) === "end" && markOf(w) !== "end") {
          const k = parts.findIndex(([, b]) => b === x + 1);
          open = scrap(parts[k]) || scrap(parts[k + 1]) || SUB.test(base[i + 1].n) || !isUpper(old[x + 1]);
        }
        if (open) words[i] = setTail(words[i], tailOf(w));
        if (take) words[i] = setCase(words[i], isUpper(w));
        kept = !open;
      }
    });
  }

  let k = 0;
  let changed = 0;
  const segments = segs.map((s) => {
    const ws = wordsOf(s);
    const mine = words.slice(k, (k += ws.length));
    const diff = mine.filter((w, i) => w !== ws[i][1]).length;
    if (!diff) return s;
    changed += diff;
    const next = ws.map((w, i): Word => (w[2] === undefined ? [w[0], mine[i]] : [w[0], mine[i], w[2]]));
    return { ...s, text: mine.join(" "), ...(s.words?.length ? { words: next } : {}) };
  });
  return { segments, changed };
}

/** Các đoạn có câu gãy, kèm một câu mỗi bên làm ngữ cảnh */
function broken(words: string[], base: { n: string }[], votes: { seen: Seen }[][], firm: boolean[]): [number, number][] {
  const list = sentences(words);
  const bad = list.map(([from, to], k) => {
    const free = (i: number) => i >= 0 && i < words.length - 1 && !firm[i];
    const first = base[from].n;
    if (to - from > LONG) return true;
    if (k && SUB.test(first) && free(from - 1)) return true;
    if (to - from <= 3 && !(to - from === 1 && SHORT_OK.test(first)) && (free(from - 1) || free(to - 1))) return true;
    // Các tai còn cãi nhau chỗ này hết câu hay chưa
    for (let i = from; i < to; i++) if (free(i) && votes[i].some((v) => (v.seen.mark === "end") !== (markOf(words[i]) === "end"))) return true;
    return false;
  });
  const out: [number, number][] = [];
  bad.forEach((b, k) => {
    if (!b) return;
    const from = list[Math.max(0, k - 1)][0];
    const to = list[Math.min(list.length - 1, k + 1)][1];
    const last = out[out.length - 1];
    if (last && from < last[1]) {
      if (to - last[0] <= PASSAGE) last[1] = Math.max(last[1], to);
      else if (to > last[1]) out.push([last[1], to]);
    } else out.push([from, to]);
  });
  return out.filter(([from, to]) => to - from > 1);
}
