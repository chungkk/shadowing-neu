import "server-only";
import { createHash } from "node:crypto";
import { getTranslations, listLessons, type LessonSummary, type NounGender } from "./db";
import { getDeck, listDecks, type Deck } from "./decks";
import type { Phrase } from "./phrase-match";
import { mergeIntoSentences, type Segment } from "./subtitles";
import { isPodcastId } from "./media";
import { channelSlug } from "./slug";
import { savedTranslations } from "./translate";

export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export type LevelCatalogInfo = {
  level: CefrLevel;
  slug: Lowercase<CefrLevel>;
  title: string;
  heading: string;
  description: string;
  intro: string;
  goals: string[];
  studyTips: string;
  grammarLinks: { title: string; href: string }[];
  deckSlug: string;
  nextLevel?: CefrLevel;
};

export const LEVEL_CATALOG: Record<CefrLevel, LevelCatalogInfo> = {
  A1: {
    level: "A1",
    slug: "a1",
    title: "Luyện nghe nói tiếng Đức A1 qua video – Shadowing & Dictation",
    heading: "Học tiếng Đức A1 qua video",
    description:
      "Luyện nghe nói tiếng Đức trình độ A1 qua video YouTube chậm, dễ hiểu: phụ đề từng câu, dịch tiếng Việt, chép chính tả Dictation và Shadowing miễn phí.",
    intro:
      "Dành cho người mới bắt đầu xây nền phát âm và phản xạ nghe câu ngắn. Hãy nghe chậm từng câu, chép chính tả những từ quen thuộc rồi nói nhại theo ngữ điệu chuẩn để hình thành thói quen phát âm đúng ngay từ đầu.",
    goals: [
      "Nghe hiểu và phản hồi các tình huống sinh hoạt cơ bản: chào hỏi, mua sắm, hỏi đường, đặt lịch hẹn.",
      "Nhận diện âm đuôi chia động từ, mạo từ der/die/das và cấu trúc câu hỏi Ja/Nein, W-Fragen.",
      "Tạo phản xạ nói thành câu ngắn đúng trật tự động từ ở vị trí số 2.",
    ],
    studyTips:
      "Ở A1, đừng vội chạy tốc độ 1,0×. Hãy nghe chậm 0,75×, đọc to từng câu sau người bản xứ và ôn đều mỗi ngày 10–15 từ trong bộ Goethe A1 để nhanh quen mặt chữ.",
    grammarLinks: [
      { title: "Danh từ, giống der/die/das & mẹo đoán mạo từ", href: "/ngu-phap/danh-tu-va-giong-der-die-das" },
      { title: "Tổng quan 4 Cách & Cách 1 (Nominativ)", href: "/ngu-phap/bon-cach-trong-tieng-duc-va-nominativ" },
      { title: "Thì hiện tại (Präsens) & động từ sein/haben", href: "/ngu-phap/thi-hien-tai-praesens" },
    ],
    deckSlug: "goethe-a1",
    nextLevel: "A2",
  },
  A2: {
    level: "A2",
    slug: "a2",
    title: "Luyện nghe nói tiếng Đức A2 qua video – Giao tiếp đời sống",
    heading: "Học tiếng Đức A2 qua video",
    description:
      "Luyện nghe tiếng Đức A2 qua video hội thoại đời sống tại Đức: phụ đề Đức–Việt, tra từ theo ngữ cảnh, bài tập chính tả Dictation và Shadowing từng câu.",
    intro:
      "Ở trình độ A2, bạn bắt đầu nghe các đoạn hội thoại đời sống dài hơn (đi siêu thị, khám bệnh, công việc, nhà ở). Kết hợp chép chính tả để không sót giới từ/đuôi chia động từ và nói nhại để câu nói trôi chảy hơn.",
    goals: [
      "Nghe hiểu hội thoại hàng ngày ở tốc độ vừa phải về gia đình, nhà ở, đi khám bác sĩ và công việc.",
      "Kể lại sự việc trong quá khứ bằng Perfekt và diễn đạt lý do, điều kiện với weil, dass, wenn.",
      "Phân biệt chính xác Akkusativ và Dativ sau các giới từ chỉ nơi chốn (Wechselpräpositionen).",
    ],
    studyTips:
      "Hãy ưu tiên chế độ Dictation ở những câu có giới từ và đuôi tính từ — đây là phần người học A2 dễ nghe lướt nhất. Sau đó tắt dịch tiếng Việt và nói nhại lại cả đoạn.",
    grammarLinks: [
      { title: "Thì quá khứ hoàn thành (Perfekt): haben hay sein?", href: "/ngu-phap/thi-qua-khu-perfekt" },
      { title: "Giới từ chỉ nơi chốn & 9 Wechselpräpositionen", href: "/ngu-phap/gioi-tu-chi-noi-chon-lokal" },
      { title: "Mệnh đề phụ (Nebensätze) & dass vs ob", href: "/ngu-phap/menh-de-phu-nebensaetze-va-dass-ob" },
    ],
    deckSlug: "goethe-a2",
    nextLevel: "B1",
  },
  B1: {
    level: "B1",
    slug: "b1",
    title: "Luyện nghe nói tiếng Đức B1 qua video – Shadowing & Dictation",
    heading: "Học tiếng Đức B1 qua video",
    description:
      "Luyện nghe tiếng Đức B1 qua video thực tế: học từ vựng theo ngữ cảnh, chép chính tả Dictation, luyện nói Shadowing và nghe không phụ đề để lên B2.",
    intro:
      "B1 là bước ngoặt từ hiểu từng câu rời rạc sang nghe hiểu câu chuyện trọn vẹn với tốc độ tự nhiên. Luyện đều 20 câu mỗi ngày theo 3 giai đoạn: Nghe hiểu (Dictation) → Shadowing ngữ điệu → Nghe không phụ đề để tạo đà lên B2.",
    goals: [
      "Hiểu ý chính các cuộc trò chuyện tự nhiên, tin tức ngắn và trao đổi tại nơi làm việc hoặc trường nghề (Ausbildung).",
      "Trình bày quan điểm, kế hoạch, giải thích nguyên nhân – mục đích mạch lạc bằng câu phức.",
      "Đáp ứng nền tảng nghe – nói thực tế cho chứng chỉ B1, hồ sơ định cư dài hạn và nhập tịch Đức.",
    ],
    studyTips:
      "Lượt đầu hãy thử nghe không nhìn phụ đề để đoán ý chính trước khi mở transcript. Với các cụm từ dài, ghi âm Shadowing để tập nối âm và giữ nhịp câu tự nhiên.",
    grammarLinks: [
      { title: "Thể bị động (Passiv) trong tiếng Đức", href: "/ngu-phap/the-bi-dong-passiv" },
      { title: "Mệnh đề mục đích (damit / um...zu) & kết quả", href: "/ngu-phap/menh-de-muc-dich-ket-qua-phuong-thuc" },
      { title: "Cách 2 – Genitiv (Sở hữu cách)", href: "/ngu-phap/cach-2-genitiv" },
    ],
    deckSlug: "goethe-b1",
    nextLevel: "B2",
  },
  B2: {
    level: "B2",
    slug: "b2",
    title: "Luyện nghe nói tiếng Đức B2 qua video – Nghe hiểu & Phản xạ",
    heading: "Học tiếng Đức B2 qua video",
    description:
      "Luyện nghe nói tiếng Đức B2 qua video báo chí, phóng sự và hội thoại tự nhiên: cụm từ cố định, từ vựng Aspekte B2, Dictation và Shadowing tốc độ bản xứ.",
    intro:
      "Trình độ B2 đòi hỏi nghe kịp tốc độ nói thật, nhận diện cụm từ cố định (Redewendungen, Nomen-Verb-Verbindungen) và tóm tắt được ý chính. Tập trung vào Shadowing nối âm và luyện nghe ẩn phụ đề.",
    goals: [
      "Theo kịp phóng sự, thảo luận xã hội và cuộc họp chuyên môn ở tốc độ nói tự nhiên của người bản xứ.",
      "Nhận diện và sử dụng cụm danh – động từ cố định (Nomen-Verb-Verbindungen) cùng tiểu từ tình thái.",
      "Phản biện, so sánh và tóm tắt thông tin rõ ràng trong môi trường đại học hoặc làm việc chuyên môn.",
    ],
    studyTips:
      "Khi học video B2, hãy ghi chú cả cụm từ hoàn chỉnh thay vì từ đơn lẻ, kết hợp ôn bộ Aspekte neu B2 và Nomen-Verb-Verbindungen để câu nói mang sắc thái tự nhiên.",
    grammarLinks: [
      { title: "Tiểu từ tình thái (Modalpartikel) trong giao tiếp", href: "/ngu-phap/tieu-tu-va-tieu-tu-tinh-thai-modalpartikel" },
      { title: "Konjunktiv 1 – Câu tường thuật gián tiếp", href: "/ngu-phap/konjunktiv-1-cau-tuong-thuat" },
      { title: "Phân từ làm tính từ & danh từ hoá", href: "/ngu-phap/phan-tu-lam-tinh-tu-va-danh-tu-hoa" },
    ],
    deckSlug: "aspekte-neu-b2",
    nextLevel: "C1",
  },
  C1: {
    level: "C1",
    slug: "c1",
    title: "Luyện nghe nói tiếng Đức C1 qua video – Tiếng Đức nâng cao",
    heading: "Học tiếng Đức C1 qua video",
    description:
      "Luyện nghe nói tiếng Đức C1 qua video chuyên sâu, thảo luận và phóng sự: phân tích sắc thái từ vựng, cụm từ cố định và luyện nói Shadowing nâng cao.",
    intro:
      "Trình độ C1 rèn khả năng nghe hiểu bài nói dài, lập luận phức tạp và sắc thái diễn đạt tự nhiên như người bản xứ trong học tập và công việc tại Đức.",
    goals: [
      "Nghe hiểu bài phân tích chuyên sâu, tranh luận học thuật và hàm ý ẩn sau cách diễn đạt.",
      "Làm chủ sắc thái trang trọng – thân mật qua tiểu từ tình thái và cấu trúc câu rút gọn.",
      "Duy trì tốc độ nói trôi chảy, nhấn trọng âm đúng ý khi thảo luận các chủ đề phức tạp.",
    ],
    studyTips:
      "Ở C1, hãy tập nghe ẩn phụ đề hoàn toàn trước, tóm tắt lại nội dung bằng lời của mình rồi mới đối chiếu transcript và Shadowing những đoạn lập luận dài.",
    grammarLinks: [
      { title: "Konjunktiv 1 – Câu tường thuật gián tiếp", href: "/ngu-phap/konjunktiv-1-cau-tuong-thuat" },
      { title: "Thì tương lai 2 (Futur 2) & phỏng đoán", href: "/ngu-phap/thi-tuong-lai-2-futur-2" },
      { title: "Trạng từ liên kết (Konjunktionaladverbien)", href: "/ngu-phap/trang-tu-lien-ket-konjunktionaladverbien" },
    ],
    deckSlug: "werkstatt-c1",
    nextLevel: "C2",
  },
  C2: {
    level: "C2",
    slug: "c2",
    title: "Luyện nghe nói tiếng Đức C2 qua video – Trình độ bản xứ",
    heading: "Học tiếng Đức C2 qua video",
    description:
      "Luyện nghe nói tiếng Đức C2 với nội dung bản xứ tốc độ cao: nắm bắt thành ngữ, ẩn ý, chép chính tả chuyên sâu và Shadowing chuẩn ngữ điệu Đức.",
    intro:
      "Dành cho người học muốn tinh chỉnh độ chính xác, nhịp nói và vốn diễn đạt bản xứ ở mức thành thạo cao nhất.",
    goals: [
      "Nắm bắt tinh tế thành ngữ, cách chơi chữ, châm biếm và giọng vùng miền ở tốc độ nói nhanh.",
      "Tinh chỉnh ngữ điệu, ngắt nghỉ và sắc thái biểu cảm tiệm cận người bản xứ.",
      "Hệ thống hoá cấu trúc viết – nói học thuật và báo chí ở mức cao nhất.",
    ],
    studyTips:
      "Kết hợp Shadowing tốc độ gốc 1,0× với việc phân tích cách người nói sử dụng tiểu từ tình thái và cụm động từ cố định để câu nói tự nhiên và giàu sắc thái.",
    grammarLinks: [
      { title: "Tiểu từ tình thái (Modalpartikel)", href: "/ngu-phap/tieu-tu-va-tieu-tu-tinh-thai-modalpartikel" },
      { title: "Konjunktiv 1 – Câu tường thuật gián tiếp", href: "/ngu-phap/konjunktiv-1-cau-tuong-thuat" },
      { title: "Thì tương lai 2 (Futur 2)", href: "/ngu-phap/thi-tuong-lai-2-futur-2" },
    ],
    deckSlug: "nomen-verb-verbindungen",
  },
};

