import fs from "node:fs";
import path from "node:path";
import {
  CAM_NANG_CATEGORIES,
  camNangArticleOrder,
  type CamNangArticle,
  type CamNangCategory,
  type CamNangCategoryId,
  type CamNangFacts,
  type CamNangFaqItem,
  type CamNangHeading,
  type CamNangLawExcerpt,
  type CamNangSource,
  type CamNangStep,
  type CamNangSummary,
  type CamNangVocabItem,
  type PracticeLink,
} from "./cam-nang-types";

export * from "./cam-nang-types";

export const CAM_NANG_OG_IMAGE = {
  url: "/og/cam-nang.png",
  width: 1200,
  height: 630,
  alt: "Cẩm nang cuộc sống & thủ tục tại Đức cho người Việt – HalloVN",
};

const KB_DIR = path.join(process.cwd(), "content", "tro-ly");
const ARTICLES_DIR = path.join(KB_DIR, "articles");
const LAWS_DIR = path.join(KB_DIR, "laws");

const VALID_CATEGORIES = new Set<CamNangCategoryId>(CAM_NANG_CATEGORIES.map((c) => c.id));

const FALLBACK_CATEGORY: Record<string, CamNangCategoryId> = {
  anmeldung: "cu-tru",
  verlaengerung: "cu-tru",
  niederlassungserlaubnis: "cu-tru",
  einbuergerung: "cu-tru",
  familiennachzug: "cu-tru",
  "reisen-ausland": "cu-tru",
  "abmeldung-beitragserstattung": "cu-tru",
  "aufenthaltszweck-wechsel": "cu-tru",
  "deutschkurs-foerderung": "hoc-nghe-du-hoc",
  "arbeiten-studium-16b": "hoc-nghe-du-hoc",
  "betriebswechsel-16a": "hoc-nghe-du-hoc",
  "anerkennung-abschluss": "hoc-nghe-du-hoc",
  "bab-bafoeg": "hoc-nghe-du-hoc",
  "pruefungen-ihk-hwk": "hoc-nghe-du-hoc",
  "arbeitsrechte-grundlagen": "lao-dong-tai-chinh",
  lohn: "lao-dong-tai-chinh",
  krank: "lao-dong-tai-chinh",
  steuererklaerung: "lao-dong-tai-chinh",
  kindergeld: "lao-dong-tai-chinh",
  kuendigung: "lao-dong-tai-chinh",
  mutterschutz: "lao-dong-tai-chinh",
  krankenversicherung: "y-te-bao-hiem",
  arztbesuch: "y-te-bao-hiem",
  haftpflichtversicherung: "y-te-bao-hiem",
  "notruf-nummern": "y-te-bao-hiem",
  "zahnarzt-bonusheft": "y-te-bao-hiem",
  "fuehrerschein-umschreiben": "doi-song-nha-o",
  "mietrecht-maengel-auszug": "doi-song-nha-o",
  nebenkostenabrechnung: "doi-song-nha-o",
  "strom-gas-vertrag": "doi-song-nha-o",
  rundfunkbeitrag: "doi-song-nha-o",
  "schufa-auskunft": "doi-song-nha-o",
  wohnung: "doi-song-nha-o",
  "handy-internetvertrag": "doi-song-nha-o",
  "basiskonto-sperrkonto": "doi-song-nha-o",
  "inkasso-mahnbescheid": "doi-song-nha-o",
  "fristen-uebersicht": "doi-song-nha-o",
  muell: "doi-song-nha-o",
};

export const camNangCategoryPath = (id: CamNangCategoryId) => `/cam-nang/chu-de/${id}`;

export function isCamNangCategory(raw: string): raw is CamNangCategoryId {
  return VALID_CATEGORIES.has(raw as CamNangCategoryId);
}

/** Parse frontmatter theo đúng định dạng của tools/tro-ly/scripts/lib.mjs */
function parseFrontmatter(md: string): { meta: Record<string, unknown>; body: string } {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { meta: {}, body: md };
  const meta: Record<string, unknown> = {};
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
  return { meta, body: md.slice(m[0].length) };
}

