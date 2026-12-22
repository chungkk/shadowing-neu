import "server-only";
import { createHash } from "node:crypto";
import { getTranslations, saveTranslations } from "./db";
import { chatJson } from "./translate";

/**
 * Nghĩa từ điển của 1 từ tiếng Đức (tiếng Việt / Anh / Đức đơn giản — theo giao diện app); câu chỉ dùng để chọn đúng nghĩa khi từ có nhiều nghĩa.
 * Chỉ dùng Groq: 120b luân phiên đều các key, 20b dự phòng. Chờ mỗi lượt tối đa 4s (chi tiết 12s).
 * Kết quả lưu trong kho bản dịch (bảng translations, khoá "wordm3:<lang>:…") → mỗi từ trong mỗi câu chỉ hỏi AI 1 lần.
 */

export type WordLang = "vi" | "en" | "de";
export type WordInfo = { word: string; meaning: string };

const prompt = (lang: WordLang) =>
  lang === "de"
    ? 'Du bist ein Lernerwörterbuch für Deutsch. Du bekommst JSON {"word", "sentence"}. ' +
      "Gib die Wörterbuchbedeutung von \"word\" an — nur dieses Wort, nicht den Satz und nicht die Wendung, in der es steht. " +
      "Der Satz dient NUR dazu, bei mehrdeutigen Wörtern die passende Bedeutung zu wählen. " +
      'Gehört das Wort zu einem trennbaren Verb, gilt das ganze Verb ("fängt … an" → anfangen). ' +
      'Besteht "word" aus mehreren Wörtern, erkläre die ganze Wendung. ' +
      "Antworte mit einem einfachen Synonym oder einer ganz kurzen Umschreibung (1–4 Wörter), Verben im Infinitiv. " +
      'Nicht das Wort selbst wiederholen, keine Erklärung. Antworte NUR mit JSON {"meaning": "…"}.'
    : `You are a German learner's dictionary. Input JSON {"word", "sentence"}. ` +
      `Give the dictionary meaning of "word" in ${lang === "vi" ? "Vietnamese" : "English"}: what this word itself means, NOT what the sentence or the surrounding phrase means. ` +
      `Use the sentence ONLY to pick the right sense when the word has several (e.g. "Bank" = bench or bank). ` +
      `Never add anything that comes from other words of the sentence (subject, object, greeting…): "Guten" in "Guten Morgen" → ${lang === "vi" ? '"tốt"' : '"good"'}. ` +
      `For verbs give the base meaning of the infinitive, without tense or person${lang === "vi" ? ' (no "đã", "đang", "sẽ")' : ""}: "ging" → ${lang === "vi" ? '"đi"' : '"to go"'}. ` +
      `If the word is part of a separable verb, give the meaning of the whole verb ("fängt … an" → anfangen). ` +
      `If "word" itself consists of several words, give the meaning of that whole expression. ` +
      `Use the precise, established ${lang === "vi" ? "Vietnamese" : "English"} equivalent that a good dictionary lists, not a word-by-word paraphrase. ` +
      (lang === "vi"
        ? // Qua từ gốc + nghĩa tiếng Anh trước thì mô hình chọn từ tiếng Việt chuẩn hơn ("galoppieren" → gallop → "phi nước đại")
          `Work in this order: "lemma" = German dictionary form, "english" = its precise English equivalent in this sense, ` +
          `"meaning" = the exact Vietnamese word for that same concept, in natural, correct Vietnamese (e.g. galoppieren → gallop → "phi nước đại"). ` +
          `"meaning": 1–4 words, Vietnamese only, no explanations. Reply ONLY with JSON {"lemma": "…", "english": "…", "meaning": "…"}.`
        : `1–4 words, no explanations. Reply ONLY with JSON {"meaning": "…"}.`);

/** Bỏ dấu câu dính hai đầu từ ("galoppierten." → "galoppierten"); cụm từ và chữ viết tắt (z.B.) giữ nguyên */
const bareWord = (word: string) =>
  /\s/.test(word) || /\p{L}\.\p{L}/u.test(word) ? word : word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "") || word;

const isMeaning = (x: unknown): x is { meaning: string } => {
  const m = (x as { meaning?: unknown })?.meaning;
  return typeof m === "string" && !!m.trim();
};

export async function translateWord(rawWord: string, sentence: string, lang: WordLang): Promise<WordInfo> {
  const word = bareWord(rawWord);
  // v2: nghĩa của chính từ đó (câu chỉ để chọn nghĩa), trước đây hay dịch theo cả câu → hỏi lại AI
  // v3: chỉ dùng Groq (Gemini Flash-Lite từng ghi "wittern" → "ánh hơi")
  const key = `wordm3:${lang}:` + createHash("sha1").update(`${word.toLowerCase()}|${sentence.trim()}`).digest("hex");
  const cached = getTranslations([key]).get(key);
  if (cached) return { word, meaning: cached };

  const { meaning, provider } = await chatJson(prompt(lang), { word, sentence }, isMeaning, { prefer: "groq", timeoutMs: 4_000, geminiFallback: true });
  const m = meaning.trim();
  saveTranslations([{ key, text: `${word} | ${sentence}`, translation: m, provider }]);
  return { word, meaning: m };
}

