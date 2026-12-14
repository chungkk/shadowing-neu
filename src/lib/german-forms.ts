/**
 * Nhận dạng một từ tiếng Đức trong lời thoại dù đã chia: auftauchen → "auftaucht", "aufgetaucht", "aufzutauchen",
 * và dạng tách "tauchen … auf". Không dùng AI: quy tắc chia + bảng động từ bất quy tắc.
 * File thuần TypeScript (không import gì) để test được bằng node.
 */

/** Động từ bất quy tắc: nguyên mẫu | ngôi 3 số ít hiện tại ("" = đều) | quá khứ | phân từ II */
const STRONG_RAW = `backen|bäckt|backte|gebacken
befehlen|befiehlt|befahl|befohlen
beginnen||begann|begonnen
beißen||biss|gebissen
bergen|birgt|barg|geborgen
betrügen||betrog|betrogen
biegen||bog|gebogen
bieten||bot|geboten
binden||band|gebunden
bitten||bat|gebeten
blasen|bläst|blies|geblasen
bleiben||blieb|geblieben
braten|brät|briet|gebraten
brechen|bricht|brach|gebrochen
brennen||brannte|gebrannt
bringen||brachte|gebracht
denken||dachte|gedacht
dringen||drang|gedrungen
empfehlen|empfiehlt|empfahl|empfohlen
erschrecken|erschrickt|erschrak|erschrocken
essen|isst|aß|gegessen
fahren|fährt|fuhr|gefahren
fallen|fällt|fiel|gefallen
fangen|fängt|fing|gefangen
finden||fand|gefunden
flechten|flicht|flocht|geflochten
fliegen||flog|geflogen
fliehen||floh|geflohen
fließen||floss|geflossen
fressen|frisst|fraß|gefressen
frieren||fror|gefroren
geben|gibt|gab|gegeben
gehen||ging|gegangen
gelingen||gelang|gelungen
gelten|gilt|galt|gegolten
genießen||genoss|genossen
geschehen|geschieht|geschah|geschehen
gewinnen||gewann|gewonnen
gießen||goss|gegossen
gleichen||glich|geglichen
gleiten||glitt|geglitten
graben|gräbt|grub|gegraben
greifen||griff|gegriffen
halten|hält|hielt|gehalten
hängen||hing|gehangen
heben||hob|gehoben
heißen||hieß|geheißen
helfen|hilft|half|geholfen
kennen||kannte|gekannt
klingen||klang|geklungen
kneifen||kniff|gekniffen
kommen||kam|gekommen
kriechen||kroch|gekrochen
laden|lädt|lud|geladen
lassen|lässt|ließ|gelassen
laufen|läuft|lief|gelaufen
leiden||litt|gelitten
leihen||lieh|geliehen
lesen|liest|las|gelesen
liegen||lag|gelegen
lügen||log|gelogen
meiden||mied|gemieden
messen|misst|maß|gemessen
nehmen|nimmt|nahm|genommen
nennen||nannte|genannt
pfeifen||pfiff|gepfiffen
raten|rät|riet|geraten
reiben||rieb|gerieben
reißen||riss|gerissen
reiten||ritt|geritten
rennen||rannte|gerannt
riechen||roch|gerochen
ringen||rang|gerungen
rufen||rief|gerufen
saufen|säuft|soff|gesoffen
schaffen||schuf|geschaffen
scheiden||schied|geschieden
scheinen||schien|geschienen
schieben||schob|geschoben
schießen||schoss|geschossen
schlafen|schläft|schlief|geschlafen
schlagen|schlägt|schlug|geschlagen
schleichen||schlich|geschlichen
schließen||schloss|geschlossen
schmeißen||schmiss|geschmissen
schmelzen|schmilzt|schmolz|geschmolzen
schneiden||schnitt|geschnitten
schreiben||schrieb|geschrieben
schreien||schrie|geschrien
schreiten||schritt|geschritten
schweigen||schwieg|geschwiegen
schwimmen||schwamm|geschwommen
schwinden||schwand|geschwunden
schwingen||schwang|geschwungen
schwören||schwor|geschworen
sehen|sieht|sah|gesehen
senden||sandte|gesandt
singen||sang|gesungen
sinken||sank|gesunken
sitzen||saß|gesessen
spinnen||spann|gesponnen
sprechen|spricht|sprach|gesprochen
springen||sprang|gesprungen
stechen|sticht|stach|gestochen
stehen||stand|gestanden
stehlen|stiehlt|stahl|gestohlen
steigen||stieg|gestiegen
sterben|stirbt|starb|gestorben
stinken||stank|gestunken
stoßen|stößt|stieß|gestoßen
streichen||strich|gestrichen
streiten||stritt|gestritten
tragen|trägt|trug|getragen
treffen|trifft|traf|getroffen
treiben||trieb|getrieben
treten|tritt|trat|getreten
trinken||trank|getrunken
trügen||trog|getrogen
tun|tut|tat|getan
verderben|verdirbt|verdarb|verdorben
vergessen|vergisst|vergaß|vergessen
verlieren||verlor|verloren
verzeihen||verzieh|verziehen
wachsen|wächst|wuchs|gewachsen
waschen|wäscht|wusch|gewaschen
weichen||wich|gewichen
weisen||wies|gewiesen
wenden||wandte|gewandt
werben|wirbt|warb|geworben
werfen|wirft|warf|geworfen
wiegen||wog|gewogen
winden||wand|gewunden
ziehen||zog|gezogen
zwingen||zwang|gezwungen`;

