import "server-only";
import { hasAnyPunctuateProvider, isDailyQuota, markProviderFailure, nextPunctuateProviders, noteHang, noteQuota } from "./ai-providers";
import type { Segment, Word } from "./subtitles";

/**
 * Thêm dấu câu cho phụ đề tự động của YouTube (nhiều video không có dấu chấm, phẩy nào
 * → không chia được thành câu). Gửi phần CHỮ (không gửi audio) cho một mô hình ngôn ngữ
 * tương thích OpenAI (Groq 20b luân phiên đều các key → Gemini → Groq 120b; lỗi / 429 / trả về mà vẫn thiếu dấu câu → tự dự phòng),
 * rồi ráp dấu câu / chữ hoa trở lại đúng từng từ gốc — chữ và thời gian từng từ giữ nguyên như YouTube.
 *
 * Biến môi trường (tuỳ chọn):
 * - PUNCTUATE_MODEL         mô hình Groq (mặc định "openai/gpt-oss-20b"; đặt "off" để tắt hẳn)
 * - PUNCTUATE_API_URL/KEY   endpoint chat completions tuỳ chỉnh (mặc định suy ra từ TRANSCRIBE_API_URL/KEY)
 */
const CHUNK = 450; // số từ mỗi lần gửi (tăng để giảm số vòng gọi LLM khi khôi phục dấu câu)
const OVERLAP = 40; // gửi thêm vài chục từ phía sau làm ngữ cảnh, để cuối khúc không bị chấm sai
const PARALLEL = 5;

export const punctuationEnabled = () => hasAnyPunctuateProvider();

const PROMPT_DE =
  "Du setzt Satzzeichen in automatisch erzeugte deutsche Untertitel. Füge Punkt, Komma, Fragezeichen " +
  "und Ausrufezeichen ein und korrigiere die Groß-/Kleinschreibung. Ändere, ergänze oder lösche KEINE " +
  "Wörter und behalte die Reihenfolge exakt bei. Antworte nur mit dem Text.";

const PROMPT_MULTI = (lang: string) =>
  `Restore punctuation (periods, commas, question marks, exclamation marks) and capitalization in this auto-generated ${lang} transcript. ` +
  "Do NOT translate, add, remove, or reorder any words. Keep every original word in exact order. Reply with the punctuated text only.";

const CJK_RE = /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u;
const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Phụ đề gần như không có dấu kết thúc câu (< 1 dấu / 40 từ) */
export function lacksPunctuation(segs: Segment[]): boolean {
  const sample = segs.slice(0, 20).map((s) => s.text).join(" ");
  if (CJK_RE.test(sample)) return false; // CJK không tách từ bằng khoảng trắng → không dùng LCS theo từ
  const words = segs.flatMap((s) => s.text.split(" "));
  if (words.length < 30) return false;
  return words.filter((w) => /[.!?…]["»“”']?$/.test(w)).length < words.length / 40;
}

const wordsOf = (segs: Segment[]) => segs.flatMap((s) => s.words?.map(([, w]) => w) ?? s.text.split(" "));
const isEnd = (w: string) => /[.!?…]["»“”']?$/.test(w);
/** Đoạn dài hơn chừng này từ mà không có dấu kết thúc câu = bị bỏ sót (người nói thật hiếm khi tới 60 từ) */
const MAX_RUN = 100;

/** Các đoạn [đầu, cuối) dài hơn MAX_RUN từ mà không có dấu kết thúc câu nào */
export function unpunctuatedRuns(words: string[], maxRun = MAX_RUN): [number, number][] {
  const runs: [number, number][] = [];
  let from = 0;
  for (let i = 0; i <= words.length; i++) {
    if (i < words.length && !isEnd(words[i])) continue;
    if (i - from > maxRun) runs.push([from, Math.min(i + 1, words.length)]);
    from = i + 1;
  }
  return runs;
}

/** Còn đoạn dài thiếu dấu câu → đừng lưu vĩnh viễn, để lần sau thử lại */
export const punctuationIncomplete = (segs: Segment[]) =>
  !CJK_RE.test(segs.slice(0, 20).map((s) => s.text).join(" ")) && unpunctuatedRuns(wordsOf(segs)).length > 0;

/**
 * Mô hình có thật sự thêm dấu câu không? gpt-oss-20b đôi khi trả HTTP 200 nhưng chép lại y nguyên chữ, không một dấu nào.
 * Khúc ngắn (< 60 từ) không đủ để kết luận → chấp nhận.
 */
export const punctuatedEnough = (words: string[]) =>
  words.length < 60 || (words.filter(isEnd).length >= words.length / 40 && !unpunctuatedRuns(words).length);

/**
 * Ghép kết quả của mô hình vào từ gốc bằng LCS (mô hình đôi khi bỏ / gộp / sửa 1 từ):
 * từ khớp → lấy bản có dấu câu + chữ hoa; không khớp → giữ nguyên từ gốc.
 */
function align(original: string[], output: string[]): string[] {
  const a = original.map(norm);
  const b = output.map(norm);
  const n = a.length;
  const m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] && a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const result = [...original];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] && a[i] === b[j]) {
      result[i] = output[j];
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }
  return result;
}

