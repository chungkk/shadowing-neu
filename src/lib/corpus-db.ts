import "server-only";
import { bumpCorpusRevision, dbConn, getChannel, type YtChannel } from "./db";

/**
 * Bảng corpus_items — kho câu cho trang /tra-cau (lib/corpus.ts gom, lib/lesson-search.ts tìm).
 * Mỗi video YouTube / tập podcast của kênh bật "Gom vào kho câu" có 1 dòng:
 * 'ok' = đã lưu câu · 'skip' = không dùng được (vd. chỉ có phụ đề tự động), không thử lại · 'failed' = lỗi, thử lại sau.
 */

const db = dbConn;

export type CorpusStatus = "ok" | "skip" | "failed";
/** [giây bắt đầu, giây kết thúc, câu] */
export type CorpusSentence = [start: number, end: number, text: string];

export type CorpusItem = {
  sourceId: string;
  channelId: number;
  title: string;
  audioUrl: string | null;
  status: CorpusStatus;
  reason: string;
  sentenceCount: number;
  attempts: number;
  updatedAt: number;
};
type Row = {
  source_id: string;
  channel_id: number;
  title: string;
  audio_url: string | null;
  status: CorpusStatus;
  reason: string;
  sentence_count: number;
  attempts: number;
  updated_at: number;
};
const toItem = (r: Row): CorpusItem => ({
  sourceId: r.source_id,
  channelId: r.channel_id,
  title: r.title,
  audioUrl: r.audio_url,
  status: r.status,
  reason: r.reason,
  sentenceCount: r.sentence_count,
  attempts: r.attempts,
  updatedAt: r.updated_at,
});

/** Trạng thái đã ghi của các video / tập (chưa có dòng = chưa xử lý) */
export function corpusKnown(sourceIds: string[]): Map<string, CorpusItem> {
  const out = new Map<string, CorpusItem>();
  for (let i = 0; i < sourceIds.length; i += 500) {
    const part = sourceIds.slice(i, i + 500);
    const rows = db()
      .prepare(`SELECT source_id, channel_id, title, audio_url, status, reason, sentence_count, attempts, updated_at FROM corpus_items WHERE source_id IN (${part.map(() => "?").join(",")})`)
      .all(...part) as Row[];
    for (const r of rows) out.set(r.source_id, toItem(r));
  }
  return out;
}

export function saveCorpusItem(v: {
  sourceId: string;
  channelId: number;
  title: string;
  audioUrl?: string | null;
  status: CorpusStatus;
  reason?: string;
  sentences?: CorpusSentence[];
  attempts: number;
}) {
  const sentences = v.status === "ok" && v.sentences?.length ? v.sentences : null;
  db()
    .prepare(
      `INSERT INTO corpus_items (source_id, channel_id, title, audio_url, status, reason, sentences, sentence_count, attempts, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(source_id) DO UPDATE SET channel_id = excluded.channel_id, title = excluded.title, audio_url = excluded.audio_url,
         status = excluded.status, reason = excluded.reason, sentences = excluded.sentences, sentence_count = excluded.sentence_count,
         attempts = excluded.attempts, updated_at = excluded.updated_at`,
    )
    .run(
      v.sourceId,
      v.channelId,
      v.title.slice(0, 300),
      v.audioUrl ?? null,
      v.status,
      (v.reason ?? "").slice(0, 500),
      sentences ? JSON.stringify(sentences) : null,
      sentences?.length ?? 0,
      v.attempts,
      Date.now(),
    );
  if (sentences) dirty.on = true;
}

/**
 * Báo kho câu đã đổi sau cả lượt gom. Không báo theo từng video: mỗi lần báo, lượt tìm kế tiếp phải dựng lại chỉ mục
 * hơn một triệu câu (đứng server vài giây).
 */
const dirty = { on: false };
export function flushCorpus() {
  if (!dirty.on) return;
  dirty.on = false;
  bumpCorpusRevision();
}

export type CorpusSource = {
  sourceId: string;
  kind: "youtube" | "podcast";
  title: string;
  channel: string;
  audioUrl: string | null;
  sentences: CorpusSentence[];
};