type Strong = { pres3: string; past: string; part: string };
const STRONG = new Map<string, Strong>(
  STRONG_RAW.split("\n").map((l) => {
    const [inf, pres3, past, part] = l.split("|");
    return [inf, { pres3, past, part }];
  }),
);

/** Động từ chia quá khác thường → ghi thẳng mọi dạng (dạng cuối = phân từ II) */
const IRREGULAR: Record<string, { finite: string; part: string }> = {
  sein: { finite: "bin bist ist sind seid war warst waren wart sei seist seien wäre wärst wären wärt", part: "gewesen" },
  haben: { finite: "habe hab hast hat haben habt hatte hattest hatten hattet hätte hättest hätten hättet", part: "gehabt" },
  werden: { finite: "werde wirst wird werden werdet wurde wurdest wurden wurdet würde würdest würden würdet", part: "geworden" },
  wissen: { finite: "weiß weißt wissen wisst wusste wusstest wussten wusstet wüsste wüsstest wüssten", part: "gewusst" },
  können: { finite: "kann kannst können könnt konnte konntest konnten konntet könnte könntest könnten könntet", part: "gekonnt" },
  müssen: { finite: "muss musst müssen müsst musste musstest mussten musstet müsste müsstest müssten müsstet", part: "gemusst" },
  dürfen: { finite: "darf darfst dürfen dürft durfte durftest durften durftet dürfte dürftest dürften dürftet", part: "gedurft" },
  sollen: { finite: "soll sollst sollen sollt sollte solltest sollten solltet", part: "gesollt" },
  wollen: { finite: "will willst wollen wollt wollte wolltest wollten wolltet", part: "gewollt" },
  mögen: { finite: "mag magst mögen mögt mochte mochtest mochten mochtet möchte möchtest möchten möchtet", part: "gemocht" },
};

// Dài trước ngắn sau: "herausfinden" = heraus + finden, không phải her + ausfinden
const PARTICLES = (
  "auseinander aneinander gegenüber durcheinander zusammen entgegen herunter hinunter herüber hinüber herbei herein hinein heraus hinaus herauf hinauf herum hinterher " +
  "daneben dahin dabei davon voraus voran vorbei vorüber vorwärts rückwärts zurecht zurück weiter wieder nieder kennen spazieren bereit nahe näher hervor umher umhin empor " +
  "fern fest frei teil statt heim hoch fort fehl klar kaputt sicher still leid los weg her hin dar mit nach vor auf aus ab an bei ein zu um durch über unter raus rein runter rauf rüber rum ran vorweg bekannt"
)
  .split(" ")
  .sort((a, b) => b.length - a.length);

/** über- / unter- / durch- / wieder- / um- thường KHÔNG tách; chỉ các động từ này mới tách */
const SOMETIMES = new Set(["über", "unter"]);
const SPLITS_ANYWAY = new Set(
  "untergehen unterbringen unterkommen untertauchen unterordnen überlaufen überkochen überschwappen überstreifen übergreifen übersiedeln".split(" "),
);
const NEVER_SPLITS = new Set("wiederholen umarmen umgeben umfassen umgehen umringen umkreisen durchqueren durchsuchen durchleben durchschauen antworten urteilen".split(" "));

