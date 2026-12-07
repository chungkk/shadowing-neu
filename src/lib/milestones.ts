/**
 * Cột mốc học tập (khối Thành tích trên web, màn Thống kê trên app) — TypeScript thuần, dùng chung web và app.
 * Mỗi hạng mục có một dãy mốc tăng dần; hiện mốc cao nhất đã đạt + tiến độ tới mốc kế tiếp.
 * Chỉ dùng số không bao giờ giảm (tổng từ đã gõ đúng, chuỗi dài nhất…) để mốc đã đạt không bị mất.
 */

export type MilestoneKey = "sentences" | "words" | "mastered" | "streak";

export const MILESTONE_TIERS: Record<MilestoneKey, readonly number[]> = {
  sentences: [10, 50, 100, 500, 1000, 5000, 10000], // câu đã chép chính tả
  words: [100, 500, 1000, 5000, 10000, 50000, 100000], // từ đã gõ đúng
  mastered: [10, 50, 100, 250, 500, 1000, 2000], // từ đã thuộc trong sổ
  streak: [3, 7, 14, 30, 60, 100, 365], // chuỗi ngày học dài nhất
};

export type Milestone = {
  key: MilestoneKey;
  value: number; // số hiện tại
  reached: number; // mốc cao nhất đã đạt (0: chưa đạt mốc nào)
  next: number | null; // mốc kế tiếp (null: đã đạt hết)
  percent: number; // tiến độ từ mốc đã đạt tới mốc kế tiếp, 0–100
};

export function milestones(values: Record<MilestoneKey, number>): Milestone[] {
  return (Object.keys(MILESTONE_TIERS) as MilestoneKey[]).map((key) => {
    const tiers = MILESTONE_TIERS[key];
    const value = Math.max(0, values[key] || 0);
    const reached = tiers.filter((t) => value >= t).pop() ?? 0;
    const next = tiers.find((t) => value < t) ?? null;
    const percent = next === null ? 100 : Math.floor(((value - reached) / (next - reached)) * 100);
    return { key, value, reached, next, percent };
  });
}

/** Ngưỡng tính ngày học cho Shadowing: ghi âm tối thiểu 3 câu khác nhau trong ngày, mỗi bản ghi ≥ 1,5 giây */
export const SHADOW_MIN_DURATION_MS = 1500;
export const SHADOW_DAILY_MIN_SENTENCES = 3;

/** Mức đậm của 1 ô trên lịch ngày đã học (0: không học · 1–4: nhạt → đậm), theo Exp + lượt ôn + câu nói theo của ngày đó */
export function activityLevel(exp: number, reviews: number, spoken = 0): 0 | 1 | 2 | 3 | 4 {
  const n = Math.max(0, exp) + reviews + spoken;
  if (n <= 0) return 0;
  if (n < 20) return 1;
  if (n < 50) return 2;
  if (n < 100) return 3;
  return 4;
}

/** Ngày dạng YYYY-MM-DD dịch đi `delta` ngày (tính theo lịch, không phụ thuộc múi giờ) */
export function shiftDay(day: string, delta: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Lưới lịch `weeks` tuần, mỗi cột 1 tuần Thứ Hai → Chủ Nhật, cột cuối chứa hôm nay.
 * Ô sau hôm nay là null (chưa tới). `today`: YYYY-MM-DD theo giờ máy người học.
 */
export function calendarGrid(today: string, weeks: number): (string | null)[][] {
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Thứ Hai = 0
  const start = shiftDay(today, -dow - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = shiftDay(start, w * 7 + d);
      return day > today ? null : day;
    }),
  );
}

/** Hôm nay dạng YYYY-MM-DD theo giờ máy (tzOffset như Date.getTimezoneOffset()) — cùng cách chia ngày với server */
export function todayKey(now = Date.now(), tzOffset = new Date(now).getTimezoneOffset()): string {
  return new Date(now - tzOffset * 60_000).toISOString().slice(0, 10);
}
