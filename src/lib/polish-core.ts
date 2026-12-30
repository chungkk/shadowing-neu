import { applyChoices, bare, distance, joined, norm, styleOnly } from "./sub-compare";
import { decide, findSpots, key, toChoices, writing, type Ear, type Spot, type Verdict } from "./ear-vote";
import type { Segment } from "./subtitles";

/**
 * Phần tính toán của lượt hoàn thiện phụ đề (lib/lesson-polish.ts): từ các bản nghe → chỗ nào tự sửa, chỗ nào báo admin.
 * `judge` = trọng tài nghe lại audio (Gemini). Không gọi mạng ở đây → test: npm run test:compare
 */
export type Fix = { time: number; heard: string; now: string };
export type Doubt = Fix;
export type Judge = (items: { from: number; to: number; before: string; options: string[]; after: string }[]) => Promise<(number | null)[]>;

const CONTEXT = 12; // từ mỗi bên cho trọng tài
const MAX_QUESTIONS = 160;
const MAX_OPTIONS = 5;

/** Chữ mới chỉ là chữ cũ bị bớt đi, hoặc ngắn hẳn → có tai bỏ sót lời, không tự xoá chữ của bài */
export function dropsWords(heard: string[], now: string[]): boolean {
  const a = joined(heard);
  const b = joined(now);
  return b.length < a.length * 0.6 || (now.length < heard.length && a.length - b.length >= 3 && a.includes(b));
}

/** Tên riêng: ≥ 2 tai nghe đúng tên ghi trong tiêu đề / mô tả còn bài ghi na ná ("Celina" ↔ "Selina") → theo tên đó, nghe lại cũng không phân biệt được */
function nameFix(spot: Spot, names: Map<string, string>): string[] | null {
  if (spot.heard.length !== 1 || names.has(norm(spot.heard[0])) || !/^\p{Lu}/u.test(spot.heard[0])) return null;
  const hits = spot.readings.filter((r) => r.words.length === 1 && names.has(norm(r.words[0])) && distance(norm(r.words[0]), norm(spot.heard[0])) <= 0.34);
  return hits.length > 1 && hits.every((r) => joined(r.words) === joined(hits[0].words)) ? hits[0].words : null;
}

/** Cả ≥ 3 tai đều nghe khác bài nhưng mỗi tai viết một kiểu ("halte" ↔ "halte es" / "halt's" / "halts") → cách viết đầy đủ nhất */
function nobodyAgrees(spot: Spot): string[] | null {
  const old = key(spot.heard);
  const same = (k: string) => k === old || `${k}e` === old || k === `${old}e`;
  if (!spot.heard.length || spot.readings.length < 3 || spot.readings.some((r) => !key(r.words) || same(key(r.words)))) return null;
  if (/\d/.test(old) && spot.readings.every((r) => r.words.length === spot.heard.length)) return null; // chỉ là số viết bằng chữ
  return [...spot.readings].sort((a, b) => key(b.words).length - key(a.words).length)[0].words;
}

type Case = { spot: Spot; options: string[][]; vote: (Verdict & { sure: boolean }) | null; full: string[] | null };

/** Các cách nghe khác nhau ở một chỗ; phương án đầu luôn là chữ của bài */
function optionsOf(spot: Spot): string[][] {
  const out = [spot.heard];
  for (const r of spot.readings) if (r.words.some((w) => norm(w)) && !out.some((o) => joined(o) === joined(r.words))) out.push(r.words);
  return out.slice(0, MAX_OPTIONS);
}

/**
 * `about`: tiêu đề + mô tả → tên riêng viết đúng như trong đó ("mehrum" → "Mehrum").
 * `locked(from, to)`: chỗ này admin đã sửa tay → không tự đổi. `readOnly`: phụ đề người làm → chỉ báo, không đổi chữ nào.
 */