const INSEPARABLE = ["miss", "emp", "ent", "ver", "zer", "be", "er", "ge", "über", "unter", "hinter", "wider", "um", "durch", "voll", "wieder"];
const ADJ_ENDINGS = ["e", "en", "er", "es", "em"];
const VOWEL = /[aeiouäöüy]/;

/** Dạng sinh ra trùng với từ chức năng (meinen → "meine", "meinen") → bỏ, không thì ra toàn câu sai */
const FUNCTION_WORDS = new Set(
  "mein meine meinen meiner meines meinem dein deine deinen sein seine seinen seiner seines seinem ein eine einen einer eines einem kein keine keinen der die das den dem des denen deren dessen und oder aber als also wie dann denn so ihr ihre ihren ihm ihn man wir sie er es ich du mich dich sich uns euch zum zur im am bis seit".split(" "),
);

const isInfinitive = (w: string) => w.length >= 3 && (/(en|eln|ern)$/.test(w) || w === "tun" || w === "sein") && VOWEL.test(w.replace(/e?n$/, "").replace(/e([lr])$/, "$1"));
const umlaut = (s: string) => {
  // Biến âm nguyên âm chính cuối cùng: Haus → Häus, Baum → Bäum, kam → käm
  const i = Math.max(s.lastIndexOf("a"), s.lastIndexOf("o"), s.lastIndexOf("u"), s.lastIndexOf("A"), s.lastIndexOf("O"), s.lastIndexOf("U"));
  if (i < 0) return s;
  const at = /^[aA]$/.test(s[i - 1] ?? "") && s[i].toLowerCase() === "u" ? i - 1 : i;
  const map: Record<string, string> = { a: "ä", o: "ö", u: "ü", A: "Ä", O: "Ö", U: "Ü" };
  return s.slice(0, at) + map[s[at]] + s.slice(at + 1);
};

type Verb = { finite: string[]; participles: string[]; naked?: string[] }; // naked = gốc trơ (mệnh lệnh "komm", quá khứ "fing") — hay trùng danh từ

/** Chia động từ không tách (phần gốc) */
function conjugate(inf: string): Verb {
  const irr = IRREGULAR[inf];
  if (irr) return { finite: irr.finite.split(" "), participles: [irr.part] };

  let strong = STRONG.get(inf);
  if (!strong) {
    // be|kommen, ver|stehen: theo động từ gốc, phân từ không có ge-
    for (const p of INSEPARABLE) {
      if (!inf.startsWith(p)) continue;
      const base = inf.slice(p.length);
      const s = STRONG.get(base);
      if (s) strong = { pres3: s.pres3 && p + s.pres3, past: p + s.past, part: p + s.part.replace(/^ge/, "") };
      else if (IRREGULAR[base]) {
        const b = IRREGULAR[base];
        return { finite: b.finite.split(" ").map((f) => p + f), participles: [p + b.part.replace(/^ge/, "")] };
      }
      if (strong) break;
    }
  }

  const soft = /e[lr]n$/.test(inf); // sammeln, ändern
  const stem = soft || inf === "tun" ? inf.slice(0, -1) : inf.replace(/en$/, "");
  const finite = new Set([inf, stem, `${stem}t`, `${stem}st`, `${stem}et`, `${stem}est`, `${stem}e`]);
  if (/[sßxz]$/.test(stem)) finite.add(`${stem}t`);
  if (soft) finite.add(`${stem.slice(0, -2)}${stem.at(-1)}e`); // ich sammle, ich ändre

  if (!strong) {
    for (const t of ["te", "test", "ten", "tet", "ete", "etest", "eten", "etet"]) finite.add(stem + t);
    const participles = [`${stem}t`, `${stem}et`].flatMap((x) => [x, `ge${x}`]);
    return { finite: [...finite], participles, naked: [stem] };
  }
  if (strong.pres3) {
    finite.add(strong.pres3);
    const p = strong.pres3;
    const root = p.replace(/t$/, "");
    finite.add(/(st|sst|ßt|xt|zt)$/.test(p) ? p : `${root}st`); // du fährst, du liest
    if (inf.endsWith("ten") || inf.endsWith("den")) finite.add(`${p}st`); // du trittst, du hältst
    if (/[ie]/.test(root.replace(/^.*?([aeiouäöü]+)[^aeiouäöü]*$/, "$1")) && !/[äöü]/.test(root)) finite.add(root); // gib!, nimm!
  }
  const past = strong.past;
  if (past.endsWith("te")) for (const e of ["", "st", "n", "t"]) finite.add(past + e);
  else for (const e of ["", "st", "est", "en", "t", "et"]) finite.add(past + e);
  const subj = umlaut(past);
  if (subj !== past || past.endsWith("te")) for (const e of past.endsWith("te") ? ["", "st", "n", "t"] : ["e", "est", "en", "et"]) finite.add(subj + e);
  return { finite: [...finite], participles: [strong.part], naked: [stem, past] };
}

