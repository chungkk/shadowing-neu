import type { NextRequest } from "next/server";
import { addSpoken, dictCompleteCount, getProgress, getRoundPoints, listProgress, recordStudyEvents, resetProgress, saveProgress, type DictDraft, type DictResult } from "@/lib/db";
import { normalizeDictLevel } from "@/lib/dictation";
import { progressSentenceCount } from "@/lib/access";
import { apiUser, body, fail, str } from "@/lib/api";
import { percent } from "@/lib/progress";
import { allow } from "@/lib/rate-limit";

/** Luật "tối đa 3 bài Chính tả" đã bỏ — app bản cũ trên App Store vẫn đọc 2 trường này nên giữ, luôn rỗng */
const LEGACY_LOCK_FIELDS = { dictationBlockers: [], dictationBlocker: null };

/**
 * Tiến độ học của người đang đăng nhập — đồng bộ giữa web và app.
 * source: "/lesson/<id>" (giống link lưu kèm từ vựng).
 */
const SOURCE_RE = /^\/lesson\/[\w-]{1,64}$/;
/** Lưu dồn (đổi câu liên tục, app gửi bù nhiều bài sau khi mất mạng) vẫn dưới mức này; 429 thì app tự gửi lại sau */
const saveAllowed = (userId: number) => allow(`progress:u:${userId}`, 240, 60_000);
const TOO_FAST = "Lưu tiến độ quá nhanh, thử lại sau ít phút.";
/** Tổng số chữ gõ dở giữ cho một bài */
const DRAFT_CHARS = 200_000;
const int = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 ? v : null);

/** GET ?source=… → { progress } (null nếu chưa học), kèm điểm của lượt chính tả đang làm · không có source → { progress: [...] } mọi bài, mới nhất trước */
export async function GET(req: NextRequest) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const source = req.nextUrl.searchParams.get("source");
  if (source) {
    const p = SOURCE_RE.test(source) ? getProgress(user.id, source) : null;
    return Response.json({
      progress: p && { ...p, ...getRoundPoints(user.id, source, p) },
      ...LEGACY_LOCK_FIELDS,
    });
  }
  // Danh sách: bỏ chi tiết từng câu, chỉ trả số câu chính tả đã chép (dictCount = dictWrittenCount, app cũ đọc cả hai) / bản nháp / số câu đã nghe
  return Response.json({
    progress: listProgress(user.id).map(({ dictDone, dictDrafts, seen, ...p }) => ({
      ...p,
      dictDrafts: undefined,
      spoken: undefined,
      dictCount: dictCompleteCount({ dictDone }),
      dictWrittenCount: Object.keys(dictDone).length,
      dictDraftCount: Object.keys(dictDrafts).length,
      seenCount: seen.length,
    })),
    ...LEGACY_LOCK_FIELDS,
  });
}

/**
 * PUT { source, title, idx, total, mode, dictLevel, dictDone, seen?, spoken?, dictPick? } → lưu.
 * spoken (Chính tả: các câu đã luyện nói đạt ≥ SPEAK_PASS_SCORE) GỘP như seen — không ảnh hưởng % bài.
 * dictDone được GỘP với bản đã lưu (học trên 2 máy cùng lúc không mất câu nào); kết quả mới ghi đè câu trùng.
 * seen (các câu đã nghe) cũng GỘP, kèm câu đang học khi ở Shadowing — client cũ / web không gửi seen thì vẫn tăng dần.
 * heard (app: các câu vừa nghe từ lần lưu trước, kể cả nghe lại) chỉ để đếm "Hôm nay đã học", không đổi tiến độ.
 * dictPick (lượt chính tả đang làm) GHI ĐÈ — lượt mới thay lượt cũ; không gửi thì giữ lượt đã lưu. Đổi lượt → ghi lại lúc bắt đầu lượt.
 * dictDrafts ({ [câu]: { input, revealed } } — chữ đã gõ dở) GHI ĐÈ; không gửi (app) thì giữ bản đã lưu, đổi lượt thì bỏ.
 */