/** Chi tiết cho popup: dạng từ điển, phiên âm IPA, loại từ, ghi chú ngữ pháp, đồng nghĩa, giải thích ngắn, ví dụ đời thường */
export type WordDetail = {
  lemma: string; // "die Aussprache", "sich verabschieden"
  ipa: string; // "/ˈaʊ̯sˌʃpʁaːxə/" ("" nếu là cụm dài)
  pos: string; // loại từ (theo ngôn ngữ giao diện)
  grammar: string; // "Plural: die Aussprachen" / "Infinitiv: verabschieden, Partizip II: verabschiedet"
  explanation: string; // 1–2 câu
  examples: { de: string; tr: string }[]; // từ cần học được bọc **…**; tr = "" khi giao diện tiếng Đức
  synonyms: { word: string; note: string }[]; // từ đồng nghĩa thông dụng trong tiếng Đức + sắc thái ngắn
  // Các nghĩa phổ biến của từ gốc (kiểu từ điển): nghĩa · cấu trúc dùng · ví dụ. current = nghĩa trong câu đang học
  senses: { meaning: string; use: string; de: string; tr: string; current: boolean }[];
  forms: { form: string; note: string }[]; // các dạng quan trọng: "stellt an" — chia ngôi er/sie/es
  tip: string; // mẹo nhớ ngắn ("" nếu không có)
  cues: { cue: string; meaning: string }[]; // từ đi kèm → nghĩa: "Mitarbeiter anstellen" → tuyển dụng
  idiom: { de: string; note: string } | null; // câu nói hay gặp với từ này + sắc thái
};

const detailPrompt = (lang: WordLang) => {
  const L = lang === "vi" ? "Vietnamese (tiếng Việt)" : lang === "en" ? "English" : "simple German (A2)";
  return (
    `You help learners of German. Input JSON {"word", "sentence"}: a word and the sentence it appears in. ` +
    `Reply ONLY with JSON {"lemma", "ipa", "pos", "grammar", "explanation", "examples", "synonyms", "senses", "forms", "tip", "cues", "idiom"}.\n` +
    `OUTPUT LANGUAGE for "pos", "explanation", "tip", every "meaning", "note" and "translation": ${L}. Never use any other language there.\n` +
    `- lemma: German dictionary form (nouns with article, e.g. "die Aussprache"; reflexive/separable verbs as used here, e.g. "sich verabschieden", "anfangen").\n` +
    `- ipa: standard German IPA of EXACTLY the given "word" as written (it is shown right next to it — e.g. "ging" → "/ɡɪŋ/", not the lemma), in slashes, no article, ` +
    `primary stress marked correctly (letter-spelled abbreviations stress the last letter: "EU" → "/eːˈʔuː/"), or "" for multi-word idioms.\n` +
    `- pos: part of speech of the LEMMA only (in ${L}, e.g. "danh từ", "động từ tách", "tính từ") — never add number, case, gender or the form used in the sentence.\n` +
    `- grammar: one short line of key German forms (nouns: plural — or the singular if the word appears in plural; verbs: ALWAYS start with the infinitive, then Präteritum, Partizip II, auxiliary — e.g. "Infinitiv: betrachten, Präteritum: betrachtete, Partizip II: betrachtet, Hilfsverb: haben"; adjectives: comparative), or "".\n` +
    `- explanation: 1–2 short sentences written in ${L}: what the word means in this sentence and how it is typically used. Accurate, plain everyday language.\n` +
    `- examples: 4 short, natural everyday German sentences using the word with the same meaning as in the sentence (vary the forms). ` +
    `Wrap the target word form in **double asterisks**. ` +
    (lang === "de"
      ? `Each item: {"de": "<German sentence>"}.`
      : `Each item: {"de": "<German sentence>", "translation": "<natural translation in ${L}>"}.`) +
    `\n- synonyms: 0–4 common everyday German synonyms (matching the meaning in this sentence), each {"word": "<German synonym, nouns with article>", "note": "<very short nuance or meaning in ${L}, 1–4 words>"}. [] if no close synonym.` +
    `\n- senses: the 1–5 most common meanings of the lemma in everyday German, like a good learner's dictionary — the meaning used in this sentence FIRST with "current": true, the others "current": false. ` +
    `Each item: {"meaning": "<short meaning in ${L}, 1–5 words>", "use": "<ONLY a typical German word pattern with this meaning, German words only, no explanation and no grammar terms, e.g. \"jemanden anstellen\", \"sich anstellen\", \"andere EU-Länder\"; \"\" if none>", ` +
    `"de": "<short natural German example, target word form in **double asterisks**>"` +
    (lang === "de" ? `, "current": <bool>}.` : `, "translation": "<translation in ${L}>", "current": <bool>}.`) +
    ` Only real, common meanings; if the word has just one, give 1 item. Every grammatical claim must be correct.` +
    `\n- forms: 3–6 important forms a learner meets, each {"form": "<German form, e.g. \"stellt an\", \"stellte an\", \"hat angestellt\", \"sich anstellen\">", "note": "<when it is used, in ${L}, e.g. person/tense>"}. For nouns: singular/plural/cases that matter; for adjectives: comparison. [] if not useful.` +
    `\n- tip: one short memory tip in ${L} that helps tell the meanings apart or remember the word (e.g. "look at the word that comes with it"), or "".` +
    `\n- cues: 0–4 typical word combinations that signal a meaning, each {"cue": "<German combination>", "meaning": "<meaning in ${L}>"}.` +
    `\n- idiom: a very common everyday expression or sentence with this word that natives really say, {"de": "<German>", "note": "<meaning and tone in ${L}>"}, or null if none.`
  );
};

