import type { NextRequest } from "next/server";
import { clientIp } from "@/lib/crawl-guard";
import { getDeck, listDecks, type DeckWord } from "@/lib/decks";
import { dictionaryForm } from "@/lib/lesson-search";
import { allow } from "@/lib/rate-limit";

type SearchEntry = {
  word: string;
  gender: DeckWord["gender"];
  plural: string;
  meaning: string;
  example: string;
  deckSlug: string;
  deckTitle: string;
  deckLevel: string;
  levelRank: number;
  normDe: string;
  normVi: string;
};

const LEVEL_RANK: Record<string, number> = { A1: 1, A2: 2, B1: 3, B2: 4, C1: 5, C2: 6 };

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ß/g, "ss")
    .replace(/\s+/g, " ")
    .trim();
}

/** Có dấu riêng của tiếng Việt → tìm theo nghĩa, giữ nguyên dấu: bỏ dấu thì "đến" thành "den" và khớp nhầm Denkmal, denn… */
const VIETNAMESE = /[ăđơưạảãấầẩẫậắằẳẵặẹẻẽếềểễệỉịĩọỏốồổỗộớờởỡợụủũứừửữựỳỵỷỹ]/;

function scoreVietnamese(meaning: string, q: string): number {
  const m = meaning.normalize("NFC").toLowerCase();
  if (m === q) return 100;
  const senses = m.split(/[,;·/(]/).map((s) => s.trim());
  if (senses[0] === q) return 95;
  if (senses.includes(q)) return 85;
  const words = ` ${m.replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  if (words.startsWith(` ${q} `)) return 70;
  if (words.includes(` ${q} `)) return 50;
  return words.includes(` ${q}`) ? 30 : 0; // đang gõ dở
}

let indexCache: SearchEntry[] | null = null;

function getIndex(): SearchEntry[] {
  if (indexCache) return indexCache;
  const out: SearchEntry[] = [];
  for (const summary of listDecks()) {
    const deck = getDeck(summary.slug);
    if (!deck) continue;
    const rank = LEVEL_RANK[deck.level] ?? 9;
    for (const w of deck.words) {
      out.push({
        word: w.word,
        gender: w.gender,
        plural: w.plural,
        meaning: w.meaning,
        example: w.example,
        deckSlug: deck.slug,
        deckTitle: deck.title,
        deckLevel: deck.level,
        levelRank: rank,
        normDe: norm(w.word),
        normVi: norm(w.meaning),
      });
    }
  }
  indexCache = out;
  return out;
}

/**
 * GET /api/v1/vocab/search?q=<từ_khoá>
 * Tra cứu tức thì trên toàn bộ các bộ từ vựng đóng gói sẵn, hiểu cả dạng chia ("aufgestanden" → aufstehen). Không gọi AI.
 */
export async function GET(req: NextRequest) {
  if (!allow(`vocab-search:${clientIp(req)}`, 90, 60_000)) {
    return Response.json({ error: "Quá nhiều lượt tra cứu, thử lại sau ít phút." }, { status: 429 });
  }

  const raw = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (raw.length < 2) {
    return Response.json({ items: [] });
  }

  const qFull = norm(raw);
  const q = qFull.replace(/^(der|die|das)\s+/, "") || qFull;

  const base = norm(dictionaryForm(raw)); // dạng từ điển; khác q khi người dùng gõ dạng chia

  const rawVi = raw.normalize("NFC").toLowerCase().replace(/\s+/g, " ");
  const vietnamese = VIETNAMESE.test(rawVi);

  const scored: { score: number; entry: SearchEntry }[] = [];
  const seen = new Set<string>();

  for (const e of getIndex()) {
    let score = 0;
    if (vietnamese) score = scoreVietnamese(e.meaning, rawVi);
    else if (e.normDe === q) score = 100;
    else if (e.normDe.startsWith(q)) score = 80;
    else if (e.normVi === q) score = 75;
    else if (e.normVi.startsWith(q) || e.normVi.includes(`, ${q}`) || e.normVi.includes(`; ${q}`)) score = 70;
    else if (base !== q && (e.normDe === base || e.normDe === `sich ${base}`)) score = 72;
    else if (e.normDe.includes(q)) score = 50;
    else if (e.normVi.includes(q)) score = 35;

    if (score === 0) continue;

    // Ưu tiên danh từ có giống rõ ràng và bộ từ trình độ thấp hơn khi bằng điểm
    const genderBonus = e.gender === "der" || e.gender === "die" || e.gender === "das" ? 2 : 0;
    scored.push({ score: score + genderBonus, entry: e });
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.entry.levelRank - b.entry.levelRank ||
      a.entry.word.length - b.entry.word.length ||
      a.entry.word.localeCompare(b.entry.word, "de"),
  );

  const items = [];
  for (const { entry } of scored) {
    const dedupeKey = `${entry.gender}|${entry.normDe}|${entry.normVi}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    items.push({
      word: entry.word,
      gender: entry.gender,
      plural: entry.plural,
      meaning: entry.meaning,
      example: entry.example,
      deckSlug: entry.deckSlug,
      deckTitle: entry.deckTitle,
      deckLevel: entry.deckLevel,
    });
    if (items.length >= 12) break;
  }

  return Response.json(
    { items },
    { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=600" } },
  );
}
