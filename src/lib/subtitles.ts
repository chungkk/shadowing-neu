export type Segment = {
  start: number; // giây
  end: number; // giây
  text: string;
  words?: Word[]; // phụ đề tự động YouTube (srv3) có thời gian từng từ → cắt câu chính xác
  turn?: true; // dòng này mở đầu lượt người nói mới (`>>`, `- `, `Sprecher:`…) — dấu đã bị lọc khỏi `text`
  fixed?: true; // câu admin đã chỉnh thời gian (thẻ "Chỉnh thời gian") — mọi dòng đều có → dùng nguyên, không tự tách / gộp lại
  line?: true; // giữ đúng từng dòng SRT (admin chọn, mặc định cho Whisper) — mọi dòng đều có → mỗi dòng 1 câu; giờ vẫn được canh tự động (khác `fixed`)
};

// end: thời điểm hết từ (chỉ Whisper v2 có). Không có → coi như kéo tới lúc bắt đầu từ kế tiếp
export type Word = [start: number, text: string, end?: number];

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));

const SDH_DESC_RE =
  /musik|klänge|klang|melodie|gesang|singt|singen|gesungen|summt|summen|lied|song|jingle|intro|outro|abspann|vorspann|titelmelodie|gitarre|klavier|piano|trommel|geige|bass|beat|takt|chor|orchester|streicher|synthesizer|rhythmus|rhythmisch|elektronisch|instrument|musikstück|soundtrack|music|singing|sings|humming|hums|choral|choir|guitar|violin|drums|melody|tune|theme|bgm|nhạc|âm\s+nhạc|ca\s+hát|ngân\s+nga|musique|música|音楽|歌|音乐|음악|applaus|beifall|klatsch\w*|jubel\w*|gelächter|lach\w*|kicher\w*|schmunzel\w*|seufz\w*|stöhn\w*|keuch\w*|hust\w*|nies\w*|räusper\w*|schnauf\w*|schnaub\w*|schnarch\w*|gähn\w*|pfeif\w*|weint|weinen|schluchz\w*|schreit|schreien|brüllt|brüllen|flüster\w*|murmel\w*|nuschel\w*|stotter\w*|kreisch\w*|zisch\w*|knurr\w*|bellt|bellen|miaut|zwitscher\w*|piep\w*|klingel\w*|läute\w*|klopf\w*|hämmert|knall\w*|krach\w*|donner\w*|raschel\w*|rauschen|rauscht|brumm\w*|surr\w*|klick\w*|ticken|tickt|quiet\w*|hupt|hupen|sirene|motor|schritte|tür|fenster|wind|regen|explosion|schuss|schüsse|stille|pause|ruhe|geräusch\w*|lärm|krächz\w*|knarr\w*|polter\w*|klirr\w*|plätsch\w*|schmatz\w*|atmet|atmen|unverständlich|undeutlich|durcheinander|stimmengewirr|gemurmel|hintergrund\w*|applause|clapping|claps|cheering|cheers|laughter|laughing|laughs|chuckles|chuckling|giggles|giggling|sighs|sighing|groans|groaning|gasps|gasping|coughs|coughing|sneezes|sneezing|clears\s+throat|snorts|snores|yawns|whistles|whistling|crying|cries|sobbing|sobs|weeping|screaming|screams|shouting|shouts|yelling|yells|whispering|whispers|mumbling|mumbles|murmuring|murmurs|stuttering|shrieks|hisses|growls|barking|barks|meows|chirping|beeping|beeps|ringing|rings|knocking|knocks|banging|bangs|slamming|slams|crashing|thunder|rustling|buzzing|clicking|clicks|ticking|honking|siren|engine|footsteps|explosion|gunshot|silence|silent|pause|noise|sound|sfx|inaudible|indistinct|unintelligible|crosstalk|chatter|overlapping|vỗ\s+tay|reo\s+hò|hoan\s+hô|tiếng\s+cười|\bcười\b|khúc\s+khích|thở\s+dài|rên|thở\s+hổn\s+hển|\bho\b|hắt\s+hơi|hắng\s+giọng|ngáy|ngáp|huýt\s+sáo|khóc|nức\s+nở|\bhét\b|la\s+hét|thì\s+thầm|lẩm\s+bẩm|tiếng\s+động|tiếng\s+ồn|âm\s+thanh|tiếng\s+\p{L}+|im\s+lặng|tĩnh\s+lặng|không\s+nghe\s+rõ|nghe\s+không\s+rõ|拍手|笑い|歓声|ため息|効果音|無音|掌声|笑声|박수|웃음|sprecher\w*|erzähler\w*|moderator\w*|reporter\w*|ansager\w*|kommentator\w*|stimme\w*|off[\s-]?stimme|aus\s+dem\s+off|^off$|voice[\s-]?over|narrator|announcer|commentator|speaker|interviewer|anchor|male\s+voice|female\s+voice|child'?s\s+voice|robotic\s+voice|computer\s+voice|automated\s+voice|on\s+(?:phone|radio|tv)|over\s+(?:speaker|radio|pa)|through\s+phone|im\s+(?:radio|fernsehen)|am\s+telefon|übers\s+telefon|durch\s+lautsprecher|archiv\w*|o-?ton|einspieler|untertitel|amara\.org|fremdsprach\w*|spricht\s+(?:englisch|französisch|spanisch|italienisch|türkisch|arabisch|russisch|chinesisch|japanisch|polnisch|deutsch|leise|laut|schnell|langsam|hektisch|aufgeregt|traurig|wütend|fröhlich|ernst|ironisch|sarkastisch)|speaking\s+(?:foreign|in\s+\p{L}+|softly|loudly|quietly|quickly|slowly|angrily|sadly|happily|sarcastically|german|english|french|spanish|arabic|russian|chinese|japanese|vietnamese)|giọng\s+(?:đọc|nói|nam|nữ|trẻ\s+em|người\s+dẫn|thuyết\s+minh|máy|nhỏ|lớn|trầm|cao|run|khàn|tức\s+giận|buồn|vui)|người\s+dẫn\s+chuyện|thuyết\s+minh|lồng\s+tiếng|bình\s+luận\s+viên|phát\s+thanh\s+viên|ngoại\s+ngữ|tiếng\s+nước\s+ngoài|nói\s+(?:nhỏ|to|nhanh|chậm)|qua\s+(?:điện\s+thoại|loa)|phụ\s+đề|^(?:leise|laut|ironisch|sarkastisch|ernst|traurig|wütend|fröhlich|erstaunt|überrascht|verwirrt|genervt|aufgeregt|entsetzt|skeptisch|nachdenklich|zögernd|spöttisch|energisch|sanft|ruhig|dynamisch|dramatisch|bedrohlich|düster|heiter|beschwingt|rockig|melancholisch|spannend|spannungsvoll|softly|quietly|loudly|sarcastically|angrily|sadly|happily|excitedly|nervously|hesitantly|mockingly|dramatically|whispered|muffled)$/iu;

