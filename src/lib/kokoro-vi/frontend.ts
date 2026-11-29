import {
  germanWordToIpa,
  isGermanAcronym,
  isGermanClauseWord,
  isGermanWord,
  isPriorityGermanWord,
  spellGermanAcronym,
} from './german-g2p';
import { normalizeVietnameseSpeech } from './normalize-text';

export const FRONTEND_REVISION = 'sea-seap-v2-independent-kokoro-adapter-v9';
export interface FrontendChunk {
  readonly text: string;
  readonly phonemes: string;
  readonly tokens: readonly number[];
}

/** Reader for the public SEA-G2P SEAP dictionary format, not a vendor lexicon.
 * Format attribution: pnnbao97/sea-g2p src/core/dict.rs (Apache-2.0).
 * Context routing and model adaptation below are an experimental independent
 * frontend; they do not claim equivalence to upstream vig2p.
 */
export class SeaDictionary {
  private readonly view: DataView;
  private readonly decoder = new TextDecoder('utf-8', { fatal: true });
  constructor(private readonly bytes: Uint8Array<ArrayBuffer>) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (
      bytes.length < 48 ||
      new TextDecoder().decode(bytes.subarray(0, 4)) !== 'SEAP' ||
      this.u32(4) !== 2
    )
      throw new Error('A pinned SEAP v2 dictionary is required.');
    for (const [countAt, offsetAt, stride] of [
      [8, 20, 4],
      [12, 24, 8],
      [16, 28, 12],
    ]) {
      if (
        countAt === undefined ||
        offsetAt === undefined ||
        stride === undefined ||
        this.u32(offsetAt) + this.u32(countAt) * stride > bytes.length
      )
        throw new Error('Invalid SEAP index bounds.');
    }
  }
  private u32(at: number): number {
    return this.view.getUint32(at, true);
  }
  private string(id: number): string {
    if (id >= this.u32(8)) throw new Error('Invalid dictionary string ID.');
    const start = 48 + this.u32(this.u32(20) + id * 4);
    const end = this.bytes.indexOf(0, start);
    if (start < 48 || end < start || end - start > 4096)
      throw new Error('Invalid dictionary string.');
    return this.decoder.decode(this.bytes.subarray(start, end));
  }
  private search(word: string, common: boolean): readonly string[] | null {
    const stride = common ? 12 : 8;
    const position = this.u32(common ? 28 : 24);
    let low = 0,
      high = this.u32(common ? 16 : 12) - 1;
    while (low <= high) {
      const mid = Math.floor((low + high) / 2),
        at = position + mid * stride;
      const key = this.string(this.u32(at));
      if (key === word)
        return common
          ? [this.string(this.u32(at + 4)), this.string(this.u32(at + 8))]
          : [this.string(this.u32(at + 4))];
      if (key < word) low = mid + 1;
      else high = mid - 1;
    }
    return null;
  }
  lookupEntry(
    word: string,
  ):
    | { kind: 'common'; vi: string; en: string }
    | { kind: 'single'; ipa: string; isEn: boolean }
    | null {
    const key = word.toLowerCase().normalize('NFC');
    const common = this.search(key, true);
    if (common && common[0] !== undefined && common[1] !== undefined) {
      return { kind: 'common', vi: common[0], en: common[1] };
    }
    const single = this.search(key, false)?.[0];
    if (single !== undefined) {
      return { kind: 'single', ipa: single, isEn: single.startsWith('<en>') };
    }
    return null;
  }
  lookup(word: string, preferEnglish = false): string | null {
    const entry = this.lookupEntry(word);
    if (!entry) return null;
    if (entry.kind === 'common') return preferEnglish ? entry.en : entry.vi;
    return entry.ipa;
  }
}