export const CEFR_LEVELS: readonly CefrLevel[] = ["A1", "A2", "B1", "B2", "C1", "C2"];

export function parseCefrLevel(raw: string): CefrLevel | null {
  const up = raw.trim().toUpperCase();
  return (CEFR_LEVELS as readonly string[]).includes(up) ? (up as CefrLevel) : null;
}

export const levelCatalogPath = (level: string) => `/tieng-duc/trinh-do/${level.trim().toLowerCase()}`;

/** Các trình độ hiện thực sự có bài học công khai (dùng cho sitemap & nav — không tạo trang rỗng/nội dung mỏng) */
export function activeLessonLevels(): { info: LevelCatalogInfo; count: number }[] {
  const counts = new Map<string, number>();
  for (const l of listLessons()) counts.set(l.level, (counts.get(l.level) ?? 0) + 1);
  return CEFR_LEVELS.flatMap((lv) => {
    const count = counts.get(lv) ?? 0;
    return count > 0 ? [{ info: LEVEL_CATALOG[lv], count }] : [];
  });
}

/**
 * Có cho Google index trang từng bài video (/tieng-duc/<slug>) và trang kênh (/tieng-duc/kenh/<kênh>) không.
 * Tắt từ 12/2026: AdSense từ chối vì "nội dung giá trị thấp" — mỗi trang bài ~80–90% là phụ đề chép từ video YouTube của kênh khác,
 * phần tiếng Việt do HalloVN viết chỉ ~10–20%. Trang vẫn mở và học bình thường, chỉ noindex + bỏ khỏi sitemap.
 * Bật lại khi trang bài có đủ nội dung tự viết (giới thiệu, giải thích từ vựng / ngữ pháp bằng tiếng Việt).
 */