const SPEAKER_PREFIX_RE =
  /^(?:[-–—]\s*)?(?:off[\s-]?stimme|stimme\s+aus\s+dem\s+off|stimme|off|sprecher(?:in)?|erzähler(?:in)?|moderator(?:in)?|reporter(?:in)?|ansager(?:in)?|kommentator(?:in)?|frauenstimme|männerstimme|kinderstimme|computerstimme|roboterstimme|narrator|voice[\s-]?over|voiceover|announcer|commentator|host|speaker(?:\s*\d+)?|interviewer|male\s+voice|female\s+voice|giọng\s+đọc|giọng\s+nói|giọng\s+nam|giọng\s+nữ|giọng\s+thuyết\s+minh|người\s+dẫn\s+chuyện|người\s+dẫn|thuyết\s+minh|lồng\s+tiếng|bình\s+luận\s+viên|phát\s+thanh\s+viên|mc)\s*:\s*/iu;

const CREDIT_LINE_RE =
  /^(?:untertitel\s+(?:von|im\s+auftrag|der|des|:)|subtitles?\s+(?:by|:)|captions?\s+(?:by|:)|closed\s+captions?\b|phụ\s+đề\s+(?:bởi|:)|việt\s*sub\b|amara\.org)/iu;

/** Kiểm tra dòng phụ đề thô có dấu hiệu đổi người nói (`>>`, `- ...`, hoặc tiền tố vai đọc) trước khi bị lọc sạch. */
export function hasSpeakerTurnMarker(s: string): boolean {
  const plain = decodeEntities(s.replace(/<[^>]+>/g, "").replace(/\{[^}]*\}/g, "")).trimStart();
  return /^>>+/.test(plain) || /^[-–—]\s+\S/.test(plain) || SPEAKER_PREFIX_RE.test(plain);
}

/**
 * Làm sạch 1 dòng phụ đề YouTube: giải mã HTML, bỏ tag, bỏ mô tả nhạc/tiếng động/giọng đọc/người dẫn
 * (`[Musik]`, `♪ ... ♪`, `(Sanfte Musik)`, `(Off-Stimme)`, `Sprecher:`, `Untertitel ...`) nhưng giữ nguyên lời thoại thật.
 */
