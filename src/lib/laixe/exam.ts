import { shuffle } from "../review";

// Bốc đề thi thử ngẫu nhiên theo đúng cơ cấu đề chính thức — dùng chung web + app.
// Số liệu rút từ 99 đề mẫu hạng B: phần cơ bản luôn 8/6/2/3/1 câu theo chủ đề, 75–79 điểm, 2–4 video;
// phần riêng hạng B luôn 33 điểm, 0–4 video. Phần cơ bản 20 câu dùng chung cho nhiều hạng nên áp dụng cho mọi hạng có 20 câu.
// Hạng có 10–15 câu cơ bản: không có đề mẫu → chỉ chia chủ đề theo cùng tỉ lệ. Phần riêng của hạng khác B: bốc tự do.

export type ExamPoolQ = { id: string; theme: string; points: number; video: string | null };
type Limits = { points: [number, number]; video: [number, number] };

/** Chủ đề (gộp 1.5 môi trường, 1.7 kỹ thuật, 1.8 năng lực người lái thành một nhóm) → số câu trong 20 câu cơ bản */
const GRUND_20: { themes: string[]; n: number }[] = [
  { themes: ["1.1"], n: 8 },
  { themes: ["1.2"], n: 6 },
  { themes: ["1.3"], n: 2 },
  { themes: ["1.4"], n: 3 },
  { themes: ["1.5", "1.7", "1.8"], n: 1 },
];
const GRUND_LIMITS: Limits = { points: [75, 79], video: [2, 4] };
const B_LIMITS: Limits = { points: [33, 33], video: [0, 4] };
const TRIES = 2000;

/** Chia `total` câu theo tỉ lệ 8/6/2/3/1 (phần dư lớn nhất được thêm trước) */
export function grundQuota(total: number): number[] {
  const exact = GRUND_20.map((g) => (g.n * total) / 20);
  const out = exact.map(Math.floor);
  const order = exact.map((x, i) => ({ i, rest: x - Math.floor(x) })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (let k = 0, left = total - out.reduce((s, n) => s + n, 0); k < left; k++) out[order[k].i]++;
  return out;
}

const fits = (qs: ExamPoolQ[], l: Limits) => {
  const points = qs.reduce((s, q) => s + q.points, 0);
  const video = qs.filter((q) => q.video).length;
  return points >= l.points[0] && points <= l.points[1] && video >= l.video[0] && video <= l.video[1];
};

/** Bốc lại tới khi đạt giới hạn; quá số lần thì lấy lượt cuối (vẫn đủ câu, chỉ lệch điểm) */
function drawUntil(draw: () => ExamPoolQ[], limits: Limits | null): ExamPoolQ[] {
  let qs = draw();
  for (let i = 1; limits && i < TRIES && !fits(qs, limits); i++) qs = draw();
  return qs;
}

/** Câu của 1 đề: phần cơ bản trước, rồi phần riêng của hạng. Thiếu câu ở phần nào thì lấy bù từ các câu còn lại */
export function drawExam(cls: string, pool: ExamPoolQ[], cfg: { questions: number; grundstoff: number }): string[] {
  const isGrund = (q: ExamPoolQ) => q.id.startsWith("1.");
  const quota = grundQuota(cfg.grundstoff);
  const groups = GRUND_20.map((g) => pool.filter((q) => isGrund(q) && g.themes.includes(q.theme)));
  const zusatz = pool.filter((q) => !isGrund(q));

  const grundPart = drawUntil(() => groups.flatMap((g, i) => shuffle(g).slice(0, quota[i])), cfg.grundstoff === 20 ? GRUND_LIMITS : null);
  const zusatzPart = drawUntil(() => shuffle(zusatz).slice(0, cfg.questions - cfg.grundstoff), cls === "B" ? B_LIMITS : null);

  const picked = [...grundPart, ...zusatzPart];
  const missing = cfg.questions - picked.length;
  if (missing > 0) {
    const used = new Set(picked.map((q) => q.id));
    picked.push(...shuffle(pool.filter((q) => !used.has(q.id))).slice(0, missing));
  }
  return picked.sort((a, b) => +isGrund(b) - +isGrund(a)).map((q) => q.id);
}
