import "server-only";
import { listenAgain, transcribeLongAudio, withAudioFile } from "./audio-prep";
import { dbConn, getCached, savedTranscriptKeys, setCached } from "./db";
import type { Ear } from "./ear-vote";
import { geminiListen, judgeSpots } from "./gemini-ear";
import { polishText } from "./polish-core";
import { repunctuate } from "./punct-ai";
import { votePunctuation } from "./punct-vote";
import type { SubCheck } from "./sub-check";
import { norm, wordsOf } from "./sub-compare";
import type { Segment, Word } from "./subtitles";
import { whisperEnabled } from "./whisper";
import { getCorpusSubtitles, isWhisper, type Transcript } from "./youtube";

/**
 * Hoàn thiện phụ đề của bài MỚI, chạy ngầm ngay trước khi canh giờ (lib/lesson-align.ts):
 *   1. Nhiều "tai" độc lập nghe cả bài: Whisper (Groq), Nano (máy của mình), Gemini, cộng phụ đề YouTube.
 *   2. Bỏ phiếu: ≥ 2 tai nghe giống nhau và đông hơn phe giữ chữ cũ mới được sửa (lib/ear-vote.ts).
 *   3. Trọng tài (Gemini nghe lại đúng đoạn đó; hết lượt thì Groq xét nghĩa) phải đồng ý (lib/polish-core.ts).
 *   4. Dấu câu: các tai bỏ phiếu, chỗ câu còn gãy thì AI đọc lại; không đổi từ nào (lib/punct-vote.ts).
 *   5. Còn lại ghi "chưa chắc" để admin nghe lại ở trang Sửa bài.
 * Không tự đổi: phụ đề do người làm, dòng admin đã sửa tay, câu đã cố định giờ. Mỗi bài chỉ chạy 1 lần (chạy lại: nút ở trang Sửa bài).
 * Đo trên bài soát tay: #469 không có chỗ nào sửa hỏng so với phụ đề người làm của NDR.
 */
const EARS_TTL = 3 * 24 * 3600_000; // lượt canh giờ lỗi giữa chừng → lần sau không phải nghe lại từ đầu
const TRIES = 3;

export type PolishReport = { match: Record<string, number>; check: SubCheck; marks?: number; note?: string };
type Status = "old" | "done" | "error";

const g = globalThis as unknown as { __polishReady?: boolean };
function db() {
  const d = dbConn();
  if (!g.__polishReady) {
    const had = d.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'lesson_polish'").get();
    d.exec("BEGIN IMMEDIATE");
    try {
      d.exec(`
        CREATE TABLE IF NOT EXISTS lesson_polish (
          lesson_id INTEGER PRIMARY KEY,
          status TEXT NOT NULL, -- 'old' (có trước tính năng này) | 'done' | 'error' (hết lượt thử, bài vẫn được canh giờ)
          attempts INTEGER NOT NULL DEFAULT 0,
          report TEXT NOT NULL DEFAULT '',
          updated_at INTEGER NOT NULL -- ms
        );
        CREATE TRIGGER IF NOT EXISTS lesson_polish_gone AFTER DELETE ON lessons
          BEGIN DELETE FROM lesson_polish WHERE lesson_id = old.id; END;
      `);
      // Bài có sẵn (nhiều bài đã soát tay) → không đụng tới
      if (!had) d.prepare("INSERT OR IGNORE INTO lesson_polish (lesson_id, status, updated_at) SELECT id, 'old', ? FROM lessons").run(Date.now());
      d.exec("COMMIT");
    } catch (e) {
      d.exec("ROLLBACK");
      throw e;
    }
    g.__polishReady = true;
  }
  return d;
}

const save = (id: number, status: Status, attempts: number, report: PolishReport | null) =>
  db()
    .prepare("INSERT OR REPLACE INTO lesson_polish (lesson_id, status, attempts, report, updated_at) VALUES (?, ?, ?, ?, ?)")
    .run(id, status, attempts, report ? JSON.stringify(report) : "", Date.now());

