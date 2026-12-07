import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  NEWCOMER_PHASES,
  NEWCOMER_REMINDERS,
  NEWCOMER_SOURCES,
  NEWCOMER_TOTAL_TASKS,
} from "../src/lib/cam-nang-newcomer.ts";
import { listCamNangUpdates } from "../src/lib/cam-nang-updates.ts";
import {
  CAM_NANG_ARTICLE_ORDER,
  CAM_NANG_CATEGORIES,
  camNangArticleOrder,
} from "../src/lib/cam-nang-types.ts";
import { buildSearchHaystack, foldText, tokenizeSearchQuery } from "../src/lib/cam-nang-fold.ts";
import { MAU_THU_TEMPLATE_ORDER, mauThuTemplateOrder } from "../src/lib/mau-thu/order.ts";

const ROOT = process.cwd();
const ARTICLES_DIR = path.join(ROOT, "content", "tro-ly", "articles");
const CURATED_FAQ_PATH = path.join(ROOT, "content", "tro-ly", "faq-curated.json");
const MAU_THU_DIR = path.join(ROOT, "src", "lib", "mau-thu");

function parseFrontmatter(md) {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return {};
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    const v = line.slice(i + 1).trim();
    try {
      meta[k] = JSON.parse(v);
    } catch {
      meta[k] = v;
    }
  }
  return meta;
}

function loadReviewedArticles() {
  const out = new Map();
  for (const f of fs.readdirSync(ARTICLES_DIR)) {
    if (!f.endsWith(".md")) continue;
    const meta = parseFrontmatter(fs.readFileSync(path.join(ARTICLES_DIR, f), "utf8"));
    if (meta.status === "reviewed" && meta.kind === "guide" && typeof meta.id === "string") {
      out.set(meta.id, meta);
    }
  }
  return out;
}

function loadTemplateSlugs() {
  const slugs = new Set();
  for (const f of fs.readdirSync(MAU_THU_DIR)) {
    if (!f.startsWith("templates-")) continue;
    const txt = fs.readFileSync(path.join(MAU_THU_DIR, f), "utf8");
    for (const m of txt.matchAll(/\bid:\s*"([a-z0-9-]+)"/g)) slugs.add(m[1]);
  }
  return slugs;
}

test("all 38 cam-nang guide articles parse cleanly with valid single-line JSON sources", () => {
  const articles = loadReviewedArticles();
  assert.equal(articles.size, 38, "Expected all 38 reviewed cam-nang articles to parse");
  assert.ok(articles.has("mietrecht-maengel-auszug"), "Expected mietrecht-maengel-auszug article");
  assert.ok(articles.has("strom-gas-vertrag"), "Expected strom-gas-vertrag article");
  for (const [id, meta] of articles) {
    assert.ok(Array.isArray(meta.sources) && meta.sources.length > 0, `Article ${id} should have parsed sources array`);
    for (const src of meta.sources) {
      assert.ok(typeof src.url === "string" && src.url.startsWith("http"), `Invalid source url in ${id}`);
      assert.ok(typeof src.title === "string" && src.title.length > 0, `Invalid source title in ${id}`);
    }
  }
});

test("newcomer checklist has 4 phases, 14 tasks in VI/EN/DE, 5 reminders, 30 sources, valid links", () => {
  const articles = loadReviewedArticles();
  const templateSlugs = loadTemplateSlugs();

  assert.equal(NEWCOMER_PHASES.length, 4);
  assert.equal(NEWCOMER_TOTAL_TASKS, 14);
  assert.equal(NEWCOMER_REMINDERS.length, 5);
  assert.equal(NEWCOMER_SOURCES.length, 30);

  const seenTaskIds = new Set();
  for (const phase of NEWCOMER_PHASES) {
    assert.ok(phase.title.vi && phase.title.en && phase.title.de);
    for (const task of phase.tasks) {
      assert.ok(!seenTaskIds.has(task.id), `Duplicate task id: ${task.id}`);
      seenTaskIds.add(task.id);
      assert.ok(task.title.vi && task.title.en && task.title.de, `Missing localized title on ${task.id}`);
      assert.ok(task.detail.vi && task.detail.en && task.detail.de, `Missing localized detail on ${task.id}`);
      assert.ok(articles.has(task.articleId), `Invalid articleId ${task.articleId} on task ${task.id}`);
      if (task.templateId) {
        assert.ok(templateSlugs.has(task.templateId), `Invalid templateId ${task.templateId} on task ${task.id}`);
      }
    }
  }
});

