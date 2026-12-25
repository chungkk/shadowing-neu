/**
 * Chọn vài câu đáng luyện nói trong 1 bài (Shadowing › "Luyện 5 câu"). Không dùng AI, cùng đầu vào luôn ra cùng kết quả:
 * câu khó lúc chép (phải bấm xem từ) trước, rồi câu trọn vẹn, vừa sức (2–7 giây, 5–14 từ), rải đều cả bài, ưu tiên câu ⭐.
 */
export type PickSegment = { start: number; end: number; text: string };
export type PickOptions = {
  starred?: ReadonlySet<number>;
  /** Câu khó, khó nhất trước — lấy thẳng, không xét độ dài đẹp hay vị trí */
  hard?: readonly number[];
  /** Chỉ chọn trong các câu này (luyện riêng 1 đoạn) */
  within?: readonly number[];
  /** Chỉ lấy khi các câu khác không đủ (câu chưa chép: luyện nói sẽ lộ đáp án) */
  avoid?: ReadonlySet<number>;
  /** Các câu đã luyện, cũ nhất trước — chỉ dùng lại khi không còn đủ câu mới */
  exclude?: readonly number[];
  n?: number;
};

export const SHADOW_PICK_COUNT = 5;

const wordCount = (text: string) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const key = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Mẩu câu cụt (phụ đề cắt giữa câu) hoặc nhiều người nói trong 1 dòng — khó nói lại cho tự nhiên */
function isFragment(text: string): boolean {
  const t = text.trim();
  return /^\p{Ll}/u.test(t.replace(/^[^\p{L}\p{N}]+/u, "")) || !/[.!?…]["“”»«')]*$/.test(t) || (t.match(/(^|\s)[–—-](?=\s)/g) ?? []).length > 1;
}

/** 0: vừa sức · 1: tạm được · 2–3: chỉ dùng khi thiếu câu · null: không luyện được */
function tier(s: PickSegment): 0 | 1 | 2 | 3 | null {
  const sec = s.end - s.start;
  const words = wordCount(s.text);
  if (!words || !(sec > 0) || sec > 15) return null;
  const size = sec >= 2 && sec <= 7 && words >= 5 && words <= 14 ? 0 : sec >= 1.2 && sec <= 10 && words >= 3 && words <= 18 ? 1 : 2;
  // Câu trọn vẹn hơi dài / hơi ngắn vẫn hơn mẩu câu cụt vừa độ dài
  return size === 2 ? 3 : isFragment(s.text) ? 2 : size;
}

/** Số thứ tự các câu được chọn, theo thứ tự trong bài. Có thể ít hơn n nếu bài ngắn, rỗng nếu không có câu nào nói được */
export function pickShadow(
  segments: readonly PickSegment[],
  { starred, hard = [], within, avoid, exclude = [], n = SHADOW_PICK_COUNT }: PickOptions = {},
): number[] {
  const scope = within ? [...within].filter((i) => segments[i]) : segments.map((_, i) => i);
  if (!scope.length) return [];
  const inScope = new Set(scope);
  const skip = new Set(exclude);
  const texts = new Set<string>(); // câu lặp lại trong bài ("Ja, genau.") chỉ lấy 1 lần
  const first = segments[scope[0]].start;
  const span = Math.max(0.001, segments[scope.at(-1)!].end - first);
  type Candidate = { i: number; at: number; tier: number; score: number };
  const picks: Candidate[] = [];

  const candidate = (i: number): Candidate | null => {
    const s = segments[i];
    const t = tier(s);
    if (t === null) return null;
    return {
      i,
      at: Math.min(0.9999, Math.max(0, ((s.start + s.end) / 2 - first) / span)),
      tier: t,
      score: (starred?.has(i) ? 3 : 0) - (/\d/.test(s.text) ? 0.7 : 0),
    };
  };
  const take = (c: Candidate) => {
    picks.push(c);
    texts.add(key(segments[c.i].text));
  };
  const fresh = (i: number) => !texts.has(key(segments[i].text));

  for (const i of hard) {
    if (picks.length >= n) break;
    const c = inScope.has(i) && !skip.has(i) && fresh(i) ? candidate(i) : null;
    if (c) take(c);
  }

  const bucketOf = (at: number) => Math.floor(at * n);
  const fill = (ids: number[]) => {
    const pool = ids.flatMap((i) => candidate(i) ?? []);
    for (const max of [0, 1, 2, 3]) {
      const open = () => pool.filter((c) => c.tier <= max && fresh(c.i));
      // Mỗi phần của bài lấy 1 câu tốt nhất, gần giữa phần đó
      const rank = (c: Candidate) => c.score - Math.abs(c.at * n - bucketOf(c.at) - 0.5) * 2;
      for (let b = 0; b < n && picks.length < n; b++) {
        if (picks.some((p) => bucketOf(p.at) === b)) continue;
        const best = open()
          .filter((c) => bucketOf(c.at) === b)
          .sort((x, y) => rank(y) - rank(x) || x.i - y.i)[0];
        if (best) take(best);
      }
      // Phần nào không có câu hợp → lấy thêm câu xa các câu đã chọn nhất
      const far = (c: Candidate) => c.score / 3 + Math.min(1, ...picks.map((p) => Math.abs(p.at - c.at)));
      while (picks.length < n) {
        const best = open().sort((x, y) => far(y) - far(x) || x.i - y.i)[0];
        if (!best) break;
        take(best);
      }
      if (picks.length >= n) return;
    }
  };
  const left = scope.filter((i) => !skip.has(i));
  fill(left.filter((i) => !avoid?.has(i)));
  if (avoid) fill(left.filter((i) => avoid.has(i)));

  for (const i of exclude) {
    if (picks.length >= n) break;
    const c = inScope.has(i) && fresh(i) ? candidate(i) : null;
    if (c) take(c);
  }
  return picks.map((p) => p.i).sort((a, b) => a - b);
}