/** Tạo bảng ngay khi server chạy → bài có trước đó được đánh dấu "old" trước khi có bài mới */
export const preparePolish = () => void db();

export function polishReport(id: number): (PolishReport & { at: number }) | null {
  const r = db().prepare("SELECT report, updated_at FROM lesson_polish WHERE lesson_id = ? AND status = 'done'").get(id) as { report: string; updated_at: number } | undefined;
  return r?.report ? { ...(JSON.parse(r.report) as PolishReport), at: r.updated_at } : null;
}

export const polishWaiting = (id: number) => {
  const r = db().prepare("SELECT status, attempts FROM lesson_polish WHERE lesson_id = ?").get(id) as { status: Status; attempts: number } | undefined;
  return !r || (r.status === "error" && r.attempts < TRIES);
};

/** Admin bấm "Nghe lại bằng nhiều máy": bài vào hàng chờ, hoàn thiện rồi canh giờ lại */
export function requestPolish(id: number) {
  db().prepare("DELETE FROM lesson_polish WHERE lesson_id = ?").run(id);
  db().prepare("DELETE FROM lesson_align WHERE lesson_id = ?").run(id);
}

export type PolishLesson = { id: number; title: string; videoId: string; audioUrl: string | null };

/** Bài lấy từ bản phụ đề nào, và dòng nào admin đã sửa so với bản đó */
function originOf(videoId: string, segs: Segment[]): { kind: "whisper" | "auto" | "human"; edited: boolean[] } {
  const lines = segs.map((s) => ` ${s.text.split(/\s+/).map(norm).filter(Boolean).join(" ")} `);
  let best: { t: Transcript; edited: boolean[]; hits: number } | null = null;
  for (const key of savedTranscriptKeys(videoId)) {
    const t = getCached<Transcript>(key);
    if (!t?.segments?.length) continue;
    const all = ` ${t.segments.flatMap((s) => wordsOf(s).map((w) => norm(w[1]))).filter(Boolean).join(" ")} `;
    const edited = lines.map((l) => l.trim() !== "" && !all.includes(l));
    const hits = edited.filter((e) => !e).length;
    if (!best || hits > best.hits) best = { t, edited, hits };
  }
  // Không giống bản máy nào (file .srt tải lên, phụ đề dán vào) → coi như người làm
  if (!best || best.hits < segs.length * 0.5) return { kind: "human", edited: segs.map(() => true) };
  return { kind: isWhisper(best.t.track.languageCode) ? "whisper" : best.t.track.auto ? "auto" : "human", edited: best.edited };
}

type Heard = Partial<Record<"whisper" | "nano" | "gemini" | "youtube", Segment[]>>;

/** Danh sách từ của Nano → từng dòng ngắn (chỉ để căn, không hiện ra) */
const wordLines = (words: Word[]): Segment[] =>
  Array.from({ length: Math.ceil(words.length / 12) }, (_, i) => words.slice(i * 12, i * 12 + 12)).map((ws) => ({
    start: ws[0][0],
    end: ws[ws.length - 1][2] ?? ws[ws.length - 1][0] + 0.3,
    text: ws.map((w) => w[1]).join(" "),
    words: ws,
  }));

/**
 * Hoàn thiện chữ của 1 bài. `nano`: nhờ dịch vụ canh chữ chép lời (ném lỗi khi dịch vụ tắt → người gọi thử lại sau).
 * Trả về phụ đề mới (hoặc y như cũ) và hàm ghi kết quả, gọi SAU khi bài đã lưu được.
 */