export const INDEX_VIDEO_LESSONS = false;

/** Trang kênh có ít hơn số bài này → noindex (chống nội dung mỏng), vẫn mở được và vẫn có trong nav */
export const CHANNEL_MIN_INDEX = 3;

export type LessonChannel = {
  slug: string;
  name: string;
  url: string | null;
  count: number;
  levels: string[];
  kind: "video" | "podcast";
  cover: string | null;
};

/** Các kênh YouTube và chương trình Podcast có bài học công khai, nhiều bài trước — bài chưa biết kênh không có trang riêng */
export function lessonChannels(): LessonChannel[] {
  const map = new Map<string, LessonChannel>();
  for (const l of listLessons()) {
    const name = l.channel?.trim();
    if (!name) continue;
    const slug = channelSlug(name);
    const kind: "video" | "podcast" = isPodcastId(l.videoId) ? "podcast" : "video";
    const c = map.get(slug) ?? { slug, name, url: l.channelUrl || null, count: 0, levels: [], kind, cover: l.coverUrl || null };
    c.count++;
    if (!c.cover && l.coverUrl) c.cover = l.coverUrl;
    if (!c.levels.includes(l.level)) c.levels.push(l.level);
    map.set(slug, c);
  }
  const rank = (lv: string) => ((CEFR_LEVELS as readonly string[]).indexOf(lv) + 7) % 7;
  return [...map.values()]
    .map((c) => ({ ...c, levels: c.levels.sort((a, b) => rank(a) - rank(b)) }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "de"));
}

