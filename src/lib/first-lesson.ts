/** Phần của bài học cần để chọn bài đầu tiên (LessonSummary của app khớp sẵn) */
export type FirstLessonCandidate = {
  id: number;
  level: string;
  published: boolean;
  dictation: boolean;
  ownerId?: number | null;
  wordCount?: number;
  duration?: number;
  access?: string; // "locked" = phải trả Exp → không gợi ý cho người mới
};

const ORDER = ["A1", "A2", "B1", "B2", "C1", "C2"];
const MIN_SEC = 45;
const MAX_SEC = 100;
/** Trình độ có ít bài hơn mức này thì xét thêm trình độ kế bên: 1 bài lẻ chưa chắc hợp người mới */
const MIN_POOL = 3;

/** Trình độ đã chọn → gần nhất trước, bằng nhau thì mức thấp hơn trước */
function nearest(level: string): string[] {
  const at = Math.max(0, ORDER.indexOf(level));
  return [...ORDER].sort((a, b) => Math.abs(ORDER.indexOf(a) - at) - Math.abs(ORDER.indexOf(b) - at) || ORDER.indexOf(a) - ORDER.indexOf(b));
}

/**
 * Bài đầu tiên cho người mới: ngắn, chép chính tả được, và nói chậm nhất (ít từ mỗi giây) — bài ngắn nhất hay là podcast
 * giải thích thành ngữ nói nhanh nên không chọn theo độ dài. Bằng nhau thì lấy id nhỏ để thẻ không đổi bài mỗi lần tải.
 */
export function pickFirstLesson<T extends FirstLessonCandidate>(lessons: T[], level: string): T | undefined {
  const usable = lessons.filter((l) => l.published && l.access !== "locked" && l.ownerId == null && l.dictation && (l.duration ?? 0) > 0);
  const short = usable.filter((l) => l.duration! >= MIN_SEC && l.duration! <= MAX_SEC);
  const from = short.length ? short : usable;
  const pool: T[] = [];
  for (const lv of nearest(level)) {
    pool.push(...from.filter((l) => l.level === lv));
    if (pool.length >= MIN_POOL) break;
  }
  const pace = (l: T) => (l.wordCount ? l.wordCount / l.duration! : Infinity);
  return pool.sort((a, b) => (pace(a) === pace(b) ? a.id - b.id : pace(a) - pace(b)))[0];
}