const isDetail = (x: unknown): x is WordDetail => {
  const o = x as Record<string, unknown>;
  return (
    !!o &&
    typeof o.lemma === "string" &&
    typeof o.pos === "string" &&
    typeof o.explanation === "string" &&
    Array.isArray(o.examples) &&
    o.examples.length > 0 &&
    o.examples.every((e) => e && typeof (e as { de?: unknown }).de === "string")
  );
};

export async function wordDetail(rawWord: string, sentence: string, lang: WordLang): Promise<WordDetail> {
  const word = bareWord(rawWord);
  // v2: prompt sửa pos (chỉ loại từ của lemma), ipa (đúng dạng đang hiện), use (chỉ mẫu tiếng Đức) → hỏi lại AI
  const key = `wordd2:${lang}:` + createHash("sha1").update(`${word.toLowerCase()}|${sentence.trim()}`).digest("hex");
  const cached = getTranslations([key]).get(key);
  if (cached) {
    try {
      const d = JSON.parse(cached) as WordDetail;
      // Bản lưu cũ thiếu trường mới (senses / forms / ipa / synonyms) → hỏi AI lại 1 lần
      if (Array.isArray(d.senses) && Array.isArray(d.forms) && typeof d.ipa === "string" && Array.isArray(d.synonyms)) {
        return withInfinitive(d);
      }
    } catch {}
  }
  const { provider, ...r } = await chatJson(detailPrompt(lang), { word, sentence }, isDetail, { prefer: "groq", timeoutMs: 12_000, geminiFallback: true });
  const d: WordDetail = {
    lemma: r.lemma.trim(),
    ipa: txt((r as Record<string, unknown>).ipa).slice(0, 120),
    pos: r.pos.trim(),
    grammar: typeof r.grammar === "string" ? r.grammar.trim() : "",
    explanation: r.explanation.trim(),
    examples: r.examples.slice(0, 5).map((e) => {
      const tr = (e as { translation?: unknown }).translation;
      return { de: String(e.de).trim(), tr: lang !== "de" && typeof tr === "string" ? tr.trim() : "" };
    }),
    ...cleanExtras(r as Record<string, unknown>, lang),
  };
  saveTranslations([{ key, text: `${word} | ${sentence}`, translation: JSON.stringify(d), provider }]);
  return withInfinitive(d);
}

/** Lọc danh sách nghĩa AI trả về: đủ trường, tối đa 5, nghĩa trong câu đứng đầu */
function cleanSenses(raw: unknown, lang: WordLang): WordDetail["senses"] {
  if (!Array.isArray(raw)) return [];
  const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const out = raw
    .map((x) => {
      const o = (x ?? {}) as Record<string, unknown>;
      return { meaning: str(o.meaning), use: str(o.use), de: str(o.de), tr: lang === "de" ? "" : str(o.translation), current: o.current === true };
    })
    .filter((s) => s.meaning && s.de)
    .slice(0, 5);
  return out.sort((a, b) => Number(b.current) - Number(a.current));
}