export async function PUT(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!saveAllowed(user.id)) return fail(TOO_FAST, 429);
  const b = await body<{ source: string; title: string; idx: number; total: number; mode: string; dictLevel: string; dictDone: unknown; seen: unknown; heard: unknown; spoken: unknown; dictPick: unknown; dictDrafts: unknown }>(req);
  const source = str(b.source);
  if (!SOURCE_RE.test(source)) return fail("source không hợp lệ");
  const sentences = progressSentenceCount(user, source);
  if (sentences === null) return fail("Không tìm thấy bài học", 404);
  const sentTotal = int(b.total);
  const idx = int(b.idx);
  if (sentTotal === null || sentTotal > 10000 || idx === null) return fail("Tiến độ không hợp lệ");
  // App có thể còn giữ cách ngắt câu cũ của bài (nhiều câu hơn) → chừa rộng, chỉ chặn con số bịa
  const total = Math.min(sentTotal, sentences * 2 + 50);

  const incoming: Record<string, DictResult> = {};
  if (b.dictDone && typeof b.dictDone === "object") {
    for (const [k, v] of Object.entries(b.dictDone as Record<string, DictResult>).slice(0, 10000)) {
      const i = Number(k);
      const correct = int(v?.correct);
      const all = int(v?.total);
      if (Number.isInteger(i) && i >= 0 && i < total && correct !== null && all !== null && correct <= all) incoming[i] = { correct, total: all };
    }
  }
  const at = Math.min(idx, Math.max(0, total - 1));
  const prev = getProgress(user.id, source);
  const mode = b.mode === "dictation" ? "dictation" : "shadow";
  const seen = new Set((prev?.seen ?? []).filter((i) => i < total));
  if (Array.isArray(b.seen)) for (const v of b.seen.slice(0, 10000)) if (int(v) !== null && v < total) seen.add(v);
  if (mode === "shadow") seen.add(at); // Chính tả tính riêng bằng dictDone
  const spoken = new Set((prev?.spoken ?? []).filter((i) => i < total));
  if (Array.isArray(b.spoken)) for (const v of b.spoken.slice(0, 10000)) if (int(v) !== null && v < total) spoken.add(v);
  const dictPick = Array.isArray(b.dictPick)
    ? [...new Set(b.dictPick.slice(0, 10000).filter((v) => int(v) !== null && v < total) as number[])].sort((x, y) => x - y)
    : (prev?.dictPick ?? []).filter((i) => i < total);
  const sameRound = !!prev && JSON.stringify(prev.dictPick) === JSON.stringify(dictPick);
  let dictDrafts: Record<string, DictDraft> = sameRound ? prev.dictDrafts : {};
  if (b.dictDrafts && typeof b.dictDrafts === "object") {
    dictDrafts = {};
    let chars = 0;
    for (const [k, v] of Object.entries(b.dictDrafts as Record<string, DictDraft>).slice(0, 2000)) {
      const i = Number(k);
      if (!Number.isInteger(i) || i < 0 || i >= total || typeof v?.input !== "string" || !Array.isArray(v.revealed)) continue;
      const revealed = [...new Set(v.revealed.slice(0, 500).filter((r) => int(r) !== null))];
      const input = v.input.slice(0, 2000);
      if ((chars += input.length) > DRAFT_CHARS) break;
      if (input.trim() || revealed.length) dictDrafts[i] = { input, revealed };
    }
  }
  // Web và app bản cũ không gửi `heard` → lấy các câu lần đầu nghe
  const before = new Set(prev?.seen);
  const heard = Array.isArray(b.heard) ? (b.heard.slice(0, 10000).filter((v) => int(v) !== null && v < total) as number[]) : [...seen].filter((i) => !before.has(i));
  recordStudyEvents(user.id, source, heard, incoming, prev?.dictDone);
  saveProgress(user.id, {
    source,
    title: str(b.title).slice(0, 200),
    idx: at,
    total,
    mode,
    dictLevel: b.dictLevel === "easy" ? "easy" : normalizeDictLevel(b.dictLevel), // "easy": app bản cũ — giữ nguyên để app đó không bị đổi mức
    dictDone: { ...prev?.dictDone, ...incoming },
    seen: [...seen].sort((x, y) => x - y),
    spoken: [...spoken].sort((x, y) => x - y),
    dictPick,
    dictRoundAt: sameRound ? prev.dictRoundAt : Date.now(),
    dictDrafts,
  });
  return Response.json({
    progress: getProgress(user.id, source),
    ...LEGACY_LOCK_FIELDS,
  });
}

/** PATCH { source, spoken: number[] } → ghi thêm câu nói đạt ở Shadowing; không đổi câu đang học / chế độ. saved = false: bài chưa có tiến độ */
export async function PATCH(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  if (!saveAllowed(user.id)) return fail(TOO_FAST, 429);
  const b = await body<{ source: string; spoken: unknown }>(req);
  const source = str(b.source);
  if (!SOURCE_RE.test(source) || !Array.isArray(b.spoken)) return fail("Tiến độ không hợp lệ");
  return Response.json({ saved: addSpoken(user.id, source, b.spoken.slice(0, 1000).filter((v): v is number => int(v) !== null)) });
}

/**
 * DELETE ?source=…[&done=1] → học lại từ đầu (xoá tiến độ lượt này) · at = thời điểm xoá (cùng đồng hồ với updatedAt, để app so bản nào mới hơn).
 * Đã học xong (đủ 100% hoặc client báo done=1 — vd. chép hết các câu chép được) → vẫn giữ là "đã hoàn thành" (completed + 1).
 */
export async function DELETE(req: NextRequest) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const source = req.nextUrl.searchParams.get("source") ?? "";
  if (!SOURCE_RE.test(source)) return fail("source không hợp lệ");
  const prev = getProgress(user.id, source);
  resetProgress(user.id, source, !!prev && (percent(prev) >= 100 || req.nextUrl.searchParams.get("done") === "1"));
  return Response.json({ ok: true, at: Date.now(), ...LEGACY_LOCK_FIELDS });
}