export type Split = { particle: string; base: string };

/** auftauchen → { auf, tauchen }; động từ không tách → null */
export function splitVerb(inf: string): Split | null {
  if (STRONG.has(inf) || IRREGULAR[inf] || NEVER_SPLITS.has(inf)) return null;
  for (const particle of PARTICLES) {
    if (!inf.startsWith(particle)) continue;
    const base = inf.slice(particle.length);
    if (base.length < 3 || !isInfinitive(base)) continue;
    if (SOMETIMES.has(particle) && !SPLITS_ANYWAY.has(inf)) return null;
    return { particle, base };
  }
  return null;
}

/** noun = viết hoa · lower = viết thường (hoặc đầu câu) · mid = chỉ viết thường: "Schlaf" đầu câu là danh từ · any = sao cũng được */
type Kind = "noun" | "lower" | "mid" | "any";
export type Forms = {
  /** Dạng viết liền → cách viết hoa / thường phải có */
  joined: Map<string, Kind>;
  /** Dạng tách: động từ chia + tiền tố ở cuối mệnh đề */
  split: { particle: string; verbs: Set<string> } | null;
  /** Dạng chia của động từ KHÔNG tách: có tiền tố ở cuối mệnh đề thì là từ khác ("er steht auf." ≠ stehen) → bỏ */
  bare: Set<string> | null;
};

const withAdj = (w: string) => [w, ...ADJ_ENDINGS.map((e) => w + e)];

function verbForms(inf: string): { joined: string[]; naked: string[]; split: Forms["split"]; bare: Forms["bare"] } {
  const s = splitVerb(inf);
  const base = conjugate(s?.base ?? inf);
  const pre = s?.particle ?? "";
  const joined = [
    // Viết liền thì không có dạng mệnh lệnh ("fang an!") → "Anfang" luôn là danh từ
    ...base.finite.filter((f) => !pre || f !== base.naked?.[0]).map((f) => pre + f),
    ...base.participles.flatMap((p) => withAdj(pre + p)),
    ...withAdj(`${inf}d`), // schlafend, schlafende
    ...(pre ? [`${pre}zu${s!.base}`] : []),
  ];
  return {
    joined,
    naked: (base.naked ?? []).map((f) => pre + f),
    split: s ? { particle: pre, verbs: new Set(base.finite) } : null,
    // sein, haben, động từ khuyết thiếu hay đi với từ chỉ hướng ở cuối câu mà nghĩa không đổi → không loại
    bare: s || IRREGULAR[inf] ? null : new Set(base.finite),
  };
}

function nounForms(noun: string, plural?: string): string[] {
  const u = umlaut(noun);
  const out = new Set([noun, ...["s", "es", "e", "en", "n", "er", "ern", "nen", "se"].map((e) => noun + e)]);
  if (u !== noun) for (const e of ["", "e", "en", "n", "er", "ern"]) out.add(u + e);
  if (/(um|us|on|a)$/i.test(noun)) out.add(noun.replace(/(um|us|on|a)$/i, "en")); // Museum → Museen, Firma → Firmen
  if (plural) out.add(plural).add(`${plural}n`);
  return [...out];
}