/** Tạo anchor slug tiếng Việt không dấu ổn định cho các mục H2 */
export function headingSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function lawFileForUrl(url: string): string | null {
  try {
    const u = new URL(url);
    if (!u.hostname.endsWith("gesetze-im-internet.de")) return null;
    const m = u.pathname.match(/^\/([^/]+)\/([^/]+)\.html$/);
    if (!m) return null;
    return path.join(LAWS_DIR, `${m[1]}__${m[2].replace(/^_+/, "")}.md`);
  } catch {
    return null;
  }
}

function loadLawExcerpts(sources: CamNangSource[]): CamNangLawExcerpt[] {
  const excerpts: CamNangLawExcerpt[] = [];
  const seen = new Set<string>();
  const MAX_LEN = 1800;

  for (const src of sources) {
    const file = lawFileForUrl(src.url);
    if (!file || seen.has(file) || !fs.existsSync(file)) continue;
    seen.add(file);
    try {
      const raw = fs.readFileSync(file, "utf8");
      const { meta, body } = parseFrontmatter(raw);
      const cleaned = body
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
      if (!cleaned) continue;
      const truncated = cleaned.length > MAX_LEN;
      let excerpt = cleaned;
      if (truncated) {
        const cut = cleaned.slice(0, MAX_LEN);
        const lastBreak = Math.max(cut.lastIndexOf("\n\n"), cut.lastIndexOf(". "));
        excerpt = `${(lastBreak > MAX_LEN * 0.6 ? cut.slice(0, lastBreak + 1) : cut).trimEnd()}…`;
      }
      excerpts.push({
        title: (typeof meta.title === "string" && meta.title.trim()) || src.title,
        url: (typeof meta.url === "string" && meta.url.trim()) || src.url,
        fetched: typeof meta.fetched === "string" ? meta.fetched : undefined,
        excerpt,
        truncated,
      });
    } catch {
      // bỏ qua file luật lỗi đọc
    }
  }
  return excerpts;
}