// ---- Trích xuất từ vựng quan trọng từ bài học khớp kho bộ từ (0 gọi AI, liên kết nội bộ 2 chiều) ----

export type ExtractedVocab = {
  word: string;
  gender: NounGender;
  plural: string;
  meaning: string;
  deckSlug: string;
  deckTitle: string;
  deckLevel: string;
  topic: string;
};

const STOP_WORDS = new Set([
  "aber", "alle", "allem", "allen", "aller", "alles", "also", "andere", "anderen", "anderer", "anders", "auch", "beim",
  "bin", "bist", "dabei", "dafür", "damit", "danach", "dann", "darf", "darüber", "darum", "dass", "dazu", "dein", "deine",
  "deinem", "deinen", "deiner", "denn", "deren", "dessen", "dich", "diese", "diesem", "diesen", "dieser", "dieses", "doch",
  "dort", "durch", "eigentlich", "ein", "eine", "einem", "einen", "einer", "eines", "einige", "einmal", "etwa", "etwas",
  "euch", "euer", "eure", "fast", "für", "ganz", "ganze", "gar", "geben", "gegen", "gehen", "genau", "gern", "gerne",
  "gibt", "groß", "große", "gut", "gute", "haben", "habt", "hast", "hatte", "hatten", "hätte", "heute", "hier", "hoch",
  "ihm", "ihn", "ihnen", "ihr", "ihre", "ihrem", "ihren", "ihrer", "immer", "jetzt", "kann", "kannst", "kein", "keine",
  "keinem", "keinen", "keiner", "klein", "kommen", "kommt", "können", "könnt", "konnte", "lassen", "leider", "machen",
  "macht", "man", "manche", "mehr", "mein", "meine", "meinem", "meinen", "meiner", "mich", "mir", "muss", "müssen",
  "musst", "nach", "natürlich", "nein", "neue", "neuen", "neuer", "nicht", "nichts", "noch", "nun", "nur", "oder", "ohne",
  "recht", "sagen", "sagt", "schon", "sehr", "sein", "seine", "seinem", "seinen", "seiner", "seit", "selbst", "sich",
  "sind", "so", "sogar", "soll", "sollen", "sollte", "sondern", "sonst", "über", "um", "und", "uns", "unser", "unsere",
  "unserem", "unseren", "unter", "viel", "viele", "vielen", "vielleicht", "vom", "von", "vor", "während", "wann", "war",
  "wäre", "waren", "warum", "was", "wegen", "weil", "weit", "weiter", "welche", "welchen", "welcher", "wenn", "wer",
  "werden", "werde", "wie", "wieder", "will", "willst", "wir", "wird", "wirklich", "wirst", "wo", "wohl", "wollen",
  "wollte", "wurde", "würde", "wurden", "zeit", "ziemlich", "zum", "zur", "zurück", "zusammen", "zwei", "zwischen",
]);

