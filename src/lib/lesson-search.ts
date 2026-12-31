import "server-only";
import { corpusRevision, lessonsRevision, publishedLessonSegments } from "./db";
import { corpusSources } from "./corpus-db";
import { allDeckWords } from "./decks";
import {
  adjFormList,
  cleanLemma,
  formsOf,
  looksLikeVerb,
  matchForms,
  splitQuery,
  strongVerbs,
  tokenizeDe,
  undoTelex,
  verbFormList,
  type Forms,
  type Tok,
} from "./german-forms";
import { clipSpan, mergeIntoSentences } from "./subtitles";
import { timeSlicer } from "./time-slice";

/**
 * Tìm một từ / cụm từ trong lời thoại của mọi bài công khai ("Có trong bài học" ở bảng tra từ + ô tra từ vựng)
 * và trong kho câu (video / tập podcast chỉ để tra — lib/corpus.ts) cho trang /tra-cau.
 * Chỉ mục nằm trong RAM (hơn một triệu câu, dựng mất nhiều giây): dựng sẵn lúc server khởi động (instrumentation.ts), dựng lại
 * ở nền khi bài học / kho câu đổi, trong lúc đó vẫn tìm bằng bản cũ. Chia lát ngắn nên server không đứng. Không gọi AI.
 */

// src = vị trí nguồn (bài học / video kho câu) trong chỉ mục · opens = mở đầu câu mới (từ đầu viết hoa không hẳn là danh từ)
// start / end: giây trong video / tập (trình phát lần lượt trên /tra-cau; bài học còn mở được bằng số thứ tự câu)
type Unit = { src: number; idx: number; text: string; opens: boolean; start: number; end: number };
type LessonMeta = { type: "lesson"; id: number; title: string; slug: string; level: string; videoId: string; audioUrl: string | null };
type CorpusMeta = { type: "youtube" | "podcast"; sourceId: string; title: string; channel: string; audioUrl: string | null };
type Index = {
  rev: string;
  sources: (LessonMeta | CorpusMeta)[];
  units: Unit[];
  postings: Map<string, number[]>; // từ (chữ thường) → các câu chứa nó, tăng dần
  verbs: string[]; // mọi nguyên mẫu đã biết — tra ngược dạng chia chưa có trong bảng
  reverse: Map<string, string>; // dạng chia → dạng từ điển ("auftaucht" → "auftauchen")
  results: Map<string, SentenceSearch>;
  builtAt: number;
};

/** `de` = câu, từ tìm được bọc **…**; `idx` = số thứ tự câu trong màn học (từ 0) */
type SentenceHit = { idx: number; de: string };
/** Một bài có từ cần tìm: câu tiêu biểu (dễ đọc nhất) + `more` = các câu khác theo thứ tự trong bài; `count` = tổng số câu */
export type LessonHit = { lessonId: number; slug: string; title: string; level: string; count: number; more: SentenceHit[] } & SentenceHit;
export type LessonSearch = { word: string; lessons: number; sentences: number; items: LessonHit[] };

/** Câu trong video / tập của kho câu: `start` / `end` = giờ của câu, `from` / `until` = đoạn cần phát (không lẫn câu kế bên) */
type TimedHit = { start: number; end: number; from: number; until: number; de: string };
export type CorpusHit = { type: "youtube" | "podcast"; sourceId: string; title: string; channel: string; audioUrl: string | null; count: number; more: TimedHit[] } & TimedHit;
/** Câu bài học trên /tra-cau: thêm mốc giây + nguồn phát (YouTube `videoId`, bài podcast có `audioUrl`) cho trình phát lần lượt */
type TimedLessonHit = { type: "lesson"; lessonId: number; slug: string; title: string; level: string; videoId: string; audioUrl: string | null; count: number; more: (SentenceHit & TimedHit)[] } & SentenceHit &
  TimedHit;
/** Kết quả trang /tra-cau: bài học lẫn kho câu, xếp chung theo câu dễ đọc. `sources` = tổng số bài + video / tập */
export type SentenceSearch = { word: string; sources: number; sentences: number; items: (TimedLessonHit | CorpusHit)[] };