export async function polishLesson(
  l: PolishLesson,
  segs: Segment[],
  audio: { blob: Blob; filename: string },
  nano: (audio: Blob) => Promise<Word[]>,
  onHeard?: () => void, // Nano nghe xong (phần lâu nhất)
): Promise<{ segments: Segment[]; commit: () => void }> {
  const { kind, edited } = originOf(l.videoId, segs);
  const about = `${l.title} ${(dbConn().prepare("SELECT description FROM lessons WHERE id = ?").get(l.id) as { description: string } | undefined)?.description ?? ""}`;
  const key = `ears:${l.videoId}`;
  const heard: Heard = getCached<Heard>(key) ?? {};
  const keep = (name: keyof Heard, s: Segment[] | null | undefined) => {
    if (!s?.length) return;
    heard[name] = s;
    setCached(key, heard, EARS_TTL);
  };
  const optional = async (name: string, work: () => Promise<void>) => {
    try {
      await work();
    } catch (e) {
      console.error(`[polish] bài ${l.id}: thiếu tai ${name}:`, (e as Error).message.slice(0, 200));
    }
  };

  return withAudioFile(audio.blob, async ({ dir, duration, silences, cut }) => {
    if (!heard.nano) keep("nano", wordLines(await nano(audio.blob)));
    onHeard?.();
    await Promise.all([
      optional("whisper", async () => {
        if (heard.whisper || !whisperEnabled()) return;
        // Bài đã là chữ của Whisper → nhờ model Whisper còn lại (cùng họ nên chỉ tính nửa phiếu)
        keep("whisper", kind === "whisper" ? await listenAgain(audio.blob, audio.filename, "whisper-large-v3") : (await transcribeLongAudio(audio.blob, audio.filename)).segments);
      }),
      optional("gemini", async () => {
        if (!heard.gemini) keep("gemini", await geminiListen(cut, dir, duration, silences, l.title));
      }),
      optional("youtube", async () => {
        if (kind !== "auto" && !heard.youtube && !l.audioUrl) keep("youtube", (await getCorpusSubtitles(l.videoId, { auto: true }))?.segments);
      }),
    ]);
    const ears: Ear[] = [];
    if (heard.whisper) ears.push({ name: "whisper", segs: heard.whisper, band: 10, weight: kind === "whisper" ? 0.5 : 1 });
    if (heard.nano) ears.push({ name: "nano", segs: heard.nano });
    if (heard.gemini) ears.push({ name: "gemini", segs: heard.gemini, band: 25 });
    if (heard.youtube && kind !== "auto") ears.push({ name: "youtube", segs: heard.youtube });

    let at = 0;
    const touched = segs.map((s, i) => ({ from: at, to: (at += wordsOf(s).length), edited: edited[i] })).filter((x) => x.edited);
    const r = await polishText(segs, ears, {
      judge: (items) => judgeSpots(cut, dir, items, l.title),
      about,
      readOnly: kind === "human",
      locked: (from, to) => touched.some((x) => x.from < Math.max(to, from + 1) && x.to > from),
    });
    // Phụ đề YouTube tự động: dấu câu do AI thêm chứ không nghe được → không cho bỏ phiếu
    const p = kind === "human" ? { segments: r.segments, changed: 0 } : await votePunctuation(r.segments, ears.filter((e) => e.name !== "youtube"), { ask: repunctuate(l.title), lockedLines: edited });
    console.log(`[polish] bài ${l.id} (${kind}): ${ears.map((e) => `${e.name} ${Math.round((r.match[e.name] ?? 0) * 100)}%`).join(", ")} → sửa ${r.fixes.length}, chưa chắc ${r.doubts.length}, dấu câu ${p.changed}`);
    const report: PolishReport = { match: r.match, check: { ref: "ears", fixes: r.fixes, doubts: r.doubts }, marks: p.changed, ...(kind === "human" ? { note: "human" } : {}) };
    return { segments: p.segments, commit: () => save(l.id, "done", 0, report) };
  });
}

/** Lỗi khi hoàn thiện (không phải do dịch vụ tắt): đếm lượt; bài vẫn được canh giờ với chữ cũ. Trả true nếu còn thử lại */
export function polishFailed(id: number): boolean {
  const r = db().prepare("SELECT attempts FROM lesson_polish WHERE lesson_id = ?").get(id) as { attempts: number } | undefined;
  const attempts = (r?.attempts ?? 0) + 1;
  save(id, "error", attempts, null);
  return attempts < TRIES;
}
