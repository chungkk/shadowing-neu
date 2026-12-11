import "server-only";
import { addSentenceWriting, getStarred, lessonLevelBySource, setStarredPattern, type SentenceWriting } from "./db";
import { chatJson } from "./translate";

/**
 * Luyện đặt câu theo câu ⭐ (web):
 * - pattern: AI nêu mẫu cần bắt chước trong câu gốc (tạo 1 lần, lưu vào starred_sentences.pattern)
 * - grade:   người học tự viết 1 câu theo mẫu → AI chấm, sửa lỗi, giải thích bằng tiếng Việt
 */

export type SentencePattern = {
  /** Mẫu ngắn gọn, vd. "sollen + Infinitiv (cuối câu)" */
  pattern: string;
  /** Giải thích mẫu bằng tiếng Việt, 1–2 câu */
  explain: string;
  /** Bản dịch tiếng Việt của câu gốc */
  translation: string;
  /** Gợi ý chủ đề để tự đặt câu, vd. "Kể việc bạn nên làm cuối tuần" */
  idea: string;
};

export type WritingError = { wrong: string; right: string; explain: string };

export type WritingResult = {
  /** 0–10 */
  score: number;
  verdict: "correct" | "close" | "wrong";
  /** Câu đã sửa (giữ nguyên ý người viết); câu đúng thì trùng câu gốc người viết */
  corrected: string;
  errors: WritingError[];
  /** Có dùng đúng mẫu của câu ⭐ không */
  usesPattern: boolean;
  /** Nhận xét ngắn bằng tiếng Việt */
  feedback: string;
  /** Một câu tự nhiên hơn cùng ý, đúng trình độ ("" nếu câu đã tự nhiên) */
  better: string;
  /** Bản dịch tiếng Việt câu người viết (theo ý đã sửa) */
  translation: string;
};

/** Hạn mức riêng: số câu gửi AI chấm mỗi 24 giờ cho mỗi người (admin không giới hạn) */
export const WRITING_DAILY_LIMIT = 40;

const s = (x: unknown) => (typeof x === "string" ? x.trim() : "");

const PATTERN_PROMPT = `Bạn là giáo viên tiếng Đức cho người Việt. Nhận JSON { sentence, level } (câu tiếng Đức người học đã lưu, level = trình độ CEFR nếu biết).
Chọn ĐÚNG 1 cấu trúc ngữ pháp / mẫu câu đáng học nhất trong câu để người học tự đặt câu tương tự (vd. "sollen + Infinitiv", "weil + động từ cuối câu", "in + Dativ (chỉ vị trí)", "sich freuen auf + Akkusativ").
Trả JSON: { "pattern": "<mẫu ngắn gọn, ≤ 60 ký tự>", "explain": "<giải thích mẫu bằng tiếng Việt, 1–2 câu, có nêu vị trí động từ/cách nếu liên quan>", "translation": "<dịch câu sang tiếng Việt tự nhiên>", "idea": "<1 gợi ý tình huống đời thường để người học tự đặt câu, tiếng Việt, ≤ 80 ký tự>" }`;

const GRADE_PROMPT = `Bạn là giáo viên tiếng Đức chấm bài cho người Việt. Nhận JSON { model, pattern, level, attempt }:
- model: câu tiếng Đức mẫu người học đã lưu; pattern: mẫu cần luyện; level: trình độ CEFR (có thể trống)
- attempt: câu người học TỰ VIẾT theo mẫu.
Chấm attempt:
- CHỈ sửa lỗi thật (chính tả, viết hoa danh từ, chia động từ, giống/cách/đuôi tính từ, trật tự từ, giới từ, dùng từ sai nghĩa). Câu đúng nhưng khác cách bạn sẽ viết thì KHÔNG coi là lỗi. Giữ nguyên ý người viết.
- Người học được TỰ DO chọn nội dung: attempt KHÔNG cần cùng chủ đề hay cùng từ vựng với câu mẫu.
- usesPattern: attempt có dùng cấu trúc "pattern" không. Mọi ngôi, thì, dạng chia của cùng cấu trúc đều tính (vd. soll / sollst / solltest / sollte đều là "sollen + Infinitiv"); dùng cấu trúc nhưng sai ngữ pháp vẫn là true.
- score 0–10: 10 = đúng hoàn toàn và dùng mẫu; trừ điểm theo mức độ lỗi; không dùng mẫu thì tối đa 6; không phải tiếng Đức / chép y nguyên câu mẫu thì 0.
- verdict: "correct" (không lỗi ngữ pháp/chính tả và dùng mẫu), "close" (1–2 lỗi nhỏ, hoặc câu đúng nhưng không dùng mẫu), "wrong" (lỗi nặng hoặc khó hiểu).
- feedback: nếu usesPattern = false thì nói rõ cần thêm cấu trúc nào.
Trả JSON: { "score": <số nguyên>, "verdict": "correct"|"close"|"wrong", "corrected": "<câu đã sửa; không lỗi thì giữ nguyên attempt>", "errors": [{ "wrong": "<đoạn sai trong attempt>", "right": "<đoạn đúng>", "explain": "<vì sao, tiếng Việt, 1 câu>" }], "usesPattern": true|false, "feedback": "<nhận xét ngắn tiếng Việt, động viên, ≤ 2 câu>", "better": "<1 câu tự nhiên hơn cùng ý, đúng trình độ; nếu attempt đã tự nhiên thì "">", "translation": "<dịch câu đã sửa sang tiếng Việt>" }`;