function adjForms(a: string): string[] {
  if (a.length < 3) return [a];
  const stems = new Set([a]);
  if (/e[lr]$/.test(a)) stems.add(a.slice(0, -2) + a.at(-1)); // dunkel → dunkl-, teuer → teur-
  if (a === "hoch") stems.add("hoh");
  const out = new Set(withAdj(a));
  for (const s of stems) {
    for (const e of ADJ_ENDINGS) out.add(s + e);
    if (/(en|eln|ern)$/.test(a)) continue; // có thể là động từ / trạng từ: chỉ đuôi biến cách
    for (const v of new Set([s, umlaut(s)])) {
      const bare = v.replace(/e$/, "");
      for (const f of [`${bare}er`, `${bare}st`, `${bare}est`]) for (const e of ["", ...ADJ_ENDINGS]) out.add(f + e);
    }
  }
  const irr: Record<string, string[]> = { gut: ["besser", "best"], viel: ["mehr", "meist"], gern: ["lieber", "liebst"], hoch: ["höher", "höchst"], nah: ["näher", "nächst"], groß: ["größer", "größt"] };
  for (const s of irr[a] ?? []) for (const f of withAdj(s)) out.add(f);
  return [...out];
}

/** Bỏ mạo từ, "sich", dấu câu, phần trong ngoặc: "sich verabschieden (von)" → "verabschieden" */
export function cleanLemma(raw: string): { word: string; article: boolean } {
  let s = raw.normalize("NFC").replace(/\([^)]*\)/g, " ").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(/\s+/g, " ").trim();
  const noun = /^(der|die|das)\s+(?=\S)/i.test(s);
  s = s.replace(/^(der|die|das|sich|etwas|jemanden|jemandem|etw|jdn|jdm)\s+(?=\S)/i, "").replace(/^(der|die|das|sich)\s+(?=\S)/i, "");
  return { word: s, article: noun };
}

/**
 * Mọi dạng của từ. `strict` = từ chắc chắn là dạng từ điển viết đúng hoa / thường (bảng tra từ);
 * không strict = người dùng tự gõ, có thể gõ thường cả danh từ.
 */
export function formsOf(word: string, opts: { noun?: boolean; strict?: boolean; plural?: string } = {}): Forms {
  const joined: Forms["joined"] = new Map();
  const put = (w: string, kind: Kind) => {
    const k = w.toLowerCase();
    if (FUNCTION_WORDS.has(k) && k !== word.toLowerCase()) return;
    const old = joined.get(k);
    joined.set(k, old && old !== kind ? "any" : kind);
  };
  const capital = /^\p{Lu}/u.test(word);
  const lower = word.toLowerCase();
  const asNoun = opts.noun || capital;
  let split: Forms["split"] = null;
  let bare: Forms["bare"] = null;

  if (asNoun || !opts.strict) {
    const n = lower.charAt(0).toUpperCase() + lower.slice(1);
    for (const f of nounForms(n, opts.plural)) put(f, "noun");
  }
  if (!asNoun || (!opts.strict && !opts.noun)) {
    if (isInfinitive(lower)) {
      const v = verbForms(lower);
      for (const f of v.joined) put(f, v.naked.includes(f) ? "mid" : "lower");
      ({ split, bare } = v);
    }
    for (const f of adjForms(lower)) put(f, "lower");
  }
  if (!opts.strict) joined.set(lower, "any");
  return { joined, split, bare };
}

export type Tok = { w: string; at: number; len: number; first: boolean; stop: boolean };