export function cleanSubtitleText(s: string): string {
  let out = decodeEntities(s.replace(/<[^>]+>/g, "").replace(/\{[^}]*\}/g, ""))
    .replace(/\[[^\]]*\]|［[^］]*］|【[^】]*】/g, " ")
    .replace(/[♪♫♬🎵🎶][^♪♫♬🎵🎶]*[♪♫♬🎵🎶]/g, " ");

  if (/^[\s–—-]*[♪♫♬🎵🎶]/.test(out)) return "";
  out = out.replace(/[♪♫♬🎵🎶]+/g, " ");

  if (/^[\s–—-]*([（(][^()（）]{1,140}[）)][\s–—.,!?;:]*)+$/.test(out)) return "";

  out = out
    .replace(/[（(]([^()（）]{1,120})[）)]/g, (full, inner: string) => (SDH_DESC_RE.test(inner.trim()) ? " " : full))
    .replace(/(^|\s)\*([^*]{1,60})\*(?=\s|$|[.,!?;:])/g, (full, sp: string, inner: string) =>
      SDH_DESC_RE.test(inner.trim()) ? sp : full,
    )
    .replace(/(?:^|\s)>>+\s*/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(SPEAKER_PREFIX_RE, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!out || CREDIT_LINE_RE.test(out) || !/[\p{L}\p{N}]/u.test(out)) return "";
  return out;
}

/**
 * Làm sạch phụ đề có thời gian từng từ (srv3 / json3 / Whisper): lọc theo cả câu trước để bắt được mô tả nhiều từ
 * như `(Sanfte Musik)` hoặc `[Ruhige Musik spielt]`, rồi khớp lại các từ còn giữ với mốc thời gian gốc.
 */
export function cleanSegmentWords(words: Word[], rawJoined?: string): { text: string; words?: Word[] } {
  const rawTokens: Word[] = [];
  for (const w of words) {
    const t = decodeEntities(w[1].replace(/<[^>]+>/g, "").replace(/\{[^}]*\}/g, "")).trim();
    if (t) rawTokens.push(w[2] === undefined ? [w[0], t] : [w[0], t, w[2]]);
  }
  const joined = rawJoined !== undefined ? rawJoined : rawTokens.map((w) => w[1]).join(" ");
  const cleaned = cleanSubtitleText(joined);
  if (!cleaned) return { text: "" };
  if (rawTokens.length && rawTokens.map((w) => w[1]).join(" ") === cleaned) {
    return { text: cleaned, words: rawTokens };
  }
  if (!rawTokens.length) return { text: cleaned };

  const cleanTokens = cleaned.split(/\s+/);
  const aligned: Word[] = [];
  let ri = 0;
  for (const tok of cleanTokens) {
    while (ri < rawTokens.length && rawTokens[ri][1] !== tok && !rawTokens[ri][1].includes(tok)) {
      ri++;
    }
    if (ri >= rawTokens.length) return { text: cleaned };
    const src = rawTokens[ri];
    aligned.push(src[2] === undefined ? [src[0], tok] : [src[0], tok, src[2]]);
    ri++;
  }
  return { text: cleaned, words: aligned };
}