// Authored letter readings for explicit acronyms and OOV spelling. Dictionary
// words retain their lexical readings; warnings identify every spelled OOV.
const LETTERS: Readonly<Record<string, string>> = {
  a: 'eɪ',
  b: 'biː',
  c: 'siː',
  d: 'diː',
  e: 'iː',
  f: 'ɛf',
  g: 'ʤiː',
  h: 'eɪʧ',
  i: 'aɪ',
  j: 'ʤeɪ',
  k: 'keɪ',
  l: 'ɛl',
  m: 'ɛm',
  n: 'ɛn',
  o: 'oʊ',
  p: 'piː',
  q: 'kjuː',
  r: 'ɑːɹ',
  s: 'ɛs',
  t: 'tiː',
  u: 'juː',
  v: 'viː',
  w: 'dʌbəljuː',
  x: 'ɛks',
  y: 'waɪ',
  z: 'ziː',
};
const TONES: Readonly<Record<string, string>> = {
  '1': '→',
  '7': '→',
  '2': '↘',
  '3': '↗',
  ɜ: '↗',
  '4': '↓',
  '5': 'ʔ↗',
  '6': 'ʔ↓',
};

// Names the dictionary lacks or cannot split into English words, in its own phone style.
// ponytail: grows by hand from the spelled-word warnings; a G2P model if the list sprawls.
// Null prototype: a spoken word such as "constructor" must not resolve to an Object method.
export const PRONUNCIATIONS: Readonly<Record<string, string>> = Object.assign(
  Object.create(null) as Record<string, string>,
  {
    qwen: '<en>kwˈɛn',
    ollama: '<en>oʊlˈɑːmə',
    nemotron: '<en>nˈɛmətɹɑːn',
    supabase: '<en>sˈuːpəbeɪs',
    groq: '<en>ɡɹˈɑːk',
    langgraph: '<en>lˈæŋɡɹæf',
    langfuse: '<en>lˈæŋfjuːz',
    runpod: '<en>ɹˈʌnpɑːd',
    'dall-e': '<en>dˈɑːli',
    chatgpt: '<en>ʧˈæt ʤˌiːpˌiːtˈiː',
    openai: '<en>ˈoʊpən eɪ ˈaɪ',
    youtube: '<en>jˈuːtuːb',
    tiktok: '<en>tˈɪktɑːk',
    github: '<en>ɡˈɪthʌb',
    docker: '<en>dˈɑːkɚ',
    kubernetes: '<en>kuːbɚnˈɛtiːz',
    nextjs: '<en>nˈɛkst ʤeɪ ɛs',
    typescript: '<en>tˈaɪpskɹɪpt',
    javascript: '<en>ʤˈɑːvəskɹɪpt',
    python: '<en>pˈaɪθɑːn',
    iphone: '<en>ˈaɪfoʊn',
    ipad: '<en>ˈaɪpæd',
    macbook: '<en>mˈækbʊk',
    macos: '<en>mˈæk oʊ ˈɛs',
    ios: '<en>aɪ oʊ ˈɛs',
    colab: '<en>kˈoʊlæb',
    claude: '<en>klˈɔːd',
    gemini: '<en>ʤˈɛmɪnaɪ',
    deepseek: '<en>dˈiːpsiːk',
    anthropic: '<en>ænθɹˈɑːpɪk',
    perplexity: '<en>pɚplˈɛksɪti',
    whatsapp: '<en>wˈɑːtsæp',
    instagram: '<en>ˈɪnstəɡɹæm',
    facebook: '<en>fˈeɪsbʊk',
    linkedin: '<en>lˈɪŋktɪn',
    telegram: '<en>tˈɛlɪɡɹæm',
    discord: '<en>dˈɪskɔːɹd',
    spotify: '<en>spˈɑːtɪfaɪ',
    netflix: '<en>nˈɛtflɪks',
    wifi: '<en>wˈaɪfaɪ',
    podcast: '<en>pˈɑːdkæst',
    livestream: '<en>lˈaɪvstɹiːm',
    website: '<en>wˈɛbsaɪt',
    paypal: '<en>pˈeɪpæl',
    bitcoin: '<en>bˈɪtkɔɪn',
    // All-caps words said as words, not letters.
    ram: '<en>ɹˈæm',
    sim: '<en>sˈɪm',
    tech: '<en>tˈɛk',
  },
);