/** Mọi video / tập đã lưu câu, của các kênh còn bật kho câu. Bỏ video đã là bài học công khai (đã tìm được qua bài học) */
export function* corpusSources(): Generator<CorpusSource> {
  // Đọc từng video một (không giữ câu lệnh đang mở): nơi dùng có thể nghỉ giữa chừng cho server làm việc khác
  const ids = db()
    .prepare(
      `SELECT c.source_id AS id
       FROM corpus_items c JOIN yt_channels ch ON ch.id = c.channel_id
       WHERE c.status = 'ok' AND ch.corpus = 1
         AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.video_id = c.source_id AND l.owner_id IS NULL AND l.published = 1)
       ORDER BY c.updated_at DESC`,
    )
    .all() as { id: string }[];
  const one = db().prepare(
    `SELECT c.source_id, c.title, c.audio_url, c.sentences, ch.kind, ch.title AS channel
     FROM corpus_items c JOIN yt_channels ch ON ch.id = c.channel_id WHERE c.source_id = ? AND c.status = 'ok' AND ch.corpus = 1`,
  );
  for (const { id } of ids) {
    const r = one.get(id) as { source_id: string; title: string; audio_url: string | null; sentences: string; kind: string; channel: string } | undefined;
    if (!r) continue; // vừa bị xoá / tắt kênh trong lúc dựng
    yield {
      sourceId: r.source_id,
      kind: r.kind === "podcast" ? "podcast" : "youtube",
      title: r.title,
      channel: r.channel,
      audioUrl: r.audio_url,
      sentences: JSON.parse(r.sentences) as CorpusSentence[],
    };
  }
}

export type CorpusChannelStats = { ok: number; skip: number; failed: number; sentences: number };

export function corpusChannelStats(channelId: number): CorpusChannelStats {
  const rows = db()
    .prepare("SELECT status, COUNT(*) AS n, SUM(sentence_count) AS s FROM corpus_items WHERE channel_id = ? GROUP BY status")
    .all(channelId) as { status: CorpusStatus; n: number; s: number | null }[];
  const out: CorpusChannelStats = { ok: 0, skip: 0, failed: 0, sentences: 0 };
  for (const r of rows) {
    out[r.status] = r.n;
    out.sentences += r.s ?? 0;
  }
  return out;
}

/** Tổng kho: số video / tập và số câu (đầu trang /tra-cau) */
export function corpusTotals(): { sources: number; sentences: number } {
  const r = db()
    .prepare("SELECT COUNT(*) AS n, SUM(c.sentence_count) AS s FROM corpus_items c JOIN yt_channels ch ON ch.id = c.channel_id WHERE c.status = 'ok' AND ch.corpus = 1")
    .get() as { n: number; s: number | null };
  return { sources: r.n, sentences: r.s ?? 0 };
}

export function recentCorpusItems(channelId: number, limit = 12): CorpusItem[] {
  return (
    db()
      .prepare(
        "SELECT source_id, channel_id, title, audio_url, status, reason, sentence_count, attempts, updated_at FROM corpus_items WHERE channel_id = ? ORDER BY updated_at DESC LIMIT ?",
      )
      .all(channelId, limit) as Row[]
  ).map(toItem);
}

/** Kênh YouTube (link kênh) / podcast (RSS) của các bài công khai — để tự lưu kênh chưa có vào danh sách kênh */
export function lessonChannelSources(): { channelUrl: string | null; feedUrl: string | null }[] {
  return db()
    .prepare("SELECT DISTINCT channel_url AS channelUrl, feed_url AS feedUrl FROM lessons WHERE owner_id IS NULL AND published = 1 AND (channel_url IS NOT NULL OR feed_url IS NOT NULL)")
    .all() as { channelUrl: string | null; feedUrl: string | null }[];
}

/** Kênh bật kho câu, kênh lâu chưa kiểm tra nhất trước (mỗi lượt chạy có hạn mức → các kênh được lần lượt) */
export function listCorpusChannels(): YtChannel[] {
  const ids = db().prepare("SELECT id FROM yt_channels WHERE corpus = 1 ORDER BY corpus_checked_at IS NOT NULL, corpus_checked_at, id").all() as { id: number }[];
  return ids.flatMap(({ id }) => getChannel(id) ?? []);
}

/** Bật / tắt gom kho câu. Tắt thì câu đã gom ẩn khỏi tìm kiếm (giữ lại để bật lại không phải tải lại) */
export function setChannelCorpus(id: number, on: boolean) {
  db().prepare("UPDATE yt_channels SET corpus = ?, corpus_error = CASE WHEN ? = 1 THEN corpus_error ELSE '' END WHERE id = ?").run(on ? 1 : 0, on ? 1 : 0, id);
  bumpCorpusRevision();
}

/** "Nhận cả phụ đề tự động". Bật → video trước đó bị bỏ qua vì chỉ có phụ đề tự động được thử lại ở lượt sau */
export function setChannelCorpusAuto(id: number, on: boolean, retryReason: string) {
  db().prepare("UPDATE yt_channels SET corpus_auto = ? WHERE id = ?").run(on ? 1 : 0, id);
  if (on) db().prepare("DELETE FROM corpus_items WHERE channel_id = ? AND status = 'skip' AND reason = ?").run(id, retryReason);
}

export function setChannelCorpusState(id: number, s: { checkedAt: number; error: string }) {
  db().prepare("UPDATE yt_channels SET corpus_checked_at = ?, corpus_error = ? WHERE id = ?").run(s.checkedAt, s.error.slice(0, 500), id);
}