// Dấu đổi lượt nói nằm GIỮA dòng: `>>` (phụ đề tự động YouTube) hoặc ` - ` sau dấu hết câu (phụ đề hội thoại "- A. - B.")
const MID_TURN_ARROW_RE = /\s*(?:>|&gt;){2,}\s*/i;
const MID_TURN_DASH_RE = /(?<=[.!?…]["»“”'’)]*)\s+[-–—]\s+(?=\S)/;
const ARROW_TOKEN_RE = /^(?:>|&gt;){2,}/i;

/**
 * Làm sạch 1 dòng phụ đề THÔ và tách theo lượt người nói.
 * Phải chạy trước khi làm sạch vì `cleanSubtitleText` xoá luôn `>>` / `- ` / `Sprecher:` → mất dấu đổi người.
 * Mỗi mảnh trả về có `turn: true` nếu mở đầu lượt nói mới. Đơn vị thời gian giữ nguyên như đầu vào (`words` luôn là giây).
 */
export function cleanSubtitleLine(
  start: number,
  end: number,
  raw: string,
  rawWords?: Word[],
  rawJoined?: string,
): Segment[] {
  const firstTurn = hasSpeakerTurnMarker(rawJoined ?? raw);
  const out: Segment[] = [];
  let carry = false;
  const emit = (seg: Segment, turn: boolean) => {
    carry = carry || turn;
    if (!seg.text) return;
    out.push(carry ? { ...seg, turn: true } : seg);
    carry = false;
  };

  if (rawWords?.length) {
    // Tách nhóm từ tại token `>>` nằm giữa dòng (token đầu dòng đã tính trong firstTurn)
    const groups: Word[][] = [[]];
    for (const w of rawWords) {
      const tok = w[1].replace(/<[^>]+>/g, "").trim();
      if (ARROW_TOKEN_RE.test(tok) && groups[groups.length - 1].length) groups.push([]);
      groups[groups.length - 1].push(w);
    }
    if (groups.length === 1) {
      const cleaned = cleanSegmentWords(rawWords, rawJoined);
      emit(
        {
          start: cleaned.words?.[0]?.[0] ?? start,
          end,
          text: cleaned.text,
          ...(cleaned.words?.length ? { words: cleaned.words } : {}),
        },
        firstTurn,
      );
      return out;
    }
    groups.forEach((g, i) => {
      // srv3 giữ khoảng trắng đầu từ (" word") → nối liền; token đã cắt khoảng trắng → nối bằng dấu cách
      const joined = g.some((w) => /^\s/.test(w[1])) ? g.map((w) => w[1]).join("") : undefined;
      const cleaned = cleanSegmentWords(g, joined);
      const gEnd = groups[i + 1]?.[0]?.[0] ?? end;
      emit(
        {
          start: cleaned.words?.[0]?.[0] ?? g[0][0],
          end: Math.max(gEnd, g[0][0]),
          text: cleaned.text,
          ...(cleaned.words?.length ? { words: cleaned.words } : {}),
        },
        i === 0 ? firstTurn : true,
      );
    });
    return out;
  }

  const plain = raw.replace(/<[^>]+>/g, " ");
  let parts = plain.split(MID_TURN_ARROW_RE);
  // Gạch hội thoại giữa dòng chỉ tính khi dòng mở đầu bằng gạch (tránh tách nhầm dấu gạch nối trong câu)
  if (/^\s*[-–—]\s+\S/.test(plain)) {
    parts = parts.flatMap((p) => p.split(MID_TURN_DASH_RE)).map((p) => p.replace(/^\s*[-–—]\s+/, ""));
  }
  const total = parts.reduce((n, p) => n + p.length, 0) || 1;
  let t = start;
  parts.forEach((p, i) => {
    const dt = ((end - start) * p.length) / total;
    emit({ start: t, end: t + dt, text: cleanSubtitleText(p) }, i === 0 ? firstTurn : true);
    t += dt;
  });
  if (out.length) out[out.length - 1].end = end;
  return out;
}

/** "00:01:02,500" | "01:02.5" -> giây */
function parseTimestamp(ts: string): number {
  const parts = ts.trim().replace(",", ".").split(":");
  return parts.reduce((acc, p) => acc * 60 + parseFloat(p), 0);
}

/** Chuẩn hoá: sắp xếp, bỏ dòng rỗng, cắt phần chồng lên dòng sau (sub tự động của YouTube hay bị chồng). */
export function normalize(segs: Segment[]): Segment[] {
  const sorted = segs.filter((s) => s.text).sort((a, b) => a.start - b.start);
  return sorted.map((s, i) => {
    const next = sorted[i + 1];
    const end = next ? Math.min(s.end, next.start) : s.end;
    return { ...s, end: Math.max(end, s.start + 0.3) };
  });
}

/** Đọc file .srt hoặc .vtt */
export function parseSubtitleFile(content: string): Segment[] {
  const blocks = content.replace(/\r/g, "").split(/\n{2,}/);
  const segs: Segment[] = [];
  for (const block of blocks) {
    const lines = block.split("\n");
    const idx = lines.findIndex((l) => l.includes("-->"));
    if (idx === -1) continue;
    const [a, b] = lines[idx].split("-->");
    segs.push(
      ...cleanSubtitleLine(parseTimestamp(a), parseTimestamp(b.trim().split(/\s+/)[0]), lines.slice(idx + 1).join(" ")),
    );
  }
  return normalize(segs);
}

/**
 * Đọc SRT nguyên văn, mỗi khối = 1 câu đã cố định (`fixed`): không làm sạch / tách lượt người nói như parseSubtitleFile
 * (câu hội thoại "– A. – B." phải giữ nguyên 1 câu đúng như admin chỉnh).
 */
export function parseFixedSrt(content: string): Segment[] {
  const segs: Segment[] = [];
  for (const block of content.replace(/\r/g, "").split(/\n{2,}/)) {
    const lines = block.split("\n");
    const idx = lines.findIndex((l) => l.includes("-->"));
    if (idx === -1) continue;
    const [a, b] = lines[idx].split("-->");
    const text = lines.slice(idx + 1).join(" ").replace(/\s+/g, " ").trim();
    const start = parseTimestamp(a);
    const end = parseTimestamp(b.trim().split(/\s+/)[0]);
    if (text && Number.isFinite(start) && Number.isFinite(end)) segs.push({ start, end: Math.max(end, start + 0.1), text, fixed: true });
  }
  return segs.sort((x, y) => x.start - y.start);
}

/** Đọc XML timedtext của YouTube (<text start dur>) */
export function parseYouTubeXml(xml: string): Segment[] {
  const segs: Segment[] = [];
  // format cũ: <text start="1.2" dur="3.4">...</text>
  for (const m of xml.matchAll(/<text start="([\d.]+)"(?: dur="([\d.]+)")?[^>]*>([\s\S]*?)<\/text>/g)) {
    const start = parseFloat(m[1]);
    segs.push(...cleanSubtitleLine(start, start + parseFloat(m[2] ?? "3"), m[3]));
  }
  // format srv3: <p t="1200" d="3400">...</p> (mili giây).
  // Phụ đề tự động có thêm từng từ: <s t="160">kann</s> (t = mili giây tính từ đầu dòng)
  if (!segs.length) {
    for (const m of xml.matchAll(/<p t="(\d+)"(?: d="(\d+)")?[^>]*>([\s\S]*?)<\/p>/g)) {
      const start = Number(m[1]) / 1000;
      const end = start + Number(m[2] ?? 3000) / 1000;
      const rawMatches = [...m[3].matchAll(/<s(?: t="(\d+)")?[^>]*>([\s\S]*?)<\/s>/g)];
      if (rawMatches.length) {
        const rawJoined = rawMatches.map(([, , w]) => w).join("");
        const rawWords: Word[] = rawMatches
          .map(([, t, w]): Word => [start + Number(t ?? 0) / 1000, w])
          .filter(([, w]) => w.trim());
        segs.push(...cleanSubtitleLine(start, end, rawJoined, rawWords, rawJoined));
      } else {
        segs.push(...cleanSubtitleLine(start, end, m[3]));
      }
    }
  }
  return normalize(segs);
}

// Viết tắt tiếng Đức có dấu chấm nhưng không phải hết câu
const ABBREVIATIONS = new Set(
  "z.b. d.h. u.a. usw. bzw. ca. dr. nr. str. etc. evtl. ggf. vgl. bspw. inkl. max. min. mio. mrd. prof. hr. fr. z.t. o.ä. u.ä. sog. mr. mrs.".split(" "),
);

/** Từ này có kết thúc câu không? ("glauben." có, "z.B." / "3." (am 3. Oktober) thì không) */
function endsSentence(word: string): boolean {
  const w = word.replace(/["»«“”'’)]+$/, "").toLowerCase();
  if (/[!?…]$/.test(w)) return true;
  if (!w.endsWith(".")) return false;
  return !ABBREVIATIONS.has(w) && !/^\d{1,2}\.$/.test(w);
}

// Độ dài câu dễ nói theo nhất: khoảng 2–8 giây, 4–16 từ
const MAX_SEC = 8; // dài hơn → tách ở dấu phẩy
// Nhiều từ hơn → cũng tách. Câu 17–20 từ nói gọn trong 8 giây thì để nguyên: cắt ra chỉ được mẩu 1–2 giây, mất ngữ điệu cả câu.
// Đổi số này là đổi số thứ tự câu → phải chuyển tiến độ người học (migration:sentence_split_20 trong db.ts)
const SPLIT_WORDS = 20;
const MAX_WORDS = 16; // ghép câu ngắn với câu bên cạnh thì không vượt quá chừng này
const MIN_SEC = 1.5; // ngắn hơn → ghép với câu bên cạnh
const MIN_WORDS = 3;
const LONG_SEC = 12; // dài thế này mà không có dấu phẩy → tách ở chỗ ngừng hơi dài nhất
const SILENCE = 2; // im lặng lâu hơn → luôn ngắt câu
const END_PAD = 0.25; // đệm sau thời điểm hết từ (Whisper hay báo hơi sớm → khỏi cụt âm cuối)
const END_GAP = 0.06; // đệm đó không được chạm tới từ kế tiếp (trình phát dừng trễ vài chục ms)
// Phụ đề không có mốc hết từ (YouTube): câu trước kết thúc đúng lúc câu sau bắt đầu → playFrom không phát sớm được, nghe mất âm
// đầu. Dời cả dòng sớm 0,05 s. Đo bằng forced alignment (mốc độc lập) trên 26 bài, 2026-12-22. Whisper KHÔNG dời: mốc đầu từ của
// nó đã đúng (±0,04 s trên podcast); từng dời 0,2 s theo mốc phụ đề YouTube thì podcast phát quá sớm và cụt từ cuối.
const ASR_LAG = 0.05;

export type Tok = { t: number; end: number; w: string };

/** Trải mọi dòng phụ đề thành từng từ có thời gian (không có thời gian từng từ → chia theo số ký tự) */
export function tokenize(segs: Segment[]): Tok[] {
  const toks: Tok[] = [];
  for (const [si, seg] of segs.entries()) {
    let s = seg;
    const timed = s.words?.some((w) => w[2] !== undefined); // Whisper: từ có mốc hết từ; phụ đề YouTube thì không
    if (!timed) {
      const early = (t: number) => Math.max(0, t - ASR_LAG);
      s = { ...s, start: early(s.start), end: early(s.end), ...(s.words ? { words: s.words.map(([t, w]): Word => [early(t), w]) } : {}) };
    }
    let words = s.words;
    if (!words) {
      const ws = s.text.split(/\s+/).filter(Boolean);
      const total = ws.reduce((n, w) => n + w.length + 1, 0);
      let t = s.start;
      words = ws.map((w): Word => {
        const start = t;
        t += ((s.end - s.start) * (w.length + 1)) / total;
        return [start, w];
      });
    }
    words.forEach(([t, w, e], i) => {
      let next = i < words.length - 1 ? words[i + 1][0] : s.end;
      // Từ cuối dòng: s.end chính là lúc hết từ này → END_PAD mất tác dụng, cụt âm cuối. Giới hạn thật là lúc dòng SAU bắt đầu
      if (timed && e !== undefined && i === words.length - 1) {
        const after = segs[si + 1];
        next = after ? Math.max(t, after.words?.[0]?.[0] ?? after.start) : Infinity;
      }
      // Có thời điểm hết từ → câu dừng đúng lúc dứt lời, không kéo theo khoảng lặng phía sau
      // …nhưng không dính sát từ kế tiếp (chừa END_GAP) để dừng kịp trước khi câu sau bắt đầu
      toks.push({ t, end: e === undefined ? next : Math.max(t, Math.min(e + END_PAD, Math.max(next - END_GAP, Math.min(e, next)))), w });
    });
  }
  return toks;
}

const dur = (g: Tok[]) => g[g.length - 1].end - g[0].t;

/** Chỗ tách hợp lý trước từ thứ k: sau dấu phẩy / chấm phẩy / hai chấm, hoặc trước "–" (đổi người nói) */
const isBreak = (g: Tok[], k: number) => /[,;:]["»“”']?$/.test(g[k - 1].w) || /^[–-]/.test(g[k].w);

/** Tách câu quá dài ở dấu phẩy gần giữa nhất (đệ quy); không có dấu phẩy mà rất dài → chỗ ngừng hơi dài nhất */
function splitLong(g: Tok[], maxWords: number): Tok[][] {
  if (dur(g) <= MAX_SEC && g.length <= maxWords) return [g];
  // vị trí tách k: mỗi nửa còn ít nhất MIN_WORDS từ
  const ks: number[] = [];
  for (let k = MIN_WORDS; k <= g.length - MIN_WORDS; k++) ks.push(k);
  const mid = (g[0].t + g[g.length - 1].end) / 2;
  let best = ks.filter((k) => isBreak(g, k)).sort((a, b) => Math.abs(g[a].t - mid) - Math.abs(g[b].t - mid))[0];
  if (best === undefined && (dur(g) > LONG_SEC || g.length > MAX_WORDS * 1.5)) {
    best = ks.sort((a, b) => g[b].t - g[b - 1].end - (g[a].t - g[a - 1].end))[0];
  }
  if (best === undefined) return [g];
  return [...splitLong(g.slice(0, best), maxWords), ...splitLong(g.slice(best), maxWords)];
}

/** Ghép câu quá ngắn ("Und Ihnen?") với câu kế bên nếu sát nhau và ghép xong không quá dài */
function mergeShort(groups: Tok[][]): Tok[][] {
  const isShort = (g: Tok[]) => dur(g) < MIN_SEC || g.length <= MIN_WORDS;
  const fits = (a: Tok[], b: Tok[]) =>
    b[0].t - a[a.length - 1].end <= 1 && b[b.length - 1].end - a[0].t <= MAX_SEC && a.length + b.length <= MAX_WORDS;
  const out: Tok[][] = [];
  for (const g of groups) {
    const prev = out[out.length - 1];
    if (prev && (isShort(prev) || isShort(g)) && fits(prev, g)) out[out.length - 1] = [...prev, ...g];
    else out.push(g);
  }
  return out;
}

/** Phát sớm hơn mốc đầu câu chừng này giây (khỏi mất phụ âm đầu), nhưng không lấn vào câu trước */
export const PLAY_LEAD = 0.1;

/** Thời điểm bắt đầu phát câu i: sớm PLAY_LEAD giây, không sớm hơn lúc câu trước kết thúc */
export function playFrom(sentences: { start: number; end: number }[], i: number): number {
  const s = sentences[i];
  const prev = sentences[i - 1];
  return Math.max(0, s.start - PLAY_LEAD, prev ? Math.min(prev.end, s.start) : 0);
}

const CLIP_LEAD = 0.25; // giờ phụ đề chưa canh theo audio hay lệch muộn → bật sớm hơn, tránh mất âm đầu
const CLIP_TAIL = 0.45; // …và nghe hết hơi cuối câu rồi mới dừng

/**
 * Đoạn cần phát khi nghe riêng câu i…j (trang Tra câu), không lẫn tiếng câu kế bên.
 * `exact` (bài học, giờ đã canh theo audio): như màn học — playFrom → đúng lúc hết câu.
 * Còn lại (kho câu, giờ theo phụ đề): đệm rộng hơn nhưng chặn ở câu trước / câu sau.
 */
export function clipSpan(sentences: { start: number; end: number }[], i: number, j = i, exact = false): { from: number; until: number } {
  const { start } = sentences[i];
  const { end } = sentences[j];
  if (exact) return { from: playFrom(sentences, i), until: end };
  const prev = sentences[i - 1];
  const next = sentences[j + 1];
  return {
    from: Math.max(0, start - CLIP_LEAD, prev ? Math.min(prev.end, start) : 0),
    until: Math.min(end + CLIP_TAIL, next ? Math.max(next.start, end) : Infinity),
  };
}

/**
 * Gộp các dòng phụ đề thành câu để luyện: ngắt ở dấu kết thúc câu (. ! ? …) hoặc khoảng im lặng dài,
 * rồi tách câu quá dài ở dấu phẩy và ghép câu quá ngắn với câu bên cạnh.
 * (splitWords: chỉ để tính lại cách ngắt câu cũ khi chuyển tiến độ)
 */
export function mergeIntoSentences(segs: Segment[], splitWords = SPLIT_WORDS): Segment[] {
  // Admin đã cố định câu → người học thấy đúng các câu đó
  if (segs.length && segs.every((s) => s.fixed)) return segs.map((s) => ({ ...s }));
  const toks = tokenize(segs);
  // Giữ đúng từng dòng: mỗi dòng 1 câu, không tách ở chỗ ngừng, không ghép câu ngắn
  if (segs.length && segs.every((s) => s.line)) {
    let k = 0;
    return segs.flatMap((s) => {
      const g = toks.slice(k, (k += s.words?.length ?? s.text.split(/\s+/).filter(Boolean).length));
      return g.length ? [{ start: g[0].t, end: g[g.length - 1].end, text: g.map((x) => x.w).join(" ") }] : [];
    });
  }
  const groups: Tok[][] = [];
  let cur: Tok[] = [];
  for (const tok of toks) {
    if (cur.length && tok.t - cur[cur.length - 1].end > SILENCE) {
      groups.push(cur);
      cur = [];
    }
    cur.push(tok);
    if (endsSentence(tok.w)) {
      groups.push(cur);
      cur = [];
    }
  }
  if (cur.length) groups.push(cur);

  return mergeShort(groups.flatMap((g) => splitLong(g, splitWords))).map((g) => ({
    start: g[0].t,
    end: g[g.length - 1].end,
    text: g.map((x) => x.w).join(" "),
  }));
}

/**
 * SRT không chứa thời gian từng từ → sau khi admin sửa, dòng nào giữ nguyên (cùng thời gian + nội dung)
 * thì lấy lại bản gốc (có `words`) để gộp câu cho người học vẫn như cũ. Dòng đã sửa thì dùng bản mới.
 */
export function keepWordTimings(edited: Segment[], ...originals: Segment[][]): Segment[] {
  const key = (s: Segment) => `${Math.round(s.start * 1000)}|${Math.round(s.end * 1000)}|${cleanSubtitleText(s.text)}`;
  const byKey = new Map<string, Segment>();
  for (const list of originals) {
    for (const s of normalize(list)) {
      // Chỉ lấy bản thật sự có thời gian từng từ — tránh track không có `words` che mất track có `words`
      if (s.words?.length && !byKey.has(key(s))) byKey.set(key(s), s);
    }
  }
  return edited.map((s) => byKey.get(key(s)) ?? s);
}

/** Dữ liệu gửi dịch vụ canh chữ (services/align): mọi từ kèm giờ hiện có, và chỉ số từ mở đầu mỗi câu */
export function alignInput(segs: Segment[]): { words: [start: number, text: string, end: number | null][]; breaks: number[] } {
  const ends = segs.flatMap((s) => (s.words ? s.words.map((w) => w[2] ?? null) : s.text.split(/\s+/).filter(Boolean).map(() => null)));
  const toks = tokenize(segs);
  const breaks = toks.flatMap((k, i) => (!i || endsSentence(toks[i - 1].w) || k.t - toks[i - 1].t > SILENCE + 1 ? [i] : []));
  return { words: toks.map((k, i) => [k.t, k.w, ends[i]]), breaks };
}

type Span = [start: number, end: number];
const CRUSH_MIN_CHARS = 20; // xét từng cụm từ dài ít nhất chừng này
const CRUSH_RATE = 45; // ký tự / giây: không ai nói nhanh thế (người nói rất nhanh ~25) → máy đã dồn chữ
const FAST_RATE = 30; // tốc độ còn chấp nhận được
const CALM_RATE = 16; // tốc độ nói thường

/** Các cụm từ [a, b] bị dồn vào khoảng quá ngắn, gộp cụm chồng nhau */
function crushedRuns(words: string[], t: Span[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0, j = 0, chars = 0; i < words.length; chars -= words[i].length + 1, i++) {
    while (j < words.length && chars < CRUSH_MIN_CHARS) chars += words[j++].length + 1;
    if (chars < CRUSH_MIN_CHARS) break;
    if (chars <= CRUSH_RATE * (t[j - 1][1] - t[i][0])) continue;
    const last = out[out.length - 1];
    if (last && i <= last[1] + 1) last[1] = j - 1;
    else out.push([i, j - 1]);
  }
  return out;
}

/**
 * Audio thiếu / khác chữ (nhạc, nói chồng tiếng, câu máy nghe nhầm) → máy canh dồn cả câu vào vài phần mười giây, người học không nghe
 * kịp. Cụm đó: dùng lại giờ cũ nếu giờ cũ hợp lý và nằm vừa giữa hai từ bên cạnh, không thì rải đều vào chỗ trống trước từ kế tiếp.
 */
export function relaxCrushed(words: string[], times: Span[], old: Span[]): Span[] {
  const out = times.map((t): Span => [...t]);
  for (const [a, b] of crushedRuns(words, out)) {
    const lo = a ? out[a - 1][1] : 0;
    const hi = b + 1 < out.length ? out[b + 1][0] : Math.max(out[b][1], old[b][1]);
    const run = words.slice(a, b + 1);
    const chars = run.reduce((n, w) => n + w.length + 1, 0);
    const put = (spans: Span[]) => spans.forEach((x, k) => (out[a + k] = x));
    const clamp = (x: number) => Math.min(hi, Math.max(lo, x));
    let prev = lo;
    const back = old.slice(a, b + 1).map(([s, e]): Span => {
      const from = Math.max(prev, clamp(s));
      const to = Math.max(from, clamp(e));
      prev = from;
      return [from, to];
    });
    if (chars <= FAST_RATE * (back[back.length - 1][1] - back[0][0]) && !crushedRuns(run, back).length) {
      put(back);
      continue;
    }
    const room = Math.min(hi - lo, chars / CALM_RATE);
    if (room <= out[b][1] - out[a][0]) continue; // không còn chỗ trống nào rộng hơn → giữ nguyên
    let t = hi - room;
    put(
      run.map((w): Span => {
        const from = t;
        t += (room * (w.length + 1)) / chars;
        return [from, t];
      }),
    );
  }
  return out;
}

/** Ghép giờ đã canh vào phụ đề: chữ và cách chia dòng giữ nguyên. `offset`: bù độ trễ của file audio đã canh (giây) */
export function applyAlignment(segs: Segment[], times: [start: number, end: number][], offset = 0): Segment[] {
  const toks = tokenize(segs);
  if (toks.length !== times.length || times.some((t) => !Number.isFinite(t[0]) || !Number.isFinite(t[1]))) throw new Error(`Số từ không khớp (${toks.length} / ${times.length}).`);
  const at = (t: number) => Math.round(Math.max(0, t + offset) * 1000) / 1000;
  const fixed = relaxCrushed(
    toks.map((k) => k.w),
    times,
    toks.map((k) => [k.t, k.end]),
  );
  let k = 0;
  return segs.flatMap((s) => {
    const texts = s.words?.map((w) => w[1]) ?? s.text.split(/\s+/).filter(Boolean);
    const words = texts.map((w): Word => {
      const [a, b] = fixed[k++];
      return [at(a), w, Math.max(at(b), at(a) + 0.02)];
    });
    return words.length ? [{ ...s, start: words[0][0], end: words[words.length - 1][2]!, words }] : [];
  });
}

export type SentenceMap = {
  before: string[]; // chữ từng câu cũ / mới
  after: string[];
  total: number;
  same: boolean;
  to: (i: number) => number; // câu cũ → câu mới chứa từ đầu tiên của nó
  from: (k: number) => number[]; // câu mới → mọi câu cũ có chữ nằm trong nó
};

/**
 * Chỗ ngắt câu đổi (giờ từng từ đổi, luật ngắt câu đổi…) mà tiến độ học lưu theo số thứ tự câu → cách đổi số câu cũ sang số câu mới.
 * Chữ khác nhau → null (không đoán). oldSplitWords: ngưỡng tách câu lúc lưu tiến độ cũ.
 */
export function sentenceMap(before: Segment[], after: Segment[], oldSplitWords = SPLIT_WORDS): SentenceMap | null {
  const a = mergeIntoSentences(before, oldSplitWords).map((s) => s.text);
  const b = mergeIntoSentences(after).map((s) => s.text);
  if (a.join(" ") !== b.join(" ")) return null;
  // Vị trí từ đầu mỗi câu trong cả bài, kèm tổng số từ ở cuối
  const starts = (texts: string[]) => texts.reduce((out, t) => [...out, out[out.length - 1] + t.split(/\s+/).filter(Boolean).length], [0]);
  const sa = starts(a);
  const sb = starts(b);
  return {
    before: a,
    after: b,
    total: b.length,
    same: a.length === b.length && sa.every((x, i) => x === sb[i]),
    to: (i) => {
      const w = sa[Math.max(0, Math.min(i, a.length - 1))];
      let k = 0;
      while (k + 1 < b.length && sb[k + 1] <= w) k++;
      return k;
    },
    from: (k) => a.flatMap((_, i) => (sa[i] < sb[k + 1] && sa[i + 1] > sb[k] ? [i] : [])),
  };
}

export function formatTime(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function srtTime(t: number): string {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms % 1000, 3)}`;
}

/** Xuất ra định dạng SRT (để admin chỉnh sửa / người dùng tải về) */
export function toSrt(segs: Segment[]): string {
  return segs.map((s, i) => `${i + 1}\n${srtTime(s.start)} --> ${srtTime(s.end)}\n${s.text}\n`).join("\n");
}