type DeckIndexEntry = ExtractedVocab & { priority: number };
let vocabIndexCache: Map<string, DeckIndexEntry[]> | null = null;

function deckRank(level: string): number {
  const i = (CEFR_LEVELS as readonly string[]).indexOf(level);
  return i < 0 ? 10 : i;
}

/** Dựng chỉ mục 1 lần từ 6 bộ từ đóng gói sẵn để trích từ quan trọng cho mỗi bài học tức thì (<1ms) */
function getVocabIndex(): Map<string, DeckIndexEntry[]> {
  if (vocabIndexCache) return vocabIndexCache;
  const idx = new Map<string, DeckIndexEntry[]>();
  const decks = listDecks()
    .map((s) => getDeck(s.slug))
    .filter((d): d is Deck => !!d);

  for (const deck of decks) {
    for (const w of deck.words) {
      const clean = w.word.trim();
      // Chỉ lập chỉ mục từ đơn ≥ 4 chữ (cụm từ cố định đã có riêng ở phần mẫu câu)
      if (!clean || /\s/.test(clean) || clean.length < 4) continue;
      const lower = clean.toLowerCase();
      if (STOP_WORDS.has(lower)) continue;
      const entry: DeckIndexEntry = {
        word: clean,
        gender: w.gender,
        plural: w.plural,
        meaning: w.meaning,
        deckSlug: deck.slug,
        deckTitle: deck.title,
        deckLevel: deck.level,
        topic: w.topic,
        priority: deckRank(deck.level),
      };
      const list = idx.get(lower);
      if (list) list.push(entry);
      else idx.set(lower, [entry]);
    }
  }
  vocabIndexCache = idx;
  return idx;
}

/** Trích 8–12 từ vựng đáng học xuất hiện thật trong phụ đề của bài, ưu tiên bộ từ đúng trình độ bài học */
export function extractLessonVocab(sentences: string[], lessonLevel: string, limit = 12): ExtractedVocab[] {
  const idx = getVocabIndex();
  const targetRank = deckRank(lessonLevel);
  const seen = new Map<string, { entry: DeckIndexEntry; freq: number; score: number }>();

  for (const sentence of sentences) {
    const tokens = sentence.match(/\p{L}{4,}/gu) ?? [];
    for (const tok of tokens) {
      const lower = tok.toLowerCase();
      if (STOP_WORDS.has(lower)) continue;
      const candidates = idx.get(lower);
      if (!candidates?.length) continue;

      const existing = seen.get(lower);
      if (existing) {
        existing.freq += 1;
        continue;
      }

      // Ưu tiên từ thuộc đúng trình độ bài học, rồi trình độ gần nhất; ưu tiên danh từ (có der/die/das)
      const best = [...candidates].sort((a, b) => {
        const da = Math.abs(a.priority - targetRank);
        const db = Math.abs(b.priority - targetRank);
        if (da !== db) return da - db;
        const na = a.gender === "der" || a.gender === "die" || a.gender === "das" ? 0 : 1;
        const nb = b.gender === "der" || b.gender === "die" || b.gender === "das" ? 0 : 1;
        return na - nb;
      })[0];

      // Nếu mục trong bộ từ là danh từ (viết hoa) mà token trong câu viết thường → bỏ để tránh ghép nhầm
      const isNoun = best.gender === "der" || best.gender === "die" || best.gender === "das";
      if (isNoun && tok[0] === tok[0].toLowerCase()) continue;

      const levelBonus = best.deckLevel === lessonLevel ? 30 : Math.abs(best.priority - targetRank) === 1 ? 15 : 0;
      const nounBonus = isNoun ? 10 : 0;
      const lengthBonus = Math.min(12, best.word.length);
      seen.set(lower, { entry: best, freq: 1, score: levelBonus + nounBonus + lengthBonus });
    }
  }

  return [...seen.values()]
    .sort((a, b) => b.score + Math.min(6, b.freq * 2) - (a.score + Math.min(6, a.freq * 2)))
    .slice(0, limit)
    .map(({ entry }) => ({
      word: entry.word,
      gender: entry.gender,
      plural: entry.plural,
      meaning: entry.meaning,
      deckSlug: entry.deckSlug,
      deckTitle: entry.deckTitle,
      deckLevel: entry.deckLevel,
      topic: entry.topic,
    }));
}