function parseArticleFile(filePath: string): CamNangArticle | null {
  let raw: string;
  try {
    raw = fs.readFileSync(filePath, "utf8");
  } catch {
    return null;
  }
  const { meta, body: rawBody } = parseFrontmatter(raw);
  if (meta.status !== "reviewed" || meta.kind !== "guide") return null;

  const id = typeof meta.id === "string" ? meta.id.trim() : path.basename(filePath, ".md");
  const title = typeof meta.title === "string" ? meta.title.trim() : "";
  if (!id || !title) return null;

  const rawCategory = typeof meta.category === "string" ? meta.category.trim() : "";
  const category: CamNangCategoryId = VALID_CATEGORIES.has(rawCategory as CamNangCategoryId)
    ? (rawCategory as CamNangCategoryId)
    : (FALLBACK_CATEGORY[id] ?? "doi-song-nha-o");

  // Bỏ comment HTML & dòng H1 đầu bài (vì trang đã hiển thị <h1> trong PageHeader)
  const body = rawBody
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/^\s*#\s+[^\n]+\n+/, "")
    .trim();

  const headings: CamNangHeading[] = [];
  const usedIds = new Map<string, number>();
  for (const line of body.split(/\r?\n/)) {
    const m = line.match(/^##\s+(.+)$/);
    if (!m) continue;
    const text = m[1].trim();
    const base = headingSlug(text) || "muc";
    const count = usedIds.get(base) ?? 0;
    usedIds.set(base, count + 1);
    headings.push({ id: count === 0 ? base : `${base}-${count + 1}`, text });
  }

  const wordCount = body.split(/\s+/).filter(Boolean).length;
  const readingMinutes = Math.max(3, Math.round(wordCount / 220));

  const summary = typeof meta.summary === "string" ? meta.summary.trim() : "";
  const seoTitle = typeof meta.seoTitle === "string" && meta.seoTitle.trim() ? meta.seoTitle.trim() : title;
  const seoDescription =
    typeof meta.seoDescription === "string" && meta.seoDescription.trim() ? meta.seoDescription.trim() : summary;

  const keywords = Array.isArray(meta.keywords) ? meta.keywords.filter((x): x is string => typeof x === "string") : [];
  const laws = Array.isArray(meta.laws) ? meta.laws.filter((x): x is string => typeof x === "string") : [];

  const vocab: CamNangVocabItem[] = Array.isArray(meta.vocab)
    ? meta.vocab
        .filter((v): v is Record<string, unknown> => !!v && typeof v === "object")
        .map((v): CamNangVocabItem => {
          const article: CamNangVocabItem["article"] =
            v.article === "der" || v.article === "die" || v.article === "das" ? v.article : undefined;
          return {
            term: typeof v.term === "string" ? v.term.trim() : "",
            article,
            meaning: typeof v.meaning === "string" ? v.meaning.trim() : "",
          };
        })
        .filter((v) => v.term && v.meaning)
    : [];

  const faq: CamNangFaqItem[] = Array.isArray(meta.faq)
    ? meta.faq
        .filter((f): f is Record<string, unknown> => !!f && typeof f === "object")
        .map((f): CamNangFaqItem => ({
          q: typeof f.q === "string" ? f.q.trim() : "",
          a: typeof f.a === "string" ? f.a.trim() : "",
        }))
        .filter((f) => f.q && f.a)
    : [];

  const str = (x: unknown) => (typeof x === "string" ? x.trim() : "");
  const rawFacts = meta.facts && typeof meta.facts === "object" ? (meta.facts as Record<string, unknown>) : null;
  const facts: CamNangFacts | null = rawFacts
    ? {
        deadline: str(rawFacts.deadline) || "—",
        duration: str(rawFacts.duration) || "—",
        cost: str(rawFacts.cost) || "—",
        ...(str(rawFacts.short) ? { short: str(rawFacts.short) } : {}),
      }
    : null;

  const steps: CamNangStep[] = Array.isArray(meta.steps)
    ? meta.steps
        .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
        .map((s): CamNangStep => ({ title: str(s.t), detail: str(s.d), ...(str(s.law) ? { law: str(s.law) } : {}) }))
        .filter((s) => s.title)
    : [];

  const sources: CamNangSource[] = Array.isArray(meta.sources)
    ? meta.sources
        .filter((s): s is Record<string, unknown> => !!s && typeof s === "object")
        .map((s): CamNangSource => {
          const tier: CamNangSource["tier"] = s.tier === "law" || s.tier === "official" ? s.tier : undefined;
          return {
            url: typeof s.url === "string" ? s.url.trim() : "",
            title: typeof s.title === "string" ? s.title.trim() : "",
            tier,
          };
        })
        .filter((s) => s.url && s.title)
    : [];

  return {
    id,
    category,
    title,
    seoTitle,
    summary,
    seoDescription,
    updated: typeof meta.updated === "string" ? meta.updated.trim() : "2026-12-03",
    keywords,
    laws,
    readingMinutes,
    wordCount,
    facts,
    steps,
    body,
    headings,
    vocab,
    faq,
    sources,
    lawExcerpts: loadLawExcerpts(sources),
  };
}

let cache: { list: CamNangArticle[]; byId: Map<string, CamNangArticle>; slugs: Set<string> } | null = null;

function loadAll() {
  if (cache && process.env.NODE_ENV === "production") {
    return cache;
  }
  const catOrder = new Map(CAM_NANG_CATEGORIES.map((c) => [c.id, c.order]));
  const list: CamNangArticle[] = [];
  if (fs.existsSync(ARTICLES_DIR)) {
    for (const file of fs.readdirSync(ARTICLES_DIR).filter((f) => f.endsWith(".md")).sort()) {
      const article = parseArticleFile(path.join(ARTICLES_DIR, file));
      if (article) list.push(article);
    }
  }
  list.sort(
    (a, b) =>
      (catOrder.get(a.category) ?? 99) - (catOrder.get(b.category) ?? 99) ||
      camNangArticleOrder(a.id) - camNangArticleOrder(b.id) ||
      a.title.localeCompare(b.title, "vi"),
  );
  const byId = new Map(list.map((a) => [a.id, a]));
  const slugs = new Set(byId.keys());
  const result = { list, byId, slugs };
  if (process.env.NODE_ENV === "production") cache = result;
  return result;
}

function toSummary(a: CamNangArticle): CamNangSummary {
  return {
    id: a.id,
    category: a.category,
    title: a.title,
    seoTitle: a.seoTitle,
    summary: a.summary,
    seoDescription: a.seoDescription,
    updated: a.updated,
    keywords: a.keywords,
    laws: a.laws,
    factShort: a.facts?.short,
    readingMinutes: a.readingMinutes,
    wordCount: a.wordCount,
  };
}

export function listCamNangSummaries(category?: CamNangCategoryId): CamNangSummary[] {
  const all = loadAll().list;
  return (category ? all.filter((a) => a.category === category) : all).map(toSummary);
}

export function listCamNangSlugs(): Set<string> {
  return loadAll().slugs;
}

export function getCamNangArticle(slug: string): CamNangArticle | null {
  return loadAll().byId.get(slug) ?? null;
}

export function getCamNangCategory(id: CamNangCategoryId): CamNangCategory | undefined {
  return CAM_NANG_CATEGORIES.find((c) => c.id === id);
}

export function getAdjacentCamNang(slug: string): { prev: CamNangSummary | null; next: CamNangSummary | null } {
  const all = loadAll().list;
  const i = all.findIndex((a) => a.id === slug);
  if (i < 0) return { prev: null, next: null };
  return {
    prev: i > 0 ? toSummary(all[i - 1]) : null,
    next: i + 1 < all.length ? toSummary(all[i + 1]) : null,
  };
}

function lawCodes(laws: string[]): Set<string> {
  const out = new Set<string>();
  for (const law of laws) {
    const trimmed = law.trim().toLowerCase();
    if (trimmed) out.add(trimmed);
    const tokens = trimmed.split(/\s+/);
    const code = tokens[tokens.length - 1];
    if (code && /^[a-zäöüß]{2,}$/i.test(code)) out.add(code);
  }
  return out;
}

export function getRelatedCamNang(slug: string, category: CamNangCategoryId, limit = 3): CamNangSummary[] {
  const { byId } = loadAll();
  const cur = byId.get(slug);
  const curOrder = camNangArticleOrder(slug);
  const curLaws = cur ? lawCodes(cur.laws) : new Set<string>();
  const curKeywords = new Set((cur?.keywords ?? []).map((k) => k.trim().toLowerCase()).filter(Boolean));

  const candidates = listCamNangSummaries().filter((a) => a.id !== slug);
  return candidates
    .map((cand) => {
      let score = 0;
      if (cand.category === category) {
        score += 20;
        score += Math.max(0, 6 - Math.abs(camNangArticleOrder(cand.id) - curOrder));
      }
      if (curLaws.size > 0) {
        for (const lc of lawCodes(cand.laws)) {
          if (curLaws.has(lc)) score += 5;
        }
      }
      if (curKeywords.size > 0) {
        for (const kw of cand.keywords) {
          if (curKeywords.has(kw.trim().toLowerCase())) score += 3;
        }
      }
      return { cand, score };
    })
    .sort((a, b) => b.score - a.score || camNangArticleOrder(a.cand.id) - camNangArticleOrder(b.cand.id))
    .slice(0, limit)
    .map((x) => x.cand);
}

/** Gợi ý 2 công cụ học tập liên quan mật thiết nhất trên HalloVN cho mỗi bài cẩm nang */
export function practiceLinksForArticle(id: string, category: CamNangCategoryId): PracticeLink[] {
  if (id === "fuehrerschein-umschreiben") {
    return [
      {
        href: "/lai-xe",
        title: "Ôn thi lý thuyết lái xe Đức (1.700+ câu)",
        subtitle: "Bản dịch tiếng Việt, giải thích luật và thi thử 30 câu chấm điểm lỗi như TÜV/DEKRA",
        kind: "laixe",
      },
      {
        href: "/lai-xe/hoc",
        title: "Học lý thuyết lái xe theo chương",
        subtitle: "Đọc lướt đáp án hoặc luyện từng chủ đề Grundstoff & Zusatzstoff hạng B",
        kind: "laixe",
      },
    ];
  }
  if (id === "einbuergerung" || id === "niederlassungserlaubnis") {
    return [
      {
        href: "/leben-in-deutschland",
        title: "Ôn thi Leben in Deutschland / Einbürgerungstest",
        subtitle: "Đủ 300 câu chung + 10 câu riêng theo bang (BAMF), thi thử 33 câu chuẩn mốc 17/33 đậu",
        kind: "lid",
      },
      {
        href: "/tieng-duc/trinh-do/b1",
        title: "Luyện nghe nói tiếng Đức trình độ B1",
        subtitle: "Rèn phản xạ nghe nói thực tế cho mốc chứng chỉ B1 định cư và nhập tịch",
        kind: "tieng-duc",
      },
    ];
  }
  if (id === "arztbesuch" || id === "krankenversicherung" || id === "krank" || id === "zahnarzt-bonusheft" || id === "notruf-nummern") {
    return [
      {
        href: "/vocab/decks/wortschatz-pflege",
        title: "Từ vựng tiếng Đức y tế & điều dưỡng",
        subtitle: "Tra cứu & ôn từ vựng sức khoẻ, khám bệnh bằng tiếng Đức có phát âm và SRS",
        kind: "vocab",
      },
      {
        href: "/tieng-duc",
        title: "Luyện nghe hội thoại đời sống tại Đức",
        subtitle: "Shadowing & chép chính tả từ video người bản xứ theo trình độ A1–C2",
        kind: "tieng-duc",
      },
    ];
  }
  if (category === "hoc-nghe-du-hoc") {
    return [
      {
        href: "/tieng-duc",
        title: "Luyện nghe nói tiếng Đức qua video thật",
        subtitle: "Shadowing từng câu, chép chính tả và lưu từ mới vào sổ ôn SRS",
        kind: "tieng-duc",
      },
      {
        href: "/ngu-phap",
        title: "Ngữ pháp tiếng Đức A1–B2 (58 bài)",
        subtitle: "Hệ thống 9 chương ngữ pháp giải thích tiếng Việt, tô màu 4 Cách & bài tập nhanh",
        kind: "ngu-phap",
      },
    ];
  }
  if (category === "cu-tru") {
    return [
      {
        href: "/leben-in-deutschland",
        title: "Ôn thi Leben in Deutschland (BAMF)",
        subtitle: "460 câu hỏi về hệ thống pháp luật, chính trị và xã hội Đức kèm bản dịch tiếng Việt",
        kind: "lid",
      },
      {
        href: "/vocab",
        title: "Kho từ vựng Goethe A1–B2 & SRS",
        subtitle: "Học từ vựng kèm giống der/die/das, số nhiều và câu ví dụ ứng dụng",
        kind: "vocab",
      },
    ];
  }
  return [
    {
      href: "/tieng-duc",
      title: "Luyện nghe nói tiếng Đức qua video (A1–C2)",
      subtitle: "Nâng phản xạ giao tiếp khi làm việc với cơ quan, ngân hàng và chủ nhà tại Đức",
      kind: "tieng-duc",
    },
    {
      href: "/ngu-phap",
      title: "Ngữ pháp tiếng Đức A1–B2",
      subtitle: "58 bài giải thích cặn kẽ bằng tiếng Việt giúp đọc hiểu giấy tờ và viết email chuẩn xác",
      kind: "ngu-phap",
    },
  ];
}
