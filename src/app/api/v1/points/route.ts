import type { NextRequest } from "next/server";
import { awardDictWords, chargeDictHints, getDictStreak, getHintedWords, getOpenPoints, getOpenWords, getPointIdx, getPoints, resetDictStreak, streakInfo } from "@/lib/db";
import { checkSlots, dictationWordCount, normalizeDictLevel, slotsFromInput } from "@/lib/dictation";
import { apiUser, body, fail, str } from "@/lib/api";
import { dictationSentenceFor, sourceEarnsPoints } from "@/lib/access";
import { allow } from "@/lib/rate-limit";
import { DICTATION_MAX_CONCURRENT, DICTATION_MIN_PERCENT } from "@/lib/lesson-lock";
import { isDictationLockedFor } from "@/lib/progress";

/**
 * Điểm chính tả của người đang đăng nhập: gõ đúng 1 từ → +1 điểm cơ bản, đúng liên tiếp thưởng combo (3–4: +2, 5–9: +3, 10+: +4/từ),
 * sai hoặc bấm xem gợi ý → chuỗi về 0; mỗi từ bấm xem → −2 điểm. Mỗi từ của câu chỉ tính điểm 1 lần.
 * source: "/lesson/<id>" (như /progress) · tz: phút, như Date.getTimezoneOffset() — để tính "hôm nay".
 */

const SOURCE_RE = /^\/lesson\/[\w-]{1,64}$/;

const tzOf = (v: unknown) => (Number.isFinite(Number(v)) && Math.abs(Number(v)) <= 840 ? Number(v) : 0);
const withDayStreak = (userId: number, tz: number) => {
  const s = streakInfo(userId, tz);
  return { dayStreak: s.streak, studiedToday: s.studiedToday };
};

/** GET ?tz=… → { total, today, streak, dayStreak, studiedToday } · thêm ?source=… → kèm { idx, open, openWords } */
export async function GET(req: NextRequest) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const q = req.nextUrl.searchParams;
  const tz = tzOf(q.get("tz"));
  const points = getPoints(user.id, tz);
  const streak = getDictStreak(user.id);
  const ds = withDayStreak(user.id, tz);
  const source = q.get("source");
  if (source === null) return Response.json({ ...points, streak, ...ds });
  if (!SOURCE_RE.test(source)) return fail("source không hợp lệ");
  return Response.json({
    ...points,
    streak,
    ...ds,
    idx: getPointIdx(user.id, source),
    open: getOpenPoints(user.id, source),
    openWords: getOpenWords(user.id, source),
    hinted: getHintedWords(user.id, source),
  });
}

/**
 * POST { source, idx, input, revealed?, streak?, tz? } → { awarded, gain, streak, total, today }
 * POST { source, idx, hints, tz? } → { total, today, streak: 0 }: vừa xem `hints` từ của câu idx → trừ điểm + reset chuỗi
 * POST { resetStreak: true, tz? } → { total, today, streak: 0 }: bấm Kiểm tra còn sai hoặc bỏ dở từ sai → reset chuỗi
 */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!allow(`points:u:${user.id}`, 900, 10 * 60 * 1000)) return fail("Quá nhiều lượt trong thời gian ngắn, thử lại sau ít phút.", 429);
  const b = await body<{
    source?: string;
    idx?: number;
    input?: string;
    revealed?: number[];
    level?: string;
    clozeV?: number;
    hints?: number;
    streak?: number;
    resetStreak?: boolean;
    tz?: number;
  }>(req);
  const tz = tzOf(b.tz);
  if (b.resetStreak) {
    resetDictStreak(user.id);
    return Response.json({ ...getPoints(user.id, tz), streak: 0, ...withDayStreak(user.id, tz) });
  }
  const source = str(b.source);
  if (!SOURCE_RE.test(source)) return fail("source không hợp lệ");
  if (typeof b.idx !== "number" || !Number.isInteger(b.idx) || b.idx < 0 || b.idx >= 10000) return fail("idx không hợp lệ");
  // Chính tả bài này đang khoá (đủ 3 bài dở < 90%, bài này chưa bắt đầu) → không cộng / trừ Exp
  if (isDictationLockedFor(user.id, source)) {
    return fail(`Đang học dở đủ ${DICTATION_MAX_CONCURRENT} bài Chính tả — đạt ≥ ${DICTATION_MIN_PERCENT}% 1 bài để mở bài mới`, 403);
  }
  if (b.hints !== undefined) {
    if (typeof b.hints !== "number" || !Number.isInteger(b.hints) || b.hints < 1 || b.hints > 200) return fail("hints không hợp lệ");
    if (!sourceEarnsPoints(source)) {
      resetDictStreak(user.id);
      return Response.json({ ...getPoints(user.id, tz), streak: 0, ...withDayStreak(user.id, tz) });
    }
    return Response.json({ ...chargeDictHints(user.id, source, b.idx, b.hints, tz), ...withDayStreak(user.id, tz) });
  }
  const [, kind, id] = source.split("/");
  const sentence = kind === "lesson" && /^\d+$/.test(id) ? dictationSentenceFor(user, Number(id), b.idx) : null;
  if (sentence === null) return fail("Không có câu này trong bài chính tả");
  const input = str(b.input);
  // Dài quá câu gốc (ä → ae dài gấp đôi + khoảng trắng giữ chỗ các ô trống) → khỏi chấm, tránh tốn CPU
  const revealed = Array.isArray(b.revealed) ? b.revealed.filter(Number.isInteger).slice(0, 200) : [];
  const level = normalizeDictLevel(b.level);
  const check =
    input.length <= sentence.length * 2 + 200
      ? checkSlots(sentence, slotsFromInput(sentence, input), new Set(revealed), level, level === "cloze" && b.clozeV !== 2)
      : null;
  if (!check?.correct) return fail("Câu chép chưa đúng");
  const maxWords = dictationWordCount(sentence, "easy");
  const awarded = awardDictWords(user.id, source, b.idx, check.correct, check.total, b.streak, tz, maxWords);
  return Response.json({ ...awarded, ...withDayStreak(user.id, tz) });
}
