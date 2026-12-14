import "server-only";
import { lessonsRevision, publishedLessonSegments } from "./db";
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
import { mergeIntoSentences } from "./subtitles";

/**
 * Tìm một từ trong lời thoại của mọi bài công khai ("Có trong bài học" ở bảng tra từ + ô tra từ vựng).
 * Chỉ mục nằm trong RAM: dựng lần đầu có người tìm, dựng lại khi bài học đổi. Không gọi AI.
 */

type Unit = { lesson: number; idx: number; text: string; opens: boolean }; // opens = mở đầu câu mới (từ đầu viết hoa không hẳn là danh từ)
type LessonMeta = { id: number; title: string; slug: string; level: string };
type Index = {
  rev: number;
  lessons: LessonMeta[];
  units: Unit[];
  postings: Map<string, number[]>; // từ (chữ thường) → các câu chứa nó, tăng dần
  verbs: string[]; // mọi nguyên mẫu đã biết — tra ngược dạng chia chưa có trong bảng
  reverse: Map<string, string>; // dạng chia → dạng từ điển ("auftaucht" → "auftauchen")
  results: Map<string, LessonSearch>;
};

/** `de` = câu, từ tìm được bọc **…**; `idx` = số thứ tự câu trong màn học (từ 0) */
type SentenceHit = { idx: number; de: string };
/** Một bài có từ cần tìm: câu tiêu biểu (dễ đọc nhất) + `more` = các câu khác theo thứ tự trong bài; `count` = tổng số câu */
export type LessonHit = { lessonId: number; slug: string; title: string; level: string; count: number; more: SentenceHit[] } & SentenceHit;
export type LessonSearch = { word: string; lessons: number; sentences: number; items: LessonHit[] };