/** Acronyms said letter by letter although the dictionary has a (wrong) word reading for them. */
const SPELLED: ReadonlySet<string> = new Set([
  'aws', 'ide', 'otp', 'adk', 'adlc', 'api', 'url', 'pdf', 'vpn', 'gps', 'usb', 'ssd', 'cpu', 'gpu', 'llm', 'tts',
]);

/** Acronyms that collide with normal Vietnamese words (e.g. "ai"/"Ai" = who), so ONLY exact ALL-CAPS is spelled letter by letter. */
const SPELLED_UPPER_ONLY: ReadonlySet<string> = new Set(['AI']);

type Lookup = Pick<SeaDictionary, 'lookup'> & Partial<Pick<SeaDictionary, 'lookupEntry'>>;
const ACRONYM = /^[A-Z]{2,}$/u;
const spell = (word: string): string | null => {
  const letters = Array.from(word.toLowerCase(), (char) => LETTERS[char]);
  return letters.every(Boolean) ? letters.join(' ') : null;
};

/** English reading of a word's parts when the whole word is missing: explicit boundaries
 * (DeepSeek, fine-tuning, GPTModel), else the fewest dictionary words that spell it
 * (openrouter, edwarddonner). Null when it does not split into known parts. */
export function compoundReading(word: string, dictionary: Lookup): string | null {
  const english = (part: string): string | null => {
    const reading = PRONUNCIATIONS[part.toLowerCase()] ?? dictionary.lookup(part, true);
    return reading?.startsWith('<en>') ? adapt(reading, part) : null;
  };
  const parts = word.split(/-|(?<=\p{Ll})(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u).filter(Boolean);
  // Inside an explicit compound a short part's English reading may lack the <en> tag (to, in, e).
  const untagged = (part: string): string | null => {
    const reading = /^[a-z]+$/iu.test(part) ? dictionary.lookup(part, true) : null;
    return reading ? adapt(reading.startsWith('<en>') ? reading : `<en>${reading}`, part) : null;
  };
  if (parts.length > 1) {
    const readings = parts.map((part) =>
      ACRONYM.test(part) ? spell(part) : (english(part) ?? joined(part) ?? untagged(part)),
    );
    return readings.every((reading) => reading !== null) ? readings.join(' ') : null;
  }
  return joined(word);

  // Fewest known English words of three or more letters, by dynamic programming.
  function joined(part: string): string | null {
    const text = part.toLowerCase();
    if (!/^[a-z]{6,24}$/u.test(text)) return null;
    const best: (readonly string[] | null)[] = [[]];
    for (let end = 3; end <= text.length; end++) {
      best[end] = null;
      for (let start = 0; start <= end - 3; start++) {
        const before = best[start];
        if (before === null || before === undefined) continue;
        if (best[end] !== null && best[end]!.length <= before.length + 1) continue;
        const reading = english(text.slice(start, end));
        if (reading !== null) best[end] = [...before, reading];
      }
    }
    const found = best[text.length];
    return found && found.length > 1 ? found.join(' ') : null;
  }
}

const DIGIT_WORDS = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];

