import type { NextRequest } from "next/server";
import { dictCompleteCount, getProgress, getRoundPoints, listProgress, resetProgress, saveProgress, type DictDraft, type DictResult } from "@/lib/db";
import { normalizeDictLevel } from "@/lib/dictation";
import { apiUser, body, fail, str } from "@/lib/api";
import { isDictationPoolFull, pickClosestBlocker } from "@/lib/lesson-lock";
import { getDictationBlockers, isDictationLockedFor, percent } from "@/lib/progress";

const dictationLockFields = (userId: number) => {
  const dictationBlockers = getDictationBlockers(userId);
  return {
    dictationBlockers,
    dictationBlocker: isDictationPoolFull(dictationBlockers) ? pickClosestBlocker(dictationBlockers) : null,
  };
};

/**
 * Tiến độ học của người đang đăng nhập — đồng bộ giữa web và app.
 * source: "/lesson/<id>" (giống link lưu kèm từ vựng).
 */
const SOURCE_RE = /^\/lesson\/[\w-]{1,64}$/;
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
      ...dictationLockFields(user.id),
    });
  }
  // Danh sách: bỏ chi tiết từng câu, chỉ trả số câu chính tả đã xong (chép + nói đạt) / đã chép / bản nháp / số câu đã nghe
  return Response.json({
    progress: listProgress(user.id).map(({ dictDone, dictDrafts, seen, spoken, ...p }) => ({
      ...p,
      dictDrafts: undefined,
      dictCount: dictCompleteCount({ dictDone, spoken }),
      dictWrittenCount: Object.keys(dictDone).length,
      dictDraftCount: Object.keys(dictDrafts).length,
      seenCount: seen.length,
    })),
    ...dictationLockFields(user.id),
  });
}

/**
 * PUT { source, title, idx, total, mode, dictLevel, dictDone, seen?, spoken?, dictPick? } → lưu.
 * spoken (Chính tả: các câu đã luyện nói đạt ≥ SPEAK_PASS_SCORE) GỘP như seen — câu xong = đã chép + đã nói.
 * dictDone được GỘP với bản đã lưu (học trên 2 máy cùng lúc không mất câu nào); kết quả mới ghi đè câu trùng.
 * seen (các câu đã nghe) cũng GỘP, kèm câu đang học khi ở Shadowing — client cũ / web không gửi seen thì vẫn tăng dần.
 * dictPick (lượt chính tả đang làm) GHI ĐÈ — lượt mới thay lượt cũ; không gửi thì giữ lượt đã lưu. Đổi lượt → ghi lại lúc bắt đầu lượt.
 * dictDrafts ({ [câu]: { input, revealed } } — chữ đã gõ dở) GHI ĐÈ; không gửi (app) thì giữ bản đã lưu, đổi lượt thì bỏ.
 */
export async function PUT(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const b = await body<{ source: string; title: string; idx: number; total: number; mode: string; dictLevel: string; dictDone: unknown; seen: unknown; spoken: unknown; dictPick: unknown; dictDrafts: unknown }>(req);
  const source = str(b.source);
  if (!SOURCE_RE.test(source)) return fail("source không hợp lệ");
  const total = int(b.total);
  const idx = int(b.idx);
  if (total === null || total > 10000 || idx === null) return fail("Tiến độ không hợp lệ");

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
  // Đủ 3 bài Chính tả đang dở < 90% mà bài này chưa bắt đầu → bỏ phần Chính tả, chỉ lưu tiến độ Shadowing
  const dictLocked = isDictationLockedFor(user.id, source, prev);
  if (dictLocked) for (const k of Object.keys(incoming)) delete incoming[k];
  const mode = b.mode === "dictation" && !dictLocked ? "dictation" : "shadow";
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
  if (b.dictDrafts && typeof b.dictDrafts === "object" && !dictLocked) {
    dictDrafts = {};
    for (const [k, v] of Object.entries(b.dictDrafts as Record<string, DictDraft>).slice(0, 2000)) {
      const i = Number(k);
      if (!Number.isInteger(i) || i < 0 || i >= total || typeof v?.input !== "string" || !Array.isArray(v.revealed)) continue;
      const revealed = [...new Set(v.revealed.slice(0, 500).filter((r) => int(r) !== null))];
      if (v.input.trim() || revealed.length) dictDrafts[i] = { input: v.input.slice(0, 2000), revealed };
    }
  }
  saveProgress(user.id, {
    source,
    title: str(b.title).slice(0, 200),
    idx: at,
    total,
    mode,
    dictLevel: normalizeDictLevel(b.dictLevel),
    dictDone: { ...prev?.dictDone, ...incoming },
    seen: [...seen].sort((x, y) => x - y),
    spoken: [...spoken].sort((x, y) => x - y),
    dictPick,
    dictRoundAt: sameRound ? prev.dictRoundAt : Date.now(),
    dictDrafts,
  });
  return Response.json({
    progress: getProgress(user.id, source),
    ...(dictLocked && { dictationLocked: true }),
    ...dictationLockFields(user.id),
  });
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
  return Response.json({ ok: true, at: Date.now(), ...dictationLockFields(user.id) });
}
