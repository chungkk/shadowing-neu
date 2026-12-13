import { ADJEKTIVE_LESSONS } from "@/content/grammar/adjektive";
import { ADVERBIEN_LESSONS } from "@/content/grammar/adverbien";
import { ARTIKEL_LESSONS } from "@/content/grammar/artikel";
import { NOMEN_LESSONS } from "@/content/grammar/nomen";
import { PRAEPOSITIONEN_LESSONS } from "@/content/grammar/praepositionen";
import { PRONOMEN_LESSONS } from "@/content/grammar/pronomen";
import { ROADMAP_ORDER } from "@/content/grammar/roadmap";
import { SATZBAU_LESSONS } from "@/content/grammar/satzbau";
import {
  GRAMMAR_CATEGORIES,
  type GrammarCategory,
  type GrammarCategoryId,
  type GrammarLesson,
  type GrammarLevel,
} from "@/content/grammar/types";
import { VERBEN_LESSONS } from "@/content/grammar/verben";
import { ZEITFORMEN_LESSONS } from "@/content/grammar/zeitformen";

export { GRAMMAR_CATEGORIES };
export type {
  GrammarBlock,
  GrammarCategory,
  GrammarCategoryId,
  GrammarExample,
  GrammarLesson,
  GrammarLevel,
  GrammarQuizItem,
  GrammarSection,
} from "@/content/grammar/types";

/** Ngày sửa nội dung các bài gần nhất (sitemap + dữ liệu có cấu trúc) — đổi khi sửa src/content/grammar */
export const GRAMMAR_UPDATED = "2026-12-12";

export const GRAMMAR_LEVELS: readonly GrammarLevel[] = ["A1", "A2", "B1", "B2"] as const;

const CATEGORY_ORDER = new Map<GrammarCategoryId, number>(
  GRAMMAR_CATEGORIES.map((c) => [c.id, c.order]),
);

const CATEGORY_MAP = new Map<GrammarCategoryId, GrammarCategory>(
  GRAMMAR_CATEGORIES.map((c) => [c.id, c]),
);

export const ALL_GRAMMAR_LESSONS: GrammarLesson[] = [
  ...NOMEN_LESSONS,
  ...ARTIKEL_LESSONS,
  ...PRONOMEN_LESSONS,
  ...VERBEN_LESSONS,
  ...ZEITFORMEN_LESSONS,
  ...ADJEKTIVE_LESSONS,
  ...ADVERBIEN_LESSONS,
  ...PRAEPOSITIONEN_LESSONS,
  ...SATZBAU_LESSONS,
].sort((a, b) => {
  const ca = CATEGORY_ORDER.get(a.categoryId) ?? 99;
  const cb = CATEGORY_ORDER.get(b.categoryId) ?? 99;
  return ca !== cb ? ca - cb : a.order - b.order;
});

const LESSON_MAP = new Map<string, GrammarLesson>(
  ALL_GRAMMAR_LESSONS.map((lesson) => [lesson.slug, lesson]),
);

export type GrammarLessonSummary = Pick<
  GrammarLesson,
  "slug" | "categoryId" | "order" | "code" | "title" | "germanTitle" | "level" | "summary"
>;

export const ALL_GRAMMAR_SUMMARIES: GrammarLessonSummary[] = ALL_GRAMMAR_LESSONS.map((l) => ({
  slug: l.slug,
  categoryId: l.categoryId,
  order: l.order,
  code: l.code,
  title: l.title,
  germanTitle: l.germanTitle,
  level: l.level,
  summary: l.summary,
}));

export function getGrammarCategory(id: GrammarCategoryId): GrammarCategory | undefined {
  return CATEGORY_MAP.get(id);
}

export function getGrammarLesson(slug: string): GrammarLesson | undefined {
  return LESSON_MAP.get(slug);
}

/** Bài liền trước / liền sau theo lộ trình A1 → B2 (đúng thứ tự ở trang mục lục) */
export function getAdjacentLessons(slug: string): {
  prev: GrammarLesson | null;
  next: GrammarLesson | null;
} {
  const idx = ROADMAP_ORDER.indexOf(slug);
  if (idx < 0) return { prev: null, next: null };
  return {
    prev: LESSON_MAP.get(ROADMAP_ORDER[idx - 1]) ?? null,
    next: LESSON_MAP.get(ROADMAP_ORDER[idx + 1]) ?? null,
  };
}

/** Các bài gần nhất trong cùng chương, trừ bài trước / bài sau theo lộ trình (đã có liên kết riêng) */
export function getRelatedLessons(slug: string, max = 4): GrammarLesson[] {
  const lesson = LESSON_MAP.get(slug);
  if (!lesson) return [];
  const { prev, next } = getAdjacentLessons(slug);
  return ALL_GRAMMAR_LESSONS.filter((l) => l.categoryId === lesson.categoryId && l !== lesson && l !== prev && l !== next)
    .sort((a, b) => Math.abs(a.order - lesson.order) - Math.abs(b.order - lesson.order))
    .slice(0, max)
    .sort((a, b) => a.order - b.order);
}

/**
 * Loại bỏ các thẻ đánh dấu cách {nom:...}, {akk:...}, {dat:...}, {gen:...}
 * và markdown in đậm/nghiêng để phát âm TTS hoặc tạo đoạn mô tả thuần.
 */
export function stripGrammarMarkup(text: string): string {
  let out = text;
  // Lặp để bóc lồng nhau nếu có (vd: **{dat:...}**)
  let prev = "";
  while (out !== prev) {
    prev = out;
    out = out.replace(/\{(?:nom|akk|dat|gen):([^{}]*)\}/g, "$1");
  }
  return out
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
