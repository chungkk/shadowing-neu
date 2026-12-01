import "server-only";
import { hasAnyPunctuateProvider, markProviderFailure, nextPunctuateProviders } from "./ai-providers";
import type { Segment, Word } from "./subtitles";

/**
 * Thêm dấu câu cho phụ đề tự động của YouTube (nhiều video không có dấu chấm, phẩy nào
 * → không chia được thành câu). Gửi phần CHỮ (không gửi audio) cho một mô hình ngôn ngữ
 * tương thích OpenAI (luân phiên đều Groq ↔ Google AI Studio / Gemini ↔ Cloudflare Workers AI, lỗi/429 tự dự phòng),
 * rồi ráp dấu câu / chữ hoa trở lại đúng từng từ gốc — chữ và thời gian từng từ giữ nguyên như YouTube.
 *
 * Biến môi trường (tuỳ chọn):
 * - PUNCTUATE_MODEL         mô hình Groq (mặc định "openai/gpt-oss-20b"; đặt "off" để tắt hẳn)
 * - GEMINI_PUNCTUATE_MODEL  mô hình Gemini (mặc định GEMINI_TRANSLATE_MODEL = "gemini-3.5-flash-lite"; đặt "off" để tắt Gemini)
 * - CLOUDFLARE_PUNCTUATE_MODEL mô hình Cloudflare (mặc định CLOUDFLARE_TRANSLATE_MODEL; đặt "off" để tắt Cloudflare)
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

async function callModel(text: string, systemPrompt: string): Promise<string> {
  const list = nextPunctuateProviders();
  if (!list.length) throw new Error("Chưa cấu hình AI thêm dấu câu.");

  let lastErr: Error = new Error("Không thêm được dấu câu lúc này.");
  for (let idx = 0; idx < list.length; idx++) {
    const p = list[idx];
    const isLast = idx === list.length - 1;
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
        // Gặp 429: nếu còn provider dự phòng → chuyển ngay; nếu là provider cuối → chờ rồi thử lại
        if (res.status === 429) {
          const errText = await res.text();
          markProviderFailure(p, 429, res.headers.get("retry-after"), Date.now(), errText);
          const isDailyCap = /10,?000\s*neurons|daily free allocation|\b(3036|4006)\b/i.test(errText);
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
        if (content || !text.trim()) return content;
        lastErr = new Error(`Lỗi API thêm dấu câu (${p.name}): trả về rỗng`);
        break;
      }
    } catch (e) {
      lastErr = e instanceof Error ? e : new Error(String(e));
    }
    if (!isLast) console.error("[punctuate] chuyển provider dự phòng:", lastErr.message);
  }
  throw lastErr;
}

/** Trả về bản phụ đề có dấu câu (giữ nguyên số từ + thời gian). Lỗi → trả về bản gốc. */
export async function addPunctuation(segs: Segment[], lang = "de"): Promise<Segment[]> {
  const words = segs.flatMap((s) => s.words?.map(([, w]) => w) ?? s.text.split(" "));
  const fixed = [...words];
  const starts = Array.from({ length: Math.ceil(words.length / CHUNK) }, (_, k) => k * CHUNK);
  const systemPrompt = lang.toLowerCase().startsWith("de") ? PROMPT_DE : PROMPT_MULTI(lang || "source");

  try {
    let next = 0;
    await Promise.all(
      Array.from({ length: Math.min(PARALLEL, starts.length) }, async () => {
        while (next < starts.length) {
          const s = starts[next++];
          const input = words.slice(s, s + CHUNK + OVERLAP);
          const aligned = align(input, (await callModel(input.join(" "), systemPrompt)).split(/\s+/));
          // Chỉ nhận phần chính của khúc; phần OVERLAP do khúc sau xử lý
          for (let k = 0; k < Math.min(CHUNK, input.length); k++) fixed[s + k] = aligned[k];
        }
      }),
    );
  } catch (e) {
    console.error("[punctuate]", (e as Error).message);
    return segs;
  }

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