/** Số bài mỗi lần tải; còn nữa thì gọi tiếp với `offset` */
const PAGE = 20;
const MAX_MORE = 50; // từ quá phổ biến ("haben") có cả trăm câu trong một bài
const MAX_RESULTS = 100;
const LEVEL_RANK: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };
const SENTENCE_END = /[.!?…]["»«“”'’)]*$/;

const g = globalThis as unknown as { __lessonSearch?: Index };

function index(): Index {
  const rev = lessonsRevision();
  if (g.__lessonSearch?.rev === rev) return g.__lessonSearch;

  const lessons: LessonMeta[] = [];
  const units: Unit[] = [];
  const postings: Index["postings"] = new Map();
  const infinitives = new Set<string>();
  for (const { segments, ...meta } of publishedLessonSegments()) {
    const at = lessons.push(meta) - 1;
    let opens = true;
    mergeIntoSentences(segments).forEach((s, idx) => {
      const u = units.push({ lesson: at, idx, text: s.text, opens }) - 1;
      opens = SENTENCE_END.test(s.text);
      for (const t of tokenizeDe(s.text)) {
        const w = t.w.toLowerCase();
        const list = postings.get(w);
        if (!list) postings.set(w, [u]);
        else if (list[list.length - 1] !== u) list.push(u);
        if (looksLikeVerb(t.w)) infinitives.add(t.w);
      }
    });
  }
  g.__lessonSearch = { rev, lessons, units, postings, ...reverseForms(postings, infinitives), results: new Map() };
  return g.__lessonSearch;
}

/** Bảng dạng chia → dạng từ điển, ưu tiên: từ trong các bộ từ vựng, động từ bất quy tắc, rồi nguyên mẫu gặp trong lời thoại */
function reverseForms(postings: Index["postings"], infinitives: Set<string>): Pick<Index, "reverse" | "verbs"> {
  const out = new Map<string, string>();
  const verbs = new Set<string>();
  const others: [string, string[]][] = [];
  for (const w of allDeckWords()) {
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
  for (const v of verbs) for (const f of verbFormList(v)) put(f, v);
  for (const [lemma, forms] of others) for (const f of forms) put(f, lemma);
  // Ngắn trước: "tauchen" nhận "tauchten" làm dạng chia, nên "tauchten" không bị coi là một động từ riêng
  for (const v of [...infinitives].sort((a, b) => a.length - b.length)) {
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
export function searchLessons(q: string, { lemma = "", not = 0, offset = 0 }: { lemma?: string; not?: number; offset?: number } = {}): LessonSearch {
  const all = searchAll(q, lemma, not);
  return { ...all, items: all.items.slice(offset, offset + PAGE) };
}

/** Dạng từ điển của từ người dùng gõ ("aufgestanden" → "aufstehen") — để ô tra tìm được cả trong các bộ từ */
export function dictionaryForm(q: string): string {
  return resolve(index(), q, "")?.word ?? q;
}

function searchAll(q: string, lemma: string, not: number): LessonSearch {
  const ix = index();
  const cacheKey = `${q}|${lemma}|${not}`;
  const cached = ix.results.get(cacheKey);
  if (cached) return cached;

  const query = resolve(ix, q, lemma);
  if (!query) return { word: q, lessons: 0, sentences: 0, items: [] };

  // Các câu có thể khớp, lấy từ chỉ mục
  const candidates = new Set<number>();
  if ("phrase" in query) {
    const lists = query.phrase.map((p) => ix.postings.get(p) ?? []);
    for (const u of lists.reduce((a, b) => (b.length < a.length ? b : a))) candidates.add(u);
  } else {
    for (const f of query.forms.joined.keys()) for (const u of ix.postings.get(f) ?? []) candidates.add(u);
    for (const f of query.forms.split?.verbs ?? []) for (const u of ix.postings.get(f) ?? []) candidates.add(u);
  }

  const byLesson = new Map<number, (SentenceHit & { score: number })[]>(); // vị trí bài trong chỉ mục → các câu
  let sentences = 0;
  for (const u of candidates) {
    const unit = ix.units[u];
    const lesson = ix.lessons[unit.lesson];
    if (lesson.id === not) continue;
    let text = unit.text;
    let toks = tokenizeDe(text);
    if (!toks.length) continue;
    toks[0].first = unit.opens;
    const own = toks.length;
    let hits = "phrase" in query ? phraseHits(toks, query.phrase) : matchForms(toks, query.forms).map((h) => h.parts);
    // Câu dài bị cắt đôi để luyện nói: tiền tố tách có thể nằm ở nửa sau → xem cả nửa sau
    const next = ix.units[u + 1];
    if (!hits.length && !("phrase" in query) && query.forms.split && next?.lesson === unit.lesson && !next.opens && !toks[own - 1].stop) {
      const joined = `${text} ${next.text}`;
      const more = tokenizeDe(joined);
      more[0].first = unit.opens;
      hits = matchForms(more, query.forms).filter((h) => h.split && h.from < own).map((h) => h.parts);
      if (hits.length) [text, toks] = [joined, more];
    }
    if (!hits.length) continue;
    sentences++;
    const score = awkward(unit, toks.length, SENTENCE_END.test(text));
    const hit = { idx: unit.idx, de: bold(text, toks, hits.flat()), score };
    const list = byLesson.get(unit.lesson);
    if (list) list.push(hit);
    else byLesson.set(unit.lesson, [hit]);
  }

  // Bài dễ trước; cùng trình độ thì câu dễ đọc trước
  const items = [...byLesson]
    .map(([at, list]) => {
      const best = list.reduce((a, b) => (b.score < a.score || (b.score === a.score && b.idx < a.idx) ? b : a));
      const more = list.filter((h) => h !== best).sort((a, b) => a.idx - b.idx);
      return { lesson: ix.lessons[at], best, more };
    })
    .sort((a, b) => (LEVEL_RANK[a.lesson.level] ?? 9) - (LEVEL_RANK[b.lesson.level] ?? 9) || a.best.score - b.best.score || b.lesson.id - a.lesson.id)
    .map(({ lesson: { id, ...meta }, best, more }) => ({
      lessonId: id,
      ...meta,
      idx: best.idx,
      de: best.de,
      count: more.length + 1,
      more: more.slice(0, MAX_MORE).map(({ idx, de }) => ({ idx, de })),
    }));
  const result = { word: query.word, lessons: items.length, sentences, items };
  if (ix.results.size >= MAX_RESULTS) ix.results.delete(ix.results.keys().next().value!);
  ix.results.set(cacheKey, result);
  return result;
}