const txt = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Các phần thêm (đồng nghĩa · nghĩa · dạng · mẹo nhớ · từ đi kèm · câu hay gặp) — thiếu / sai kiểu thì bỏ qua phần đó */
function cleanExtras(r: Record<string, unknown>, lang: WordLang): Pick<WordDetail, "synonyms" | "senses" | "forms" | "tip" | "cues" | "idiom"> {
  const list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]).filter((x) => x && typeof x === "object") : []);
  const idiom = r.idiom as Record<string, unknown> | null;
  return {
    synonyms: list(r.synonyms)
      .map((o) => ({ word: txt(o.word), note: txt(o.note) }))
      .filter((s) => s.word)
      .slice(0, 4),
    senses: cleanSenses(r.senses, lang),
    forms: list(r.forms)
      .map((o) => ({ form: txt(o.form), note: txt(o.note) }))
      .filter((f) => f.form)
      .slice(0, 6),
    tip: txt(r.tip),
    cues: list(r.cues)
      .map((o) => ({ cue: txt(o.cue), meaning: txt(o.meaning) }))
      .filter((c) => c.cue && c.meaning)
      .slice(0, 4),
    idiom: idiom && typeof idiom === "object" && txt(idiom.de) ? { de: txt(idiom.de), note: txt(idiom.note) } : null,
  };
}

/** Động từ luôn có "Infinitiv: …" đầu dòng ngữ pháp — kể cả bản đã lưu trước khi prompt yêu cầu (AI quên thì lấy lemma) */
function withInfinitive(d: WordDetail): WordDetail {
  if (!/Partizip|Präteritum/i.test(d.grammar) || /Infinitiv/i.test(d.grammar)) return d;
  return { ...d, grammar: `Infinitiv: ${d.lemma}, ${d.grammar}` };
}

// ---- Danh từ: mạo từ + số ít / số nhiều (sổ từ vựng hiện "der Hund · Pl. die Hunde") ----

export type NounInfo = { gender: "der" | "die" | "das" | "-"; singular: string; plural: string };

const nounPrompt =
  `You help learners of German. Input JSON {"items": [{"word", "sentence"}]}: German words as they appear in a sentence. ` +
  `For EACH item decide whether the word is used as a NOUN in that sentence (including nominalised words like "das Essen"). ` +
  `Reply ONLY with JSON {"items": [{"article", "singular", "plural"}]} in the same order and with the same length. ` +
  `Nouns: "article" = "der" | "die" | "das" of the SINGULAR noun (even if the word appears in plural or another case), ` +
  `"singular" = nominative singular without article (e.g. "Hund"), "plural" = nominative plural without article (e.g. "Hunde"; "" if there is no plural). ` +
  `Not a noun (verbs, adjectives, adverbs, pronouns, phrases…): "article": "", "singular": "", "plural": "".`;

const isNounReply = (n: number) => (x: unknown): x is { items: { article: string; singular: string; plural: string }[] } => {
  const items = (x as { items?: unknown })?.items;
  return (
    Array.isArray(items) &&
    items.length === n &&
    items.every((i) => i && typeof i.article === "string" && typeof i.singular === "string" && typeof i.plural === "string")
  );
};

/**
 * Mạo từ + số ít / số nhiều cho các từ (theo câu chứa từ — "der / die See" tuỳ nghĩa). Không phải danh từ → gender "-".
 * Kết quả lưu trong kho bản dịch (khoá "noun:…", dùng chung mọi người học) → mỗi từ trong mỗi câu chỉ hỏi AI 1 lần.
 */
export async function nounInfo(items: { word: string; sentence: string }[]): Promise<NounInfo[]> {
  const keys = items.map((i) => "noun:" + createHash("sha1").update(`${i.word}|${i.sentence.trim()}`).digest("hex"));
  const cached = getTranslations(keys);
  const out: (NounInfo | null)[] = keys.map((k) => {
    const c = cached.get(k);
    if (!c) return null;
    try {
      return JSON.parse(c) as NounInfo;
    } catch {
      return null;
    }
  });
  const missing = items.map((it, k) => ({ it, k })).filter(({ k }) => !out[k]);
  if (missing.length) {
    const { items: res, provider } = await chatJson(
      nounPrompt,
      { items: missing.map(({ it }) => ({ word: it.word, sentence: it.sentence || it.word })) },
      isNounReply(missing.length),
      { prefer: "large", geminiFallback: true },
    );
    const save: { key: string; text: string; translation: string; provider: string }[] = [];
    missing.forEach(({ it, k }, j) => {
      const a = res[j].article.trim().toLowerCase();
      const info: NounInfo =
        a === "der" || a === "die" || a === "das"
          ? { gender: a, singular: res[j].singular.trim().slice(0, 80), plural: res[j].plural.trim().slice(0, 80) }
          : { gender: "-", singular: "", plural: "" };
      out[k] = info;
      save.push({ key: keys[k], text: `${it.word} | ${it.sentence}`, translation: JSON.stringify(info), provider });
    });
    saveTranslations(save);
  }
  return out as NounInfo[];
}