/** Loose reading of text the strict reader rejects (see normalizeKokoroText). */
const SOUND_TAG = /\[[^\]\d]{1,30}\]/gu;
const VERSION =
  /(?<=(?:(?<![\p{L}\p{M}\d])[A-Za-z0-9+#]*[A-Z][A-Za-z0-9+#]*|phiên bản|version|bản|(?<![\p{L}\p{M}])v)[\s-]?)(\d+)\.(\d{1,3})(?!\d|[.,]\d)/gu;

function normalizeThousandsSeparators(text: string): string {
  return text
    .replace(/(?<![\p{L}\p{N}.,])([1-9]\d{0,2}(?:\.\d{3})+)(?=(?:,\d+)?(?![\p{L}\p{N}]|\.\d))/gu, (m) =>
      m.replaceAll('.', ''),
    )
    .replace(/(?<![\p{L}\p{N}.,])([1-9]\d{0,2}(?:,\d{3})+)(?=(?:\.\d+)?(?![\p{L}\p{N}]|,\d))/gu, (m) =>
      m.replaceAll(',', ''),
    );
}

function loosen(text: string): string {
  return normalizeThousandsSeparators(
    text
      .replace(/(\p{L})\+\+/gu, '$1 plus plus')
      .replace(/(\p{L})#/gu, '$1 sharp')
      .replace(/(\p{L})(?=\d)|(\d)(?=\p{L})/gu, '$1$2 '),
  )
    .replace(/\d+(?:\.\d+){2,}/gu, (version) => version.split('.').join(' chấm '))
    .replace(/(\d)\s*\/\s*(?=\d)/gu, '$1 trên ')
    .replace(/(\d)\s*[-–]\s*(?=\d)/gu, '$1 đến ')
    .replace(/(?<!\d):|:(?!\d)/gu, ' ')
    .replace(/[-_/\\@#~`*<>[\]{}|^$=+]/gu, ' ');
}

function protectedReading(text: string): string {
  const protectedWords: string[] = [];
  const protectedText = text.replace(/\b[a-z]*[fjwz][a-z]*\b/giu, (word) => {
    protectedWords.push(word);
    return String.fromCharCode(0xe000 + protectedWords.length - 1);
  });
  const normalized = normalizeVietnameseSpeech(protectedText);
  return normalized.replace(
    /[\ue000-\uefff]/gu,
    (marker) => protectedWords[marker.charCodeAt(0) - 0xe000] ?? marker,
  );
}

/**
 * A dub must never refuse a line. Text the strict reader rejects as ambiguous (codes,
 * versions, commands, "C++") is read loosely: digits apart from letters, version dots as
 * "chấm", thousands commas dropped, code punctuation as a pause; finally digit by digit.
 */
export function normalizeKokoroText(text: string): string {
  if (!text.trim() || text.length > 2000)
    throw new Error('Use 1–2000 characters for Kokoro speech.');
  // Caption sound tags ([Music], [Nhạc], [संगीत]) are not speech; a tag-only line is a pause.
  text = text.replace(SOUND_TAG, ' ').trim() || '.';
  // Versions after a product name or "phiên bản" are read with "chấm" (Python 3.12, GLM-5.3, Qwen2.5); a plain
  // decimal after a Vietnamese word keeps "phẩy" (tăng 2.5 lần).
  text = text.replace(VERSION, '$1 chấm $2');
  text = normalizeThousandsSeparators(text);
  try {
    return protectedReading(text);
  } catch {
    // Read it loosely below.
  }
  const loose = loosen(text);
  try {
    return protectedReading(loose);
  } catch {
    return loose
      .replace(/\d/gu, (digit) => ` ${DIGIT_WORDS[Number(digit)]} `)
      .replace(/[^\p{L}\p{M}\s.,!?;]/gu, ' ')
      .replace(/\s+/gu, ' ')
      .trim();
  }
}

function adapt(raw: string, source: string, forceEnglish = false): string {
  const english = forceEnglish || raw.startsWith('<en>');
  let phones = raw
    .replace(/<\/?en>/gu, '')
    .replace(/tʃ/gu, 'ʧ')
    .replace(/dʒ/gu, 'ʤ')
    .replace(/t̪/gu, 't')
    .replace(/ɗ/gu, 'd')
    .replace(/ʐ/gu, 'ʒ')
    .replace(/e-/gu, 'æ')
    .replace(/[\u032a\u0329]/gu, '');
  if (!english) {
    phones = phones.replace(/[1-7ɜ]/gu, (tone) => TONES[tone] ?? tone);
    const word = source.toLowerCase();
    if (word.startsWith('th')) phones = phones.replace('t', 'θ');
    else if (word.startsWith('tr')) phones = phones.replace('ʧ', 'ʈʂ');
    else if (word.startsWith('gi')) phones = phones.replace('z', 'ʝ');
    else if (/^s(?![chklmnptw])/u.test(word)) phones = phones.replace('s', 'ʂ');
  }
  return phones;
}

const VI_DIACRITIC = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/iu;
const CLAUSE_BREAK = /^[.!?;:—…"“”()]+$/u;

type TokenEntry = ReturnType<SeaDictionary['lookupEntry']>;

function readEntry(dictionary: Lookup, word: string): TokenEntry {
  if (typeof dictionary.lookupEntry === 'function') return dictionary.lookupEntry(word);
  const vi = dictionary.lookup(word, false);
  const en = dictionary.lookup(word, true);
  if (vi === null && en === null) return null;
  if (vi !== null && en !== null && vi !== en) return { kind: 'common', vi, en };
  const ipa = vi ?? en!;
  return { kind: 'single', ipa, isEn: ipa.startsWith('<en>') };
}

/** Ngôn ngữ gốc của video được thuyết minh: quyết định từ nước ngoài trong câu tiếng Việt đọc kiểu Đức hay Anh. */
export type ForeignLang = 'de' | 'en';

/** Chuẩn hoá mã ngôn ngữ video (de, de-DE, en-US, a.en…) về gợi ý đọc từ nước ngoài; ngôn ngữ khác → undefined. */
export function toForeignLang(code?: string | null): ForeignLang | undefined {
  const base = String(code ?? '').toLowerCase().replace(/^a\./u, '').split(/[-_]/u)[0];
  return base === 'de' || base === 'en' ? base : undefined;
}

// Tên riêng / danh từ viết hoa (Thomas, Berlin, Kanal) — không phải chữ viết tắt toàn chữ hoa.
const CAPITALIZED = /^\p{Lu}\p{Ll}/u;
// Danh xưng tiếng Anh: chính nó và tên ngay sau (Mr. Beast, Sir Elton) giữ cách đọc Anh trong video tiếng Đức.
const EN_HONORIFICS: ReadonlySet<string> = new Set(['mr', 'mrs', 'ms', 'miss', 'sir']);
// Chữ viết tắt toàn chữ hoa 2–4 ký tự: không có nguyên âm (DPD, GLS) hoặc ≤3 ký tự (EU, USA) → đánh vần.
// NATO, UNESCO… (dài, có nguyên âm) vẫn đọc như một từ.
const SPELLED_ACRONYM = /^(?:[A-ZÄÖÜ]{2,3}|[B-DF-HJ-NP-TV-Z]{4})$/u;
const NOT_SPELLED: ReadonlySet<string> = new Set(['OK']);

export function phonemizeChunks(
  text: string,
  dictionary: Lookup,
  vocab: Readonly<Record<string, number>>,
  options?: { enableGerman?: boolean; foreignLang?: ForeignLang },
): { normalized: string; chunks: readonly FrontendChunk[]; warnings: readonly string[] } {
  const enableGerman = Boolean(options?.enableGerman);
  // Video tiếng Đức: tên riêng/danh từ viết hoa mà từ điển chỉ biết cách đọc tiếng Anh (Thomas, Berlin, Merkel) → đọc kiểu Đức.
  const deVideo = enableGerman && options?.foreignLang === 'de';
  // Video tiếng Anh: chữ viết tắt (ICE, DB, BMW) đánh vần kiểu Anh, không theo bảng chữ cái Đức.
  const enVideo = options?.foreignLang === 'en';
  const normalized = normalizeKokoroText(text),
    warnings: string[] = [],
    chunks: FrontendChunk[] = [];
  // Each inference adds its own leading/trailing quiet and resets prosody, so a
  // cue stays one inference until the phoneme budget forces a split.
  let words: string[] = [],
    raws: string[] = [];
  const length = (items: readonly string[]) => Array.from(items.join(' ')).length;
  const flush = (count = words.length) => {
    const phonemes = raws.slice(0, count).join(' ').trim();
    const text = words.slice(0, count).join(' ');
    words = words.slice(count);
    raws = raws.slice(count);
    if (!phonemes) return;
    chunks.push({
      text,
      phonemes,
      tokens: [
        0,
        ...Array.from(phonemes, (char) => {
          const id = vocab[char];
          if (id === undefined)
            throw new Error(`Unsupported phoneme ${JSON.stringify(char)}. No text was discarded.`);
          return id;
        }),
        0,
      ],
    });
  };
  // Prefer the last sentence end, then clause punctuation, then any word boundary.
  const split = () => {
    for (const boundary of [/[.!?]$/u, /[,;:]$/u])
      for (let index = words.length - 1; index > 0; index--)
        if (boundary.test(words[index - 1] ?? '')) return index;
    return words.length;
  };

  const allTokens = normalized.match(/[\p{L}\p{M}]+(?:['’-][\p{L}\p{M}]+)*|[^\s\p{L}\p{M}]/gu) ?? [];

  // Split into clauses so language context (DE sentence / EN phrase / mixed VI) is accurate per clause.
  type TokenMeta = {
    token: string;
    isWord: boolean;
    clauseId: number;
    entry: TokenEntry;
    hasViDiacritic: boolean;
    isPureVi: boolean;
    isExplicitEn: boolean;
    isCommon: boolean;
    isDePriority: boolean;
    isDeClause: boolean;
    isDeAcronym: boolean;
    /** Video tiếng Đức: từ viết hoa từ điển chỉ có cách đọc Anh → đọc Đức, trừ khi cả cụm là tiếng Anh */
    isDeName: boolean;
    /** Video tiếng Đức: ngôn ngữ cả cụm từ nước ngoài đã bỏ phiếu (ghi đè chế độ của mệnh đề) */
    runLang?: 'de' | 'en';
  };

  let curClause = 0;
  const metas: TokenMeta[] = allTokens.map((token) => {
    const isWord = /^\p{L}/u.test(token);
    if (!isWord) {
      const cid = curClause;
      if (CLAUSE_BREAK.test(token)) curClause++;
      return {
        token,
        isWord: false,
        clauseId: cid,
        entry: null,
        hasViDiacritic: false,
        isPureVi: false,
        isExplicitEn: false,
        isCommon: false,
        isDePriority: false,
        isDeClause: false,
        isDeAcronym: false,
        isDeName: false,
      };
    }
    const lower = token.toLowerCase();
    const hasViDiacritic = VI_DIACRITIC.test(token);
    const hasPron = PRONUNCIATIONS[lower] !== undefined;
    const entry = readEntry(dictionary, token);
    // Video tiếng Đức: mọi chữ viết tắt ngắn (DPD, GLS, EU, USA) đánh vần kiểu Đức, không chỉ danh sách có sẵn
    const isDeAcronym =
      enableGerman &&
      !enVideo &&
      (isGermanAcronym(token) ||
        (deVideo &&
          !hasPron &&
          SPELLED_ACRONYM.test(token) &&
          !NOT_SPELLED.has(token) &&
          !(entry?.kind === 'single' && !entry.isEn)));
    const isDeName =
      deVideo &&
      !hasViDiacritic &&
      !hasPron &&
      !SPELLED.has(lower) &&
      CAPITALIZED.test(token) &&
      (entry === null || (entry.kind === 'single' && entry.isEn));
    const isDePriority = enableGerman && !hasViDiacritic && !isDeAcronym && isPriorityGermanWord(token);
    const isDeClause = enableGerman && !hasViDiacritic && isGermanClauseWord(token);
    const isCommon = !hasViDiacritic && !hasPron && entry?.kind === 'common';
    const isExplicitEn = !hasViDiacritic && !isDePriority && !isDeAcronym && (hasPron || (entry?.kind === 'single' && entry.isEn));
    const isPureVi = hasViDiacritic || (!isDePriority && !isDeAcronym && !hasPron && entry?.kind === 'single' && !entry.isEn);
    return {
      token,
      isWord: true,
      clauseId: curClause,
      entry,
      hasViDiacritic,
      isPureVi,
      isExplicitEn,
      isCommon,
      isDePriority,
      isDeClause,
      isDeAcronym,
      isDeName,
    };
  });

  // Video tiếng Đức: mỗi cụm từ nước ngoài liền nhau (giữa dấu câu / từ có dấu tiếng Việt) tự bỏ phiếu ngôn ngữ.
  // Nhiều từ tiếng Anh viết thường hơn ("Welcome to my channel") → cả cụm đọc Anh, kể cả từ viết hoa;
  // nhiều từ chức năng tiếng Đức hơn ("wie geht es") → cả cụm đọc Đức. Tên riêng đứng cạnh nhau (Thomas Müller) vẫn đọc Đức.
  if (deVideo) {
    let run: TokenMeta[] = [];
    const closeRun = () => {
      if (run.length >= 2) {
        const deVotes = run.filter((m) => m.isDeClause).length;
        const enVotes = run.filter((m) => m.isExplicitEn && !m.isDeClause && !CAPITALIZED.test(m.token)).length;
        if (enVotes >= 1 && enVotes > deVotes) {
          for (const m of run) {
            m.isDeName = false;
            m.runLang = 'en';
          }
        } else if (deVotes >= 1 && deVotes > enVotes) {
          // Từ tiếng Việt không dấu đứng sát tên Đức ("cho Bayern") vẫn đọc tiếng Việt.
          for (const m of run) if (!m.isPureVi) m.runLang = 'de';
        }
      }
      run = [];
    };
    for (const m of metas) {
      if (!m.isWord || m.hasViDiacritic) closeRun();
      else run.push(m);
    }
    closeRun();
    let afterHonorific = false;
    for (const m of metas) {
      if (!m.isWord) continue;
      const honorific = EN_HONORIFICS.has(m.token.toLowerCase());
      if (honorific || afterHonorific) m.isDeName = false;
      afterHonorific = honorific;
    }
  }

  // Compute clause-level German / English modes
  const clauseStats = new Map<
    number,
    { viDiacritics: number; pureVi: number; deStrong: number; deClause: number; enExplicit: number; common: number; words: number }
  >();
  for (const m of metas) {
    if (!m.isWord) continue;
    let st = clauseStats.get(m.clauseId);
    if (!st) {
      st = { viDiacritics: 0, pureVi: 0, deStrong: 0, deClause: 0, enExplicit: 0, common: 0, words: 0 };
      clauseStats.set(m.clauseId, st);
    }
    st.words++;
    if (m.hasViDiacritic) st.viDiacritics++;
    if (m.isPureVi && !m.isDeClause) st.pureVi++;
    if (m.isDePriority || m.isDeAcronym) st.deStrong++;
    if (m.isDeClause) st.deClause++;
    if (m.isExplicitEn && !m.isDeClause) st.enExplicit++;
    if (m.isCommon) st.common++;
  }

  const clauseMode = new Map<number, 'de' | 'en' | 'vi'>();
  for (const [cid, st] of clauseStats) {
    if (enableGerman && st.viDiacritics === 0 && st.pureVi === 0 && (st.deClause >= 2 || (st.deStrong >= 1 && st.deClause >= 1)) && st.deClause + st.deStrong >= st.enExplicit) {
      clauseMode.set(cid, 'de');
    } else if (st.viDiacritics === 0 && st.pureVi === 0 && st.enExplicit >= 1 && st.enExplicit + st.common >= 2) {
      clauseMode.set(cid, 'en');
    } else {
      clauseMode.set(cid, 'vi');
    }
  }

  // Helper: find nearest previous / next word in the same clause (spanning commas for EN phrases/lists)
  const findNeighborWord = (idx: number, dir: -1 | 1): TokenMeta | null => {
    const cid = metas[idx]!.clauseId;
    for (let j = idx + dir; j >= 0 && j < metas.length; j += dir) {
      const m = metas[j]!;
      if (m.clauseId !== cid) return null;
      if (m.isWord) return m;
    }
    return null;
  };

  for (let idx = 0; idx < metas.length; idx++) {
    const m = metas[idx]!;
    const { token } = m;
    let raw: string;
    if (m.isWord) {
      const lower = token.toLowerCase();
      const mode = m.runLang ?? clauseMode.get(m.clauseId) ?? 'vi';
      // Six or more capitals is a shouted word (OPENROUTER, NVIDIA), not letters to spell.
      const acronym = ACRONYM.test(token) && token.length <= 5;
      const pronOverride = PRONUNCIATIONS[lower] ?? null;
      const isSpelled = SPELLED.has(lower) || SPELLED_UPPER_ONLY.has(token);

      // Decide if an ambiguous VI/EN common word should use English IPA in this local context
      let preferEnglish = acronym || mode === 'en';
      if (!preferEnglish && m.isCommon) {
        const prev = findNeighborWord(idx, -1);
        const next = findNeighborWord(idx, 1);
        const prevForeign = Boolean(prev && (prev.isExplicitEn || prev.isCommon));
        const nextForeign = Boolean(next && (next.isExplicitEn || next.isCommon));
        const prevStrongEn = Boolean(prev && prev.isExplicitEn);
        const nextStrongEn = Boolean(next && next.isExplicitEn);
        // Either flanked by EN/common on both sides (e.g. "welcome to my YouTube", "can, man, plan"),
        // or at start/end of a clause directly touching a strong EN word (e.g. "The model", "sign in").
        if (
          (prevForeign && nextForeign && (prevStrongEn || nextStrongEn)) ||
          (!prev && nextStrongEn) ||
          (!next && prevStrongEn)
        ) {
          preferEnglish = true;
        }
      }

      // 1. German acronym (ARD, ZDF, WDR, AOK, GmbH, BMW...)
      if (m.isDeAcronym) {
        raw = spellGermanAcronym(token);
      }
      // 2. German clause mode: read German words via German G2P (keep explicit English brands/acronyms intact)
      else if (mode === 'de' && !pronOverride && !(acronym && !m.isDeAcronym) && !isSpelled) {
        raw = germanWordToIpa(token);
      }
      // 3. Priority German word inside a Vietnamese/mixed sentence (Berlin, Sparkasse, Tagesschau, Rewe, Anmeldung...)
      else if (m.isDePriority && !acronym) {
        raw = germanWordToIpa(token);
      }
      // 3b. German video: capitalized name/noun the dictionary only knows in English (Thomas, Merkel, Kanal, Wien)
      else if (m.isDeName && mode !== 'en') {
        raw = germanWordToIpa(token);
      }
      // 4. Explicit spelled acronyms (AI, API, AWS, URL...)
      else if (isSpelled) {
        raw = Array.from(lower, (char) => LETTERS[char] ?? '').join(' ');
      }
      // 5. Curated English/brand pronunciations
      else if (pronOverride) {
        raw = adapt(pronOverride, token, true);
      }
      // 6. Standard acronym not in English dictionary
      else if (acronym && !(m.entry?.kind === 'single' && m.entry.isEn)) {
        raw = Array.from(lower, (char) => LETTERS[char] ?? '').join(' ');
      }
      // 7. Dictionary lookup (with context-aware preferEnglish & proper adapt flag!)
      else if (m.entry) {
        if (m.entry.kind === 'common') {
          raw = adapt(preferEnglish ? m.entry.en : m.entry.vi, token, preferEnglish);
        } else {
          raw = adapt(m.entry.ipa, token, m.entry.isEn);
        }
      }
      // 8. Out-of-dictionary fallback: try German BEFORE English compound splitting when enableGerman is on
      else if (enableGerman && isGermanWord(token)) {
        raw = germanWordToIpa(token);
      } else {
        const compound = acronym ? null : compoundReading(token, dictionary);
        if (compound !== null) {
          raw = compound;
        } else {
          warnings.push(`Spelled out-of-dictionary token: ${token}`);
          // Letters the voice cannot say (other scripts) are left out rather than failing the line.
          raw = Array.from(lower, (char) => LETTERS[char] ?? '')
            .filter(Boolean)
            .join(' ');
          if (!raw) {
            warnings.push(`Unpronounceable token left out: ${token}`);
            continue;
          }
        }
      }
    } else if (/^[.,!?;:—…"()“”]$/u.test(token)) raw = token;
    else {
      // A stray symbol (a command's "-b", "→", an emoji) is a pause, not a failed line.
      warnings.push(`Symbol left out: ${token}`);
      continue;
    }
    if (Array.from(raw).length > 480) throw new Error('One token exceeds the model context.');
    while (words.length > 0 && length([...raws, raw]) > 480) flush(split());
    words.push(token);
    raws.push(raw);
  }
  flush();
  // Nothing sayable (only symbols): a short pause keeps the line in sequence.
  if (!chunks.length) {
    words.push('.');
    raws.push('.');
    flush();
  }
  return { normalized, chunks, warnings };
}