export async function polishText(
  segs: Segment[],
  ears: Ear[],
  { judge, about = "", locked = () => false, readOnly = false }: { judge?: Judge; about?: string; locked?: (from: number, to: number) => boolean; readOnly?: boolean } = {},
): Promise<{ segments: Segment[]; fixes: Fix[]; doubts: Doubt[]; match: Record<string, number> }> {
  const { spots, match } = findSpots(segs, ears);
  const names = new Map(about.split(/[^\p{L}\p{N}-]+/u).filter((w) => w.length > 3 && /^\p{Lu}/u.test(w)).map((w) => [norm(w), w]));
  const named = (ws: string[]) => ws.map((w) => (names.has(norm(w)) ? w.replace(/[\p{L}\p{N}-]+/u, names.get(norm(w))!) : w));
  const words = segs.flatMap((s) => s.words?.length ? s.words.map((w) => w[1]) : s.text.split(/\s+/).filter(Boolean));
  const cases: Case[] = [];
  const chosen: Verdict[] = [];
  const unsure: Verdict[] = [];
  for (const spot of spots) {
    const options = optionsOf(spot);
    if (options.length < 2) continue;
    const name = nameFix(spot, names);
    if (name) {
      (readOnly || locked(spot.from, spot.to) ? unsure : chosen).push({ spot, text: name, votes: 2, against: 1 });
      continue;
    }
    const full = nobodyAgrees(spot);
    const vote = decide(spot, ears) ?? (full && { spot, text: full, votes: 1, against: 1, sure: false });
    const agree = spot.readings.some((r) => joined(r.words) === joined(spot.heard));
    // Có tai nghe đúng như bài và không cách nghe nào được 2 phiếu → coi như bài đúng (hoà 2–2 thì hỏi trọng tài)
    if (!vote || (!vote.sure && agree && vote.votes < 2)) continue;
    cases.push({ spot, options, vote, full });
  }
  // Chỗ chắc hỏi trước: hết lượt Gemini thì vẫn soát được các chỗ sắp sửa
  const asked = [...cases].sort((a, b) => Number(b.vote!.sure) - Number(a.vote!.sure)).slice(0, MAX_QUESTIONS).sort((a, b) => a.spot.from - b.spot.from);
  const answers = new Map<Case, number | null>();
  if (judge && asked.length) {
    const r = await judge(
      asked.map(({ spot, options }) => ({
        from: spot.time,
        to: spot.time + Math.max(1, spot.heard.length * 0.4),
        before: words.slice(Math.max(0, spot.from - CONTEXT), spot.from).join(" "),
        options: options.map((o) => o.join(" ")),
        after: words.slice(spot.to, spot.to + CONTEXT).join(" "),
      })),
    );
    asked.forEach((c, i) => answers.set(c, r[i]));
  }

  for (const c of cases) {
    const vote = c.vote!;
    const n = answers.get(c) ?? null;
    const pick = n ? c.options[n - 1] : null; // null: không hỏi được, hoặc trọng tài không nghe rõ
    const picked: Verdict | null = pick && n! > 1 ? { ...vote, text: pick } : null;
    const same = !!pick && distance(joined(pick), joined(vote.text)) <= 0.12;
    let go: Verdict | null = null;
    if (vote.sure) {
      // Đa số nghe khác bài VÀ trọng tài cũng chọn như vậy. Hai máy có khi cùng nghe sai ("Chemo" → "Schämung"), nên thiếu một
      // trong hai thì chỉ báo; cả ba tai cùng nghe một kiểu thì không cần trọng tài
      if (same || (!pick && vote.votes >= 3)) go = vote;
      else unsure.push(picked ?? vote);
    } else if (picked) {
      // Mỗi tai một kiểu, không tai nào nghe như bài: theo trọng tài nếu một tai NGOÀI Gemini cũng nghe đúng như vậy
      const backed = c.spot.readings.some((r) => r.ear !== "gemini" && joined(r.words) === joined(picked.text));
      if (backed && !styleOnly(c.spot.heard, picked.text)) go = picked;
      else unsure.push(picked);
    } else if (c.full) unsure.push({ ...vote, text: c.full }); // cả ba tai đều nghe khác bài: trọng tài giữ chữ cũ thì vẫn để admin nghe lại
    else if (n !== 1 && !styleOnly(c.spot.heard, vote.text)) unsure.push(vote); // không tai nào nghe như bài, trọng tài cũng không xác nhận bài đúng
    if (go && (readOnly || dropsWords(c.spot.heard, go.text) || locked(c.spot.from, c.spot.to))) unsure.push(go);
    else if (go) chosen.push(go);
  }
  const { picks: raw, done, left } = toChoices(segs, chosen);
  const picks = raw.map((p) => ({ ...p, text: named(p.text) }));
  const show = (v: Verdict): Fix => {
    // Chữ thêm vào giữa hai từ: kèm từ đứng trước để admin thấy và bấm thay được
    const add = v.spot.from === v.spot.to && v.spot.from > 0 ? [words[v.spot.from - 1]] : [];
    return { time: v.spot.time, heard: bare([...add, ...v.spot.heard]), now: bare([...add, ...named(writing(v, words[v.spot.from - 1]))]) };
  };
  const list = (vs: Verdict[]) => vs.map(show).filter((f) => f.heard && f.now && f.heard !== f.now).sort((a, b) => a.time - b.time);
  return { segments: applyChoices(segs, picks), fixes: list(done), doubts: list([...unsure, ...left]), match };
}