test("curated FAQs JSON has all 72 trilingual items with valid categories, articleIds, laws and sources", () => {
  const articles = loadReviewedArticles();
  const validCategories = new Set([
    "cu-tru",
    "hoc-nghe-du-hoc",
    "lao-dong-tai-chinh",
    "y-te-bao-hiem",
    "doi-song-nha-o",
  ]);
  const curated = JSON.parse(fs.readFileSync(CURATED_FAQ_PATH, "utf8"));
  assert.equal(curated.length, 72, "Expected all 72 curated FAQs");

  const seenIds = new Set();
  for (const f of curated) {
    assert.ok(!seenIds.has(f.id), `Duplicate FAQ id ${f.id}`);
    seenIds.add(f.id);
    assert.ok(validCategories.has(f.category), `Invalid category ${f.category} on ${f.id}`);
    assert.ok(articles.has(f.articleId), `Invalid articleId ${f.articleId} on ${f.id}`);
    assert.ok(f.question?.vi && f.question?.en && f.question?.de, `Missing trilingual question on ${f.id}`);
    assert.ok(f.answer?.vi && f.answer?.en && f.answer?.de, `Missing trilingual answer on ${f.id}`);
    assert.ok(Array.isArray(f.laws) && Array.isArray(f.sources) && Array.isArray(f.keywords));
  }

  // Spot-check curated-only high-value topics
  assert.ok(seenIds.has("papiere-reisepass-verloren"));
  assert.ok(seenIds.has("papiere-kind-geboren"));
  assert.ok(seenIds.has("leben-deutschlandticket-kuendigen"));
  assert.ok(seenIds.has("nhao-nam-moc-giam-tien-thue"));
  assert.ok(seenIds.has("tien-hop-dong-dien-gas"));
  assert.ok(seenIds.has("tien-tu-choi-thua-ke-no"));
  assert.ok(seenIds.has("arbeit-dang-ky-tu-kinh-doanh"));
});

test("law updates have valid ISO dates and valid articleIds", () => {
  const articles = loadReviewedArticles();
  const updates = listCamNangUpdates();
  assert.ok(updates.length >= 13, "Expected existing + new 2026–2027 updates");
  for (const u of updates) {
    assert.match(u.effective, /^\d{4}-\d{2}-\d{2}$/, `Invalid effective date on ${u.title}`);
    assert.ok(articles.has(u.articleId), `Invalid articleId ${u.articleId} on update ${u.title}`);
  }
});

test("CAM_NANG_ARTICLE_ORDER covers all 38 reviewed articles in lifecycle order without duplicates", () => {
  const articles = loadReviewedArticles();
  const orderSet = new Set(CAM_NANG_ARTICLE_ORDER);
  assert.equal(orderSet.size, CAM_NANG_ARTICLE_ORDER.length, "Duplicate ID in CAM_NANG_ARTICLE_ORDER");
  assert.equal(CAM_NANG_ARTICLE_ORDER.length, articles.size, "Expected 1-to-1 match with 38 reviewed articles");
  for (const id of articles.keys()) {
    assert.ok(orderSet.has(id), `Article ${id} is missing from CAM_NANG_ARTICLE_ORDER`);
  }

  // Kiểm tra các bài cùng nhóm nằm liền nhau theo đúng thứ tự CAM_NANG_CATEGORIES
  const catIndex = new Map(CAM_NANG_CATEGORIES.map((c, i) => [c.id, i]));
  let prevCatIdx = -1;
  for (const id of CAM_NANG_ARTICLE_ORDER) {
    const meta = articles.get(id);
    const idx = catIndex.get(meta.category);
    assert.ok(idx !== undefined, `Unknown category ${meta.category} on ${id}`);
    assert.ok(idx >= prevCatIdx, `Article ${id} (${meta.category}) appears out of category order`);
    prevCatIdx = idx;
  }

  // Kiểm tra đầu/cuối vòng đời của từng nhóm
  assert.ok(camNangArticleOrder("anmeldung") < camNangArticleOrder("verlaengerung"));
  assert.ok(camNangArticleOrder("niederlassungserlaubnis") < camNangArticleOrder("einbuergerung"));
  assert.ok(camNangArticleOrder("einbuergerung") < camNangArticleOrder("abmeldung-beitragserstattung"));
  assert.ok(camNangArticleOrder("arbeitsrechte-grundlagen") < camNangArticleOrder("lohn"));
  assert.ok(camNangArticleOrder("lohn") < camNangArticleOrder("kuendigung"));
  assert.ok(camNangArticleOrder("krankenversicherung") < camNangArticleOrder("arztbesuch"));
  assert.ok(camNangArticleOrder("wohnung") < camNangArticleOrder("mietrecht-maengel-auszug"));
  assert.ok(camNangArticleOrder("mietrecht-maengel-auszug") < camNangArticleOrder("nebenkostenabrechnung"));
  assert.ok(camNangArticleOrder("nebenkostenabrechnung") < camNangArticleOrder("strom-gas-vertrag"));
});