/** Tách câu thành từ; `first` = đầu câu (viết hoa không có nghĩa là danh từ), `stop` = ngay sau từ là dấu ngắt mệnh đề */
export function tokenizeDe(text: string): Tok[] {
  const out: Tok[] = [];
  let first = true;
  for (const m of text.matchAll(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)) {
    const end = m.index + m[0].length;
    const after = /^[^\p{L}\p{N}]*/u.exec(text.slice(end))![0];
    out.push({ w: m[0], at: m.index, len: m[0].length, first, stop: /[.,!?;:…–—"“”»«)]|\s-\s/.test(after) });
    first = /[.!?:…"“”„»«–—]/.test(after);
  }
  return out;
}

const CONJUNCTIONS = new Set(["und", "oder", "aber", "sondern", "sowie", "als", "wie", "bis", "weil", "dass", "wenn"]);
const MAX_GAP = 22; // số từ tối đa giữa động từ và tiền tố

export type Hit = { from: number; parts: number[]; split: boolean };

/**
 * Các chỗ từ xuất hiện trong dãy từ (một đoạn lời thoại, có thể gồm nhiều câu). Dạng tách chỉ nhận khi tiền tố đứng
 * cuối mệnh đề ("tauchen neue Stücke auf,") — "steht auf der Straße" là giới từ nên bỏ.
 */
export function matchForms(toks: Tok[], forms: Forms): Hit[] {
  const hits: Hit[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    const lower = t.w.toLowerCase();
    const cap = t.w[0] !== t.w[0].toLowerCase();
    const kind = forms.joined.get(lower);
    if (kind && (kind === "any" || (kind === "noun" ? cap : !cap || (kind === "lower" && t.first)))) {
      if (!(forms.bare?.has(lower) && particleOf(toks, i, null) !== null)) hits.push({ from: i, parts: [i], split: false });
      continue;
    }
    if (!forms.split || !forms.split.verbs.has(lower) || (cap && !t.first)) continue;
    const j = particleOf(toks, i, forms.split.particle);
    if (j !== null) hits.push({ from: i, parts: [i, j], split: true });
  }
  return hits;
}

function particleOf(toks: Tok[], i: number, particle: string | null): number | null {
  for (let j = i; j < toks.length && j <= i + MAX_GAP; j++) {
    const end = toks[j].stop || j === toks.length - 1 || CONJUNCTIONS.has(toks[j + 1].w.toLowerCase());
    if (j > i && end && (particle ? toks[j].w === particle : BARE_PARTICLES.has(toks[j].w))) return j;
    if (toks[j].stop) return null;
  }
  return null;
}
const BARE_PARTICLES = new Set(PARTICLES.filter((p) => !["kennen", "still", "sicher", "klar", "weiter", "wieder", "bereit", "bekannt", "kaputt", "dabei", "davon", "dahin", "daneben", "nahe", "näher", "leid"].includes(p)));

/** "taucht auf" / "tauchen auf" → { verb, particle } */
export function splitQuery(q: string): { verb: string; particle: string } | null {
  const m = /^(\p{L}+)(?:\s+\p{L}+)*\s+(\p{L}+)$/u.exec(q.toLowerCase());
  return m && PARTICLES.includes(m[2]) ? { verb: m[1], particle: m[2] } : null;
}

/** Từ nguyên mẫu có thể là của động từ không (để dựng bảng tra ngược) */
export const looksLikeVerb = (w: string) => w === w.toLowerCase() && /^\p{L}+$/u.test(w) && isInfinitive(w);
/** Mọi nguyên mẫu động từ bất quy tắc */
export const strongVerbs = () => [...STRONG.keys(), ...Object.keys(IRREGULAR)];
/** Các dạng viết liền của động từ (để dựng bảng tra ngược dạng chia → nguyên mẫu) */
export const verbFormList = (inf: string) => verbForms(inf).joined;
/** Đuôi biến cách của tính từ: schön → schöne, schönen… */
export const adjFormList = withAdj;

const TELEX_TONES: Record<string, string> = { "\u0301": "s", "\u0300": "f", "\u0309": "r", "\u0303": "x", "\u0323": "j" };
/**
 * Gõ từ Đức khi đang bật Telex: "auftauchen" → "àutauchen", "essen" → "éssen"… Trả các cách gõ có thể có (chữ thường),
 * người gọi lọc lại bằng từ có thật. Không có dấu tiếng Việt → [].
 */
export function undoTelex(word: string): string[] {
  let tone = "";
  let from = 0;
  let out = "";
  for (const c of word.toLowerCase().normalize("NFD").replace(/([aou])\u0308/g, (m) => m.normalize("NFC"))) {
    if (TELEX_TONES[c]) {
      tone = TELEX_TONES[c];
      from = out.length;
    } else if (c === "\u0302") out += out.at(-1) ?? ""; // â ê ô ← aa ee oo
    else if (c === "\u031b" || c === "\u0306") out += "w"; // ơ ư ă ← ow uw aw
    else out += c === "đ" ? "dd" : c;
  }
  if (!tone) return out === word.toLowerCase() ? [] : [out];
  // Phím dấu gõ ở đâu sau nguyên âm cũng được → thử mọi chỗ
  return Array.from({ length: out.length - from + 1 }, (_, k) => out.slice(0, from + k) + tone + out.slice(from + k));
}