/** `main` = số từ đầu khúc sẽ được dùng (phần sau chỉ là ngữ cảnh). Trả về từng từ gốc kèm dấu câu. */
async function punctuateChunk(input: string[], main: number, systemPrompt: string): Promise<string[]> {
  const text = input.join(" ");
  const list = nextPunctuateProviders();
  if (!list.length) throw new Error("Chưa cấu hình AI thêm dấu câu.");

  let lastErr: Error = new Error("Không thêm được dấu câu lúc này.");
  let best: string[] | null = null; // kết quả thiếu dấu câu nhưng đỡ hơn không có
  const weak = new Set<string>(); // model vừa trả về thiếu dấu câu hoặc đang treo → key khác cùng model cũng vậy, bỏ qua
  const ends = (ws: string[]) => ws.filter(isEnd).length;
  for (let idx = 0; idx < list.length; idx++) {
    const p = list[idx];
    const isLast = idx === list.length - 1;
    if (weak.has(p.name)) continue;
    try {
      for (let attempt = 0; ; attempt++) {
        const res = await fetch(p.url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.key}` },
          body: JSON.stringify({
            model: p.model,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: text },
            ],
            ...p.extra,
          }),
          signal: AbortSignal.timeout(30_000),
        });
        noteQuota(p, res.headers);
        // Gặp 429: nếu còn provider dự phòng → chuyển ngay; nếu là provider cuối → chờ rồi thử lại
        if (res.status === 429) {
          const errText = await res.text();
          markProviderFailure(p, 429, res.headers.get("retry-after"), Date.now(), errText);
          const isDailyCap = isDailyQuota(errText);
          if (!isLast || isDailyCap) {
            lastErr = new Error(`Lỗi API thêm dấu câu (${p.name} 429)`);
            break;
          }
          if (attempt < 2) {
            const wait = Math.min(Number(res.headers.get("retry-after")) || 2 ** attempt * 2, 15);
            await new Promise((r) => setTimeout(r, wait * 1000));
            continue;
          }
        }
        if (!res.ok) {
          const errText = await res.text();
          markProviderFailure(p, res.status, res.headers.get("retry-after"), Date.now(), errText);
          lastErr = new Error(`Lỗi API thêm dấu câu (${p.name} ${res.status}): ${errText.slice(0, 200)}`);
          break;
        }
        const data: { choices?: { message?: { content?: string } }[] } = await res.json();
        const content = (data.choices?.[0]?.message?.content ?? "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
        if (content) {
          const aligned = align(input, content.split(/\s+/)).slice(0, main);
          if (punctuatedEnough(aligned)) return aligned;
          if (!best || ends(aligned) > ends(best)) best = aligned;
          weak.add(p.name);
        }
        lastErr = new Error(`Lỗi API thêm dấu câu (${p.name}): trả về ${content ? "nhưng vẫn thiếu dấu câu" : "rỗng"}`);
        break;
      }
    } catch (e) {
      if (noteHang(p, e)) weak.add(p.name);
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
    if (!isLast) console.error("[punctuate] chuyển provider dự phòng:", lastErr.message);
  }
  if (best) return best;
  throw lastErr;
}

/** Trả về bản phụ đề có dấu câu (giữ nguyên số từ + thời gian). Khúc nào lỗi thì giữ nguyên khúc đó; mọi khúc lỗi → bản gốc. */
export async function addPunctuation(segs: Segment[], lang = "de"): Promise<Segment[]> {
  return punctuateRanges(segs, [[0, wordsOf(segs).length]], lang);
}

/**
 * Bảo đảm phụ đề tiếng Đức có dấu câu: thiếu gần hết → thêm cho cả bài; chỉ thiếu vài đoạn (AI lỗi giữa chừng,
 * Whisper bỏ dấu một quãng) → chỉ gửi các đoạn đó. Đủ rồi → không gọi AI.
 */
export async function ensurePunctuation(segs: Segment[]): Promise<Segment[]> {
  if (!punctuationEnabled()) return segs;
  if (lacksPunctuation(segs)) return addPunctuation(segs);
  return punctuationIncomplete(segs) ? punctuateRanges(segs, unpunctuatedRuns(wordsOf(segs)), "de") : segs;
}

async function punctuateRanges(segs: Segment[], ranges: [number, number][], lang: string): Promise<Segment[]> {
  const words = wordsOf(segs);
  const fixed = [...words];
  const starts = ranges.flatMap(([a, b]) =>
    Array.from({ length: Math.ceil((b - a) / CHUNK) }, (_, k) => ({ s: a + k * CHUNK, n: Math.min(CHUNK, b - a - k * CHUNK) })),
  );
  const systemPrompt = lang.toLowerCase().startsWith("de") ? PROMPT_DE : PROMPT_MULTI(lang || "source");

  let next = 0;
  let failed = 0;
  let lastErr = "";
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, starts.length) }, async () => {
      while (next < starts.length) {
        const { s, n } = starts[next++];
        try {
          // Chỉ nhận phần chính của khúc (n từ); phần OVERLAP chỉ là ngữ cảnh
          const aligned = await punctuateChunk(words.slice(s, s + n + OVERLAP), n, systemPrompt);
          for (let k = 0; k < n; k++) fixed[s + k] = aligned[k];
        } catch (e) {
          // Một khúc lỗi (mọi nhà cung cấp đều hết lượt) không được làm mất dấu câu của cả bài
          failed++;
          lastErr = (e as Error).message;
        }
      }
    }),
  );
  if (failed) console.error(`[punctuate] ${failed}/${starts.length} khúc giữ nguyên (lỗi): ${lastErr}`);
  if (failed === starts.length) return segs;

  // Trả từng từ về đúng dòng / đúng mốc thời gian cũ
  let k = 0;
  return segs.map((s) => {
    if (s.words) {
      const ws = s.words.map(([t, , e]): Word => (e === undefined ? [t, fixed[k++]] : [t, fixed[k++], e]));
      return { ...s, words: ws, text: ws.map(([, w]) => w).join(" ") };
    }
    const n = s.text.split(" ").length;
    const text = fixed.slice(k, k + n).join(" ");
    k += n;
    return { ...s, text };
  });
}
