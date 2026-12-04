import fs from "node:fs";
import path from "node:path";
import {
  CAM_NANG_CATEGORIES,
  camNangArticleOrder,
  getCamNangArticle,
  listCamNangSummaries,
  type CamNangCategoryId,
  type CamNangSource,
} from "./cam-nang";

export type CuratedFaqItem = {
  id: string;
  category: CamNangCategoryId;
  topic: string;
  articleId: string;
  question: { vi: string; en: string; de: string };
  answer: { vi: string; en: string; de: string };
  laws: string[];
  sources: CamNangSource[];
  keywords: string[];
  checked: string;
};

export type MergedFaqItem = {
  id: string;
  q: string;
  a: string;
  qEn?: string;
  aEn?: string;
  qDe?: string;
  aDe?: string;
  articleId: string;
  articleTitle: string;
  laws: string[];
  sources: CamNangSource[];
  keywords: string[];
  checked?: string;
  curated: boolean;
};

export type FaqHubGroup = {
  id: CamNangCategoryId;
  title: string;
  titleEn: string;
  titleDe: string;
  items: MergedFaqItem[];
};

const CATEGORY_I18N: Record<CamNangCategoryId, { en: string; de: string }> = {
  "cu-tru": { en: "Residence & Documents", de: "Aufenthalt & Papiere" },
  "hoc-nghe-du-hoc": { en: "Training & Studies", de: "Ausbildung & Studium" },
  "lao-dong-tai-chinh": { en: "Work, Tax & Finance", de: "Arbeit, Steuern & Finanzen" },
  "y-te-bao-hiem": { en: "Health & Insurance", de: "Gesundheit & Versicherung" },
  "doi-song-nha-o": { en: "Housing, Licence & Daily Life", de: "Wohnen, Konto & Alltag" },
};

const CURATED_FILE = path.join(process.cwd(), "content", "tro-ly", "faq-curated.json");
let curatedCache: CuratedFaqItem[] | null = null;

function normQuestion(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const STOP_WORDS = new Set([
  "la",
  "gi",
  "co",
  "khong",
  "duoc",
  "the",
  "nao",
  "thi",
  "sao",
  "bao",
  "nhieu",
  "lau",
  "o",
  "duc",
  "cua",
  "toi",
  "ban",
  "khi",
  "va",
  "hay",
  "hoac",
  "cho",
  "phai",
  "can",
  "lam",
  "de",
  "voi",
  "trong",
  "nguoi",
  "viet",
  "mot",
  "nhung",
  "cac",
  "neu",
  "sau",
]);

function significantTokens(s: string): Set<string> {
  return new Set(
    normQuestion(s)
      .split(" ")
      .filter((t) => t.length >= 2 && !STOP_WORDS.has(t)),
  );
}

/** Kiểm tra hai câu hỏi thuộc cùng bài/chủ đề có trùng nội dung không */
function isDuplicateQuestion(a: string, b: string, sameArticle: boolean): boolean {
  const na = normQuestion(a);
  const nb = normQuestion(b);
  if (!na || !nb) return false;
  if (na === nb) return true;
  if (na.includes(nb) || nb.includes(na)) return true;

  const ta = significantTokens(a);
  const tb = significantTokens(b);
  if (ta.size === 0 || tb.size === 0) return false;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  const minSize = Math.min(ta.size, tb.size);
  const union = ta.size + tb.size - inter;
  const jaccard = inter / union;
  const containment = inter / minSize;
  if (sameArticle && (jaccard >= 0.5 || (minSize >= 3 && containment >= 0.75))) return true;
  return jaccard >= 0.72;
}

export function listCuratedFaqs(): CuratedFaqItem[] {
  if (curatedCache) return curatedCache;
  try {
    const raw = fs.readFileSync(CURATED_FILE, "utf8");
    const parsed = JSON.parse(raw);
    curatedCache = Array.isArray(parsed) ? (parsed as CuratedFaqItem[]) : [];
  } catch {
    curatedCache = [];
  }
  return curatedCache;
}

/**
 * Gộp 67 câu hỏi tuyển chọn (có điều luật, nguồn chính thức, VI/EN/DE) với câu hỏi trong từng bài cẩm nang.
 * Tự động loại câu trùng từ bài viết để tránh lặp nội dung.
 */
export function listMergedFaqGroups(): FaqHubGroup[] {
  const summaries = listCamNangSummaries();
  const titleById = new Map(summaries.map((s) => [s.id, s.title]));
  const curated = listCuratedFaqs();

  const itemsByCategory = new Map<CamNangCategoryId, MergedFaqItem[]>();
  for (const c of CAM_NANG_CATEGORIES) itemsByCategory.set(c.id, []);

  // 1. Đưa toàn bộ 67 câu hỏi tuyển chọn (giàu điều luật, nguồn, đa ngữ) vào trước
  const allCuratedItems: MergedFaqItem[] = [];
  for (const c of curated) {
    const item: MergedFaqItem = {
      id: c.id,
      q: c.question.vi,
      a: c.answer.vi,
      qEn: c.question.en,
      aEn: c.answer.en,
      qDe: c.question.de,
      aDe: c.answer.de,
      articleId: c.articleId,
      articleTitle: titleById.get(c.articleId) ?? c.articleId,
      laws: c.laws,
      sources: c.sources,
      keywords: c.keywords,
      checked: c.checked,
      curated: true,
    };
    itemsByCategory.get(c.category)?.push(item);
    allCuratedItems.push(item);
  }

  // 2. Bổ sung các câu hỏi riêng trong từng bài cẩm nang chưa trùng với 67 câu trên
  let inlineIdx = 0;
  for (const s of summaries) {
    const article = getCamNangArticle(s.id);
    if (!article?.faq?.length) continue;
    const bucket = itemsByCategory.get(s.category);
    if (!bucket) continue;

    for (const f of article.faq) {
      const duplicated =
        allCuratedItems.some((c) => isDuplicateQuestion(f.q, c.q, c.articleId === s.id)) ||
        bucket.some((b) => isDuplicateQuestion(f.q, b.q, b.articleId === s.id));
      if (duplicated) continue;
      inlineIdx++;
      bucket.push({
        id: `article-${s.id}-${inlineIdx}`,
        q: f.q,
        a: f.a,
        articleId: s.id,
        articleTitle: s.title,
        laws: [],
        sources: [],
        keywords: s.keywords,
        curated: false,
      });
    }
  }

  return CAM_NANG_CATEGORIES.map((c) => {
    const sorted = [...(itemsByCategory.get(c.id) ?? [])].sort(
      (a, b) =>
        camNangArticleOrder(a.articleId) - camNangArticleOrder(b.articleId) ||
        (a.curated === b.curated ? 0 : a.curated ? -1 : 1),
    );
    return {
      id: c.id,
      title: c.title,
      titleEn: CATEGORY_I18N[c.id].en,
      titleDe: CATEGORY_I18N[c.id].de,
      items: sorted,
    };
  }).filter((g) => g.items.length > 0);
}