test("MAU_THU_TEMPLATE_ORDER covers all 38 templates in workflow order without duplicates", () => {
  const topLevelSlugs = new Set();
  for (const f of fs.readdirSync(MAU_THU_DIR)) {
    if (!f.startsWith("templates-")) continue;
    const txt = fs.readFileSync(path.join(MAU_THU_DIR, f), "utf8");
    for (const m of txt.matchAll(/^\s{4}id:\s*"([a-z0-9-]+)",\s*\n\s{4}category:/gm)) {
      topLevelSlugs.add(m[1]);
    }
  }
  const orderSet = new Set(MAU_THU_TEMPLATE_ORDER);
  assert.equal(orderSet.size, MAU_THU_TEMPLATE_ORDER.length, "Duplicate ID in MAU_THU_TEMPLATE_ORDER");
  assert.equal(MAU_THU_TEMPLATE_ORDER.length, topLevelSlugs.size, "Expected 1-to-1 match with 38 templates");
  for (const slug of topLevelSlugs) {
    assert.ok(orderSet.has(slug), `Template ${slug} is missing from MAU_THU_TEMPLATE_ORDER`);
  }

  // Kiểm tra thứ tự vòng đời các mẫu trọng tâm
  assert.ok(mauThuTemplateOrder("xin-lich-gia-han-the") < mauThuTemplateOrder("khieu-nai-quyet-dinh-widerspruch"));
  assert.ok(mauThuTemplateOrder("cv-thu-xin-viec") < mauThuTemplateOrder("xin-nghi-viec"));
  assert.ok(mauThuTemplateOrder("xin-nghi-viec") < mauThuTemplateOrder("xin-giay-chung-nhan-lam-viec"));
  assert.ok(mauThuTemplateOrder("xin-giay-xac-nhan-chu-nha") < mauThuTemplateOrder("cham-dut-hop-dong-thue-nha"));
  assert.ok(mauThuTemplateOrder("de-nghi-mo-tai-khoan-basiskonto") < mauThuTemplateOrder("phan-doi-thu-doi-no-inkasso"));
  assert.ok(mauThuTemplateOrder("to-khai-anmeldung") < mauThuTemplateOrder("to-khai-krankenkasse"));
});

test("facts.short (optional) stays concise <= 28 chars on most article cards", () => {
  const articles = loadReviewedArticles();
  assert.equal(articles.size, 38);
  let withShort = 0;
  for (const [id, meta] of articles) {
    assert.ok(meta.facts && typeof meta.facts === "object", `Missing facts in ${id}`);
    if (meta.facts.short === undefined) continue;
    assert.equal(typeof meta.facts.short, "string", `facts.short must be a string in ${id}`);
    const s = meta.facts.short.trim();
    assert.ok(s.length >= 4 && s.length <= 28, `facts.short out of range (${s.length}) in ${id}: "${s}"`);
    withShort++;
  }
  assert.ok(withShort >= 30, `only ${withShort} articles have facts.short`);
});

test("cam-nang-fold matches multi-word non-adjacent queries and all umlaut variants", () => {
  assert.equal(foldText("Führerschein § 16b Đổi"), "fuehrerschein § 16b doi");

  const hay = buildSearchHaystack("Đổi bằng lái xe Việt Nam sang Đức (Führerschein umschreiben) — § 31 FeV");
  for (const q of ["führerschein", "fuehrerschein", "fuhrerschein", "đổi bằng lái đức", "doi bang fev"]) {
    const tokens = tokenizeSearchQuery(q);
    assert.ok(tokens.length > 0);
    assert.ok(tokens.every((t) => hay.includes(t)), `Expected query "${q}" to match haystack`);
  }

  const hayVisa = buildSearchHaystack("Gia hạn thẻ cư trú tại Đức (Aufenthaltstitel) · visa, Fiktionsbescheinigung");
  const visaTokens = tokenizeSearchQuery("gia hạn visa");
  assert.ok(visaTokens.every((t) => hayVisa.includes(t)), 'Expected "gia hạn visa" to match non-adjacent tokens');
});