// ---- Lấy bản dịch tiếng Việt & cụm từ cố định ĐÃ CACHE sẵn trong SQLite (không gọi AI lúc render trang) ----

const sha1 = (text: string) => createHash("sha1").update(text.trim()).digest("hex");

export type LessonPhraseItem = { base: string; meaning: string; sentence: string };
export type LessonTranscriptLine = { text: string; vi: string | null; start: number };

export function lessonStudyContent(segments: Segment[]): {
  sentences: LessonTranscriptLine[];
  phrases: LessonPhraseItem[];
  translatedCount: number;
} {
  const merged = mergeIntoSentences(segments);
  const texts = merged.map((s) => s.text.trim()).filter(Boolean);
  if (!texts.length) return { sentences: [], phrases: [], translatedCount: 0 };

  const phrKeys = texts.map((t) => `phr1:vi:${sha1(t)}`);
  const cached = getTranslations([...new Set(phrKeys)]);

  const saved = savedTranslations(merged.map((s) => s.text.trim()));
  let translatedCount = 0;
  const sentences: LessonTranscriptLine[] = merged.map((s, i) => {
    const text = s.text.trim();
    const vi = saved[i] || null;
    if (vi) translatedCount++;
    return { text, vi, start: s.start };
  });

  const phraseSeen = new Set<string>();
  const phrases: LessonPhraseItem[] = [];
  for (const s of sentences) {
    if (!s.text || phrases.length >= 10) break;
    const raw = cached.get(`phr1:vi:${sha1(s.text)}`);
    if (!raw) continue;
    try {
      const list = JSON.parse(raw) as Phrase[];
      if (!Array.isArray(list)) continue;
      for (const p of list) {
        if (!p?.base || !p?.meaning) continue;
        const k = p.base.toLowerCase();
        if (phraseSeen.has(k)) continue;
        phraseSeen.add(k);
        phrases.push({ base: p.base, meaning: p.meaning, sentence: s.text });
        if (phrases.length >= 10) break;
      }
    } catch {}
  }

  return { sentences, phrases, translatedCount };
}

/** 4 bài học công khai liên quan (ưu tiên cùng trình độ, rồi trình độ kế tiếp) */
export function relatedLessons(currentId: number, level: string, limit = 4): LessonSummary[] {
  const all = listLessons().filter((l) => l.id !== currentId);
  const same = all.filter((l) => l.level === level);
  const info = parseCefrLevel(level) ? LEVEL_CATALOG[parseCefrLevel(level)!] : null;
  const next = info?.nextLevel ? all.filter((l) => l.level === info.nextLevel) : [];
  const rest = all.filter((l) => l.level !== level && l.level !== info?.nextLevel);
  return [...same, ...next, ...rest].slice(0, limit);
}

/** Bộ từ vựng tương ứng trình độ bài học (liên kết nội bộ sang kho Từ vựng) */
export function deckForLevel(level: string): { slug: string; title: string; wordCount: number } | null {
  const lv = parseCefrLevel(level);
  const slug = lv ? LEVEL_CATALOG[lv].deckSlug : null;
  if (!slug) return null;
  const d = getDeck(slug);
  return d ? { slug: d.slug, title: d.title, wordCount: d.words.length } : null;
}