const isPattern = (x: unknown): x is SentencePattern => {
  const o = x as Record<string, unknown>;
  return !!s(o?.pattern) && !!s(o?.explain) && !!s(o?.translation);
};

const isResult = (x: unknown): x is WritingResult => {
  const o = x as Record<string, unknown>;
  return (
    !!o &&
    typeof o.score === "number" &&
    ["correct", "close", "wrong"].includes(o.verdict as string) &&
    !!s(o.corrected) &&
    Array.isArray(o.errors) &&
    typeof o.usesPattern === "boolean"
  );
};

/** Mẫu câu của câu ⭐ (gọi AI lần đầu rồi lưu lại) */
export async function starPattern(userId: number, starId: number): Promise<SentencePattern | { error: string }> {
  const star = getStarred(userId, starId);
  if (!star) return { error: "Không tìm thấy câu" };
  if (star.pattern) {
    try {
      const p = JSON.parse(star.pattern) as unknown;
      if (isPattern(p)) return p;
    } catch {}
  }
  const { provider, ...r } = await chatJson(PATTERN_PROMPT, { sentence: star.text, level: lessonLevelBySource(star.sourceUrl) }, isPattern, {
    prefer: "groq-gemini",
    timeoutMs: 15_000,
  });
  void provider;
  const p: SentencePattern = { pattern: s(r.pattern).slice(0, 80), explain: s(r.explain).slice(0, 400), translation: s(r.translation).slice(0, 500), idea: s(r.idea).slice(0, 160) };
  setStarredPattern(userId, starId, JSON.stringify(p));
  return p;
}

const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Chấm câu người học viết theo câu ⭐ rồi lưu lại */
export async function gradeWriting(userId: number, starId: number, attempt: string): Promise<{ writing: SentenceWriting; result: WritingResult } | { error: string }> {
  const star = getStarred(userId, starId);
  if (!star) return { error: "Không tìm thấy câu" };
  const text = attempt.replace(/\s+/g, " ").trim().slice(0, 300);
  if (text.split(" ").length < 3) return { error: "Hãy viết một câu đầy đủ (ít nhất 3 từ)." };
  if (norm(text) === norm(star.text)) return { error: "Đây là câu mẫu. Hãy tự đặt một câu mới theo mẫu nhé." };
  const p = await starPattern(userId, starId);
  if ("error" in p) return p;
  const { provider, ...r } = await chatJson(
    GRADE_PROMPT,
    { model: star.text, pattern: p.pattern, level: lessonLevelBySource(star.sourceUrl), attempt: text },
    isResult,
    { prefer: "groq-gemini", timeoutMs: 20_000 },
  );
  void provider;
  const result: WritingResult = {
    score: Math.max(0, Math.min(10, Math.round(r.score))),
    verdict: r.verdict,
    corrected: s(r.corrected).slice(0, 400),
    errors: r.errors
      .map((e) => ({ wrong: s(e?.wrong), right: s(e?.right), explain: s(e?.explain) }))
      .filter((e) => e.wrong || e.right)
      .slice(0, 8),
    usesPattern: r.usesPattern,
    feedback: s(r.feedback).slice(0, 400),
    better: s(r.better).slice(0, 400),
    translation: s(r.translation).slice(0, 400),
  };
  // AI báo "đúng" mà vẫn liệt kê lỗi → tin danh sách lỗi
  if (result.errors.length && result.verdict === "correct") result.verdict = "close";
  const writing = addSentenceWriting(userId, starId, text, JSON.stringify(result), result.score);
  return { writing, result };
}