/** Số bài mỗi lần tải; còn nữa thì gọi tiếp với `offset` */
const PAGE = 20;
const MAX_MORE = 50; // từ quá phổ biến ("haben") có cả trăm câu trong một bài
const MAX_RESULTS = 100;
const LEVEL_RANK: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
const SENTENCE_END = /[.!?…]["»«“”'’)]*$/;

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Tăng khi đổi cấu trúc chỉ mục: chỉ mục cũ còn trên globalThis (dev nạp lại code) thì bị dựng lại */
const SHAPE = 3;
const g = globalThis as unknown as { __lessonSearch?: Index; __lessonSearchBuild?: Promise<Index> };
/** Dựng lại cách lần trước ít nhất chừng này: sửa nhiều bài liền nhau không làm server dựng liên tục */
const REBUILD_GAP_MS = 60_000;
const REST_MS = 8; // dựng lại ở nền: làm một lát, nghỉ một lát

/** Chỉ mục dùng được ngay (có thể cũ hơn dữ liệu một chút); cũ hoặc chưa có thì cho dựng ở nền. undefined = server vừa bật, chưa dựng xong */
function current(): Index | undefined {
  const ix = g.__lessonSearch?.rev.startsWith(`${SHAPE}:`) ? g.__lessonSearch : undefined;
  if (!ix) void build(0).catch(() => {});
  else if (ix.rev !== revision() && Date.now() - ix.builtAt > REBUILD_GAP_MS) void build(REST_MS).catch(() => {});
  return ix;
}

const revision = () => `${SHAPE}:${lessonsRevision()}:${corpusRevision()}`;

/** Mỗi lúc chỉ dựng một lượt, ai cần thì chờ chung */
function build(restMs: number): Promise<Index> {
  g.__lessonSearchBuild ??= buildIndex(restMs)
    .then((ix) => (g.__lessonSearch = ix))
    .catch((e) => {
      console.error("[lesson-search] không dựng được chỉ mục:", (e as Error).message);
      throw e;
    })
    .finally(() => {
      g.__lessonSearchBuild = undefined;
    });
  return g.__lessonSearchBuild;
}

const index = async (): Promise<Index> => current() ?? build(0);

/** Đã tìm được ngay chưa (trang /tra-cau không chờ trên server khi chưa) — chưa thì bắt đầu dựng luôn */
export const searchReady = () => !!current();

async function buildIndex(restMs: number): Promise<Index> {
  const slice = timeSlicer(restMs);
  const rev = revision();

  const sources: Index["sources"] = [];
  const units: Unit[] = [];
  const postings: Index["postings"] = new Map();
  const infinitives = new Set<string>();
  const add = (src: number, list: { text: string; start: number; end: number }[]) => {
    let opens = true;
    list.forEach((s, idx) => {
      const u = units.push({ src, idx, text: s.text, opens, start: s.start, end: s.end }) - 1;
      opens = SENTENCE_END.test(s.text);
      for (const t of tokenizeDe(s.text)) {
        const w = t.w.toLowerCase();
        const list = postings.get(w);
        if (!list) postings.set(w, [u]);
        else if (list[list.length - 1] !== u) list.push(u);
        if (looksLikeVerb(t.w)) infinitives.add(t.w);
      }
    });
  };
  for (const { segments, ...meta } of publishedLessonSegments()) {
    add(sources.push({ type: "lesson", ...meta }) - 1, mergeIntoSentences(segments).map(({ text, start, end }) => ({ text, start, end })));
    if (slice.due()) await slice.rest();
  }
  for (const { sentences, sourceId, kind, title, channel, audioUrl } of corpusSources()) {
    add(sources.push({ type: kind, sourceId, title, channel, audioUrl }) - 1, sentences.map(([start, end, text]) => ({ start, end, text })));
    if (slice.due()) await slice.rest();
  }
  return { rev, sources, units, postings, ...(await reverseForms(postings, infinitives, slice)), results: new Map(), builtAt: Date.now() };
}

/** Bảng dạng chia → dạng từ điển, ưu tiên: từ trong các bộ từ vựng, động từ bất quy tắc, rồi nguyên mẫu gặp trong lời thoại */
async function reverseForms(postings: Index["postings"], infinitives: Set<string>, slice: ReturnType<typeof timeSlicer>): Promise<Pick<Index, "reverse" | "verbs">> {
  const out = new Map<string, string>();
  const verbs = new Set<string>();
  const others: [string, string[]][] = [];
  for (const w of allDeckWords()) {
    if (slice.due()) await slice.rest();
    const { word } = cleanLemma(w.word);
    if (!word || /\s/.test(word)) continue;
    const key = word.toLowerCase();
    if (!out.has(key) || word === key) out.set(key, word); // có cả "Aufstehen" lẫn "aufstehen" → lấy động từ
    if (looksLikeVerb(word)) verbs.add(word);
    else if (word === word.toLowerCase()) others.push([word, adjFormList(word)]);
    else if (w.plural) others.push([word, [w.plural, `${w.plural}n`]]);
  }
  const put = (form: string, lemma: string) => {
    const k = form.toLowerCase();
    if (!out.has(k) && postings.has(k)) out.set(k, lemma);
  };
  const strong = strongVerbs();
  for (const v of strong) {
    out.set(v, v);
    for (const f of verbFormList(v)) if (!out.has(f)) out.set(f, v);
  }
  for (const v of verbs) {
    if (slice.due()) await slice.rest();
    for (const f of verbFormList(v)) put(f, v);
  }
  for (const [lemma, forms] of others) for (const f of forms) put(f, lemma);
  // Ngắn trước: "tauchen" nhận "tauchten" làm dạng chia, nên "tauchten" không bị coi là một động từ riêng
  for (const v of [...infinitives].sort((a, b) => a.length - b.length)) {
    if (slice.due()) await slice.rest();
    if (out.has(v)) continue;
    out.set(v, v);
    verbs.add(v);
    for (const f of verbFormList(v)) put(f, v);
  }
  return { reverse: out, verbs: [...verbs] };
}

/** Gõ khi đang bật Telex: "àutauchen" → "auftauchen" (chỉ nhận khi ra từ có thật) */
function fixTelex(ix: Index, typed: string): string {
  const known = (x: string) => ix.reverse.has(x) || ix.postings.has(x);
  return known(typed.toLowerCase()) ? typed : (undoTelex(typed).find(known) ?? typed);
}

/** Dạng từ điển của từ người dùng gõ; không đoán được thì giữ nguyên */
function baseOf(ix: Index, word: string): string {
  const w = word.toLowerCase();
  // Dạng chia không có trong bài nào ("aufgetaucht") thì không nằm trong bảng → thử chia các động từ cùng chữ đầu
  return ix.reverse.get(w) ?? ix.verbs.find((v) => v[0] === w[0] && verbFormList(v).includes(w)) ?? word;
}

type Query = { word: string; forms: Forms } | { word: string; phrase: string[] };

function resolve(ix: Index, q: string, lemma: string): Query | null {
  // Bảng tra từ đã có dạng từ điển (AI cho) → dùng luôn; "der Kunde, -n" / "in der Lage sein" chỉ lấy khi là một từ
  if (lemma) {
    const { word, article } = cleanLemma(lemma.split(/[,;/]/)[0]);
    if (word && !/\s/.test(word)) return { word, forms: formsOf(word, { noun: article, strict: true }) };
  }
  const typed = cleanLemma(q);
  const article = typed.article;
  const word = typed.word.split(" ").map((w) => fixTelex(ix, w)).join(" ");
  if (word.length < 2) return null;
  if (/\s/.test(word)) {
    const sep = splitQuery(word); // "taucht auf"
    if (sep) {
      const inf = sep.particle + baseOf(ix, sep.verb);
      if (looksLikeVerb(inf)) return { word: inf, forms: formsOf(inf, { strict: true }) };
    }
    return { word, phrase: word.toLowerCase().split(" ") };
  }
  if (article) return { word, forms: formsOf(word, { noun: true }) };
  const base = baseOf(ix, word);
  const forms = formsOf(base);
  if (!forms.joined.has(word.toLowerCase())) forms.joined.set(word.toLowerCase(), "any"); // dạng người dùng gõ luôn được tìm
  return { word: base, forms };
}

function phraseHits(toks: Tok[], phrase: string[]): number[][] {
  const out: number[][] = [];
  for (let i = 0; i + phrase.length <= toks.length; i++) {
    if (phrase.every((p, k) => toks[i + k].w.toLowerCase() === p)) out.push(phrase.map((_, k) => i + k));
  }
  return out;
}

function bold(text: string, toks: Tok[], parts: number[]): string {
  let out = text;
  for (const p of [...new Set(parts)].sort((a, b) => b - a)) {
    const { at, len } = toks[p];
    out = `${out.slice(0, at)}**${out.slice(at, at + len)}**${out.slice(at + len)}`;
  }
  return out;
}

/** Câu dễ đọc làm ví dụ: 5–14 từ, trọn câu; điểm thấp hơn = tốt hơn */
function awkward(unit: Unit, words: number, whole: boolean): number {
  return (words < 5 ? 5 - words : words > 14 ? words - 14 : 0) + (unit.opens ? 0 : 2) + (whole ? 0 : 2);
}

/** `not` = bài đang mở (không gợi ý lại chính nó) */
export async function searchLessons(q: string, { lemma = "", not = 0, offset = 0 }: { lemma?: string; not?: number; offset?: number } = {}): Promise<LessonSearch> {
  const { word, sources, sentences, items } = await searchAll(q, lemma, not, false);
  const lessons = items as TimedLessonHit[]; // chỉ bài học → chỉ giữ các trường của API cũ
  return {
    word,
    lessons: sources,
    sentences,
    items: lessons.slice(offset, offset + PAGE).map(({ lessonId, slug, title, level, idx, de, count, more }) => ({ lessonId, slug, title, level, idx, de, count, more })),
  };
}

/** Trang /tra-cau: mọi câu có từ / cụm từ trong bài học lẫn kho câu, `PAGE` nguồn mỗi lần */
export async function searchSentences(q: string, { offset = 0 }: { offset?: number } = {}): Promise<SentenceSearch> {
  const all = await searchAll(q, "", 0, true);
  return { ...all, items: all.items.slice(offset, offset + PAGE) };
}

/** Dạng từ điển của từ người dùng gõ ("aufgestanden" → "aufstehen") — để ô tra tìm được cả trong các bộ từ. Chỉ mục chưa dựng xong → giữ nguyên từ, không bắt ô tra chờ */
export function dictionaryForm(q: string): string {
  const ix = current();
  return (ix && resolve(ix, q, "")?.word) ?? q;
}

async function searchAll(q: string, lemma: string, not: number, corpus: boolean): Promise<SentenceSearch> {
  const ix = await index();
  const cacheKey = `${q}|${lemma}|${not}|${corpus ? 1 : 0}`;
  const cached = ix.results.get(cacheKey);
  if (cached) return cached;

  const query = resolve(ix, q, lemma);
  if (!query) return { word: q, sources: 0, sentences: 0, items: [] };

  // Các câu có thể khớp, lấy từ chỉ mục
  const candidates = new Set<number>();
  if ("phrase" in query) {
    const lists = query.phrase.map((p) => ix.postings.get(p) ?? []);
    for (const u of lists.reduce((a, b) => (b.length < a.length ? b : a))) candidates.add(u);
  } else {
    for (const f of query.forms.joined.keys()) for (const u of ix.postings.get(f) ?? []) candidates.add(u);
    for (const f of query.forms.split?.verbs ?? []) for (const u of ix.postings.get(f) ?? []) candidates.add(u);
  }

  type Hit = SentenceHit & { score: number; u: number; last: number }; // u…last = vị trí câu trong chỉ mục (last = u + 1 khi ghép nửa sau)
  const bySource = new Map<number, Hit[]>(); // vị trí nguồn trong chỉ mục → các câu
  let sentences = 0;
  const slice = timeSlicer(); // từ rất phổ biến ("sein") có cả trăm nghìn câu
  for (const u of candidates) {
    if (slice.due()) await slice.rest();
    const unit = ix.units[u];
    const source = ix.sources[unit.src];
    if (source.type === "lesson" ? source.id === not : !corpus) continue;
    let text = unit.text;
    let last = u;
    let toks = tokenizeDe(text);
    if (!toks.length) continue;
    toks[0].first = unit.opens;
    const own = toks.length;
    let hits = "phrase" in query ? phraseHits(toks, query.phrase) : matchForms(toks, query.forms).map((h) => h.parts);
    // Câu dài bị cắt đôi để luyện nói: tiền tố tách có thể nằm ở nửa sau → xem cả nửa sau
    const next = ix.units[u + 1];
    if (!hits.length && !("phrase" in query) && query.forms.split && next?.src === unit.src && !next.opens && !toks[own - 1].stop) {
      const joined = `${text} ${next.text}`;
      const more = tokenizeDe(joined);
      more[0].first = unit.opens;
      hits = matchForms(more, query.forms).filter((h) => h.split && h.from < own).map((h) => h.parts);
      if (hits.length) {
        [text, toks] = [joined, more];
        last = u + 1;
      }
    }
    if (!hits.length) continue;
    sentences++;
    const score = awkward(unit, toks.length, SENTENCE_END.test(text));
    const hit: Hit = { idx: unit.idx, de: bold(text, toks, hits.flat()), score, u, last };
    const list = bySource.get(unit.src);
    if (list) list.push(hit);
    else bySource.set(unit.src, [hit]);
  }

  const rank = (m: LessonMeta | CorpusMeta) => (m.type === "lesson" ? (LEVEL_RANK[m.level] ?? 9) : 9);
  const grouped = [...bySource].map(([at, list]) => {
    const best = list.reduce((a, b) => (b.score < a.score || (b.score === a.score && b.idx < a.idx) ? b : a));
    const more = list.filter((h) => h !== best).sort((a, b) => a.idx - b.idx);
    return { meta: ix.sources[at], at, best, more };
  });
  // Chỉ bài học: bài dễ trước, cùng trình độ thì câu dễ đọc trước.
  // Có kho câu (/tra-cau): câu dễ đọc trước, ngang nhau thì bài học (có bản dịch, luyện được) trước video kho câu
  grouped.sort((a, b) =>
    corpus
      ? a.best.score - b.best.score || rank(a.meta) - rank(b.meta) || a.at - b.at
      : rank(a.meta) - rank(b.meta) || a.best.score - b.best.score || a.at - b.at,
  );
  const items: SentenceSearch["items"] = grouped.map(({ meta, best, more }) => {
    const count = more.length + 1;
    const timed = (h: Hit): TimedHit => {
      // Chỉ câu cùng nguồn mới là câu kế bên
      const lo = ix.units[h.u - 1]?.src === ix.units[h.u].src ? h.u - 1 : h.u;
      const near = ix.units.slice(lo, h.last + 2).filter((x) => x.src === ix.units[h.u].src);
      const { from, until } = clipSpan(near, h.u - lo, h.last - lo, meta.type === "lesson");
      return { start: ix.units[h.u].start, end: ix.units[h.last].end, from: r3(from), until: r3(until), de: h.de };
    };
    if (meta.type === "lesson") {
      const { id, type, title, slug, level, videoId, audioUrl } = meta;
      const at = (h: Hit) => ({ idx: h.idx, ...timed(h) });
      return { type, lessonId: id, slug, title, level, videoId, audioUrl, ...at(best), count, more: more.slice(0, MAX_MORE).map(at) };
    }
    return { ...meta, ...timed(best), count, more: more.slice(0, MAX_MORE).map(timed) };
  });
  const result = { word: query.word, sources: items.length, sentences, items };
  if (ix.results.size >= MAX_RESULTS) ix.results.delete(ix.results.keys().next().value!);
  ix.results.set(cacheKey, result);
  return result;
}
