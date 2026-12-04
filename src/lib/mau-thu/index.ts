import { AUTHORITY_TEMPLATES } from "./templates-authority";
import { CONTRACT_TEMPLATES } from "./templates-contracts";
import { FORM_GUIDE_TEMPLATES } from "./templates-forms";
import { HOUSING_TEMPLATES } from "./templates-housing";
import { WORK_TEMPLATES } from "./templates-work";
import {
  MAU_THU_CATEGORIES,
  type LetterTemplateDefinition,
  type LetterTemplateMeta,
  type MauThuCategoryId,
  type RenderedDocument,
} from "./types";

export * from "./types";
export { buildDin5008PrintHtml, formatEmailBodyOnly, formatRenderedAsPlainText } from "./print-html";

const ALL_DEFINITIONS: readonly LetterTemplateDefinition[] = [
  ...WORK_TEMPLATES,
  ...AUTHORITY_TEMPLATES,
  ...HOUSING_TEMPLATES,
  ...CONTRACT_TEMPLATES,
  ...FORM_GUIDE_TEMPLATES,
];

const BY_ID = new Map<string, LetterTemplateDefinition>(ALL_DEFINITIONS.map((t) => [t.id, t]));
const SLUG_SET = new Set<string>(ALL_DEFINITIONS.map((t) => t.id));

function stripRender(def: LetterTemplateDefinition): LetterTemplateMeta {
  const { render: _render, ...meta } = def;
  void _render;
  return meta;
}

const ALL_METAS: readonly LetterTemplateMeta[] = ALL_DEFINITIONS.map(stripRender);

export const MAU_THU_COUNT = ALL_METAS.length;

export function listLetterTemplateMetas(category?: MauThuCategoryId): LetterTemplateMeta[] {
  return category ? ALL_METAS.filter((t) => t.category === category) : [...ALL_METAS];
}

export function getLetterTemplateMeta(slug: string): LetterTemplateMeta | null {
  const def = BY_ID.get(slug);
  return def ? stripRender(def) : null;
}

export function isLetterTemplateSlug(slug: string): boolean {
  return SLUG_SET.has(slug);
}

export function listLetterTemplateSlugs(): string[] {
  return ALL_DEFINITIONS.map((t) => t.id);
}

export function getMauThuCategory(id: MauThuCategoryId) {
  return MAU_THU_CATEGORIES.find((c) => c.id === id);
}

/** Dựng văn bản thư/email/CV trên phía client theo slug — không truyền hàm qua ranh giới Server/Client */
export function renderLetterBySlug(
  slug: string,
  values: Record<string, string>,
  todayDe: string,
): RenderedDocument | null {
  const def = BY_ID.get(slug);
  if (!def || !def.render) return null;
  return def.render(values, todayDe);
}

/** Tìm các mẫu thư & hướng dẫn tờ khai gắn liền với một bài cẩm nang (/cam-nang/[slug]) */
export function templatesForCamNangArticle(articleId: string): LetterTemplateMeta[] {
  return ALL_METAS.filter((t) => t.relatedGuides.includes(articleId));
}

/** Gợi ý các mẫu thư khác cùng nhóm lĩnh vực */
export function relatedTemplatesForTemplate(slug: string, category: MauThuCategoryId, limit = 3): LetterTemplateMeta[] {
  const same = ALL_METAS.filter((t) => t.category === category && t.id !== slug);
  if (same.length >= limit) return same.slice(0, limit);
  const rest = ALL_METAS.filter((t) => t.category !== category && t.id !== slug);
  return [...same, ...rest].slice(0, limit);
}

/** Định dạng ngày hiện tại theo chuẩn Đức DD.MM.YYYY */
export function todayGermanDate(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  return `${dd}.${mm}.${yyyy}`;
}
