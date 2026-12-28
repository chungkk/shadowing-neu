import "server-only";
import { dbConn, type QuizModule } from "./db";

// Số liệu "ai đang học gì" cho trang quản trị: 3 mảng Tiếng Đức, Lái xe, Leben in Deutschland.
// Chỉ đọc. quiz_answers giữ 1 dòng / câu (lần trả lời gần nhất), nên "số câu" = số câu khác nhau, làm lại không cộng thêm.

export type Pillar = "deutsch" | "laixe" | "lid";
export const PILLARS: readonly Pillar[] = ["deutsch", "laixe", "lid"];
export const PILLAR_LABEL: Record<Pillar, string> = { deutsch: "Tiếng Đức", laixe: "Lái xe", lid: "Leben in Deutschland" };

/** Ngày theo giờ Đức của mốc `at` — độ lệch tính theo hiện tại, đủ chính xác để gom lượt học theo ngày */
function berlinOffsetSec(now: number): number {
  const wall = new Date(now).toLocaleString("sv-SE", { timeZone: "Europe/Berlin" });
  return Math.round((Date.parse(`${wall.replace(" ", "T")}Z`) - now) / 1000);
}

export type QuizActivity = {
  answered: number; // số câu khác nhau đã trả lời trong kỳ
  ok: number; // trong đó lần gần nhất đúng
  exams: number;
  passed: number;
  lastQid: string | null; // câu trả lời gần nhất → đang ở chương / chủ đề nào
  pref: string | null; // hạng bằng (Lái xe) / mã bang (LiD) đã chọn
  lastAt: number;
};
export type GermanActivity = {
  lessons: number; // bài / video đã mở trong kỳ
  words: number; // từ đã ôn + từ học trong bộ từ
  grammar: number; // bài ngữ pháp đã làm
  lastTitle: string | null; // bài / video gần nhất
  lastSource: string | null;
  lastAt: number;
};
export type LearnerRow = {
  id: number;
  name: string;
  email: string;
  avatarAt: number | null;
  deutsch: GermanActivity | null; // null = không học mảng này trong kỳ
  laixe: QuizActivity | null;
  lid: QuizActivity | null;
  lastAt: number;
};

/** Mọi người có học từ mốc `since` (ms, 0 = từ trước tới nay), người vừa học trước */
export function learnerRows(since = 0): LearnerRow[] {
  const db = dbConn();
  const users = db.prepare("SELECT id, name, email, avatar_at FROM users").all() as { id: number; name: string; email: string; avatar_at: number | null }[];
  const rows = new Map<number, LearnerRow>(
    users.map((u) => [u.id, { id: u.id, name: u.name, email: u.email, avatarAt: u.avatar_at, deutsch: null, laixe: null, lid: null, lastAt: 0 }]),
  );

  const german = db
    .prepare(
      `SELECT user_id, SUM(lesson) AS lessons, SUM(word) AS words, SUM(gram) AS grammar, MAX(at) AS last FROM (
         SELECT user_id, updated_at AS at, 1 AS lesson, 0 AS word, 0 AS gram FROM progress WHERE updated_at >= ?
         UNION ALL SELECT user_id, at, 0, 1, 0 FROM (SELECT user_id, vocab_id, MAX(at) AS at FROM review_events WHERE at >= ? GROUP BY user_id, vocab_id)
         UNION ALL SELECT user_id, at, 0, 1, 0 FROM deck_learned WHERE at >= ?
         UNION ALL SELECT user_id, at, 0, 0, 1 FROM grammar_progress WHERE at >= ?
         UNION ALL SELECT user_id, MAX(at), 0, 0, 0 FROM dict_points WHERE at >= ? GROUP BY user_id
         UNION ALL SELECT user_id, MAX(at), 0, 0, 0 FROM shadow_events WHERE at >= ? GROUP BY user_id
         UNION ALL SELECT user_id, MAX(updated_at), 0, 0, 0 FROM crazy_reps WHERE updated_at >= ? GROUP BY user_id
       ) GROUP BY user_id`,
    )
    .all(since, since, since, since, since, since, since) as { user_id: number; lessons: number; words: number; grammar: number; last: number }[];
  // SQLite: cột thường đi kèm MAX() lấy từ đúng dòng có giá trị lớn nhất
  const lastLesson = new Map(
    (
      db.prepare("SELECT user_id, source, title, MAX(updated_at) AS at FROM progress WHERE updated_at >= ? GROUP BY user_id").all(since) as {
        user_id: number;
        source: string;
        title: string;
      }[]
    ).map((r) => [r.user_id, r]),
  );
  for (const g of german) {
    const u = rows.get(g.user_id);
    if (!u) continue;
    const l = lastLesson.get(g.user_id);
    u.deutsch = { lessons: g.lessons, words: g.words, grammar: g.grammar, lastTitle: l ? l.title || l.source : null, lastSource: l?.source ?? null, lastAt: g.last };
  }

  const prefs = new Map(
    (
      db.prepare("SELECT user_id, module, value FROM quiz_prefs WHERE (module = 'fuehrerschein' AND key = 'class') OR (module = 'lid' AND key = 'state')").all() as {
        user_id: number;
        module: QuizModule;
        value: string;
      }[]
    ).map((r) => [`${r.user_id}:${r.module}`, r.value]),
  );
  const quizOf = (userId: number, module: QuizModule): QuizActivity | null => {
    const u = rows.get(userId);
    if (!u) return null;
    const key = module === "lid" ? "lid" : "laixe";
    return (u[key] ??= { answered: 0, ok: 0, exams: 0, passed: 0, lastQid: null, pref: prefs.get(`${userId}:${module}`) ?? null, lastAt: 0 });
  };
  for (const r of db
    .prepare("SELECT user_id, module, qid, COUNT(*) AS n, SUM(last_ok) AS ok, MAX(at) AS last FROM quiz_answers WHERE at >= ? GROUP BY user_id, module")
    .all(since) as { user_id: number; module: QuizModule; qid: string; n: number; ok: number; last: number }[]) {
    const q = quizOf(r.user_id, r.module);
    if (q) Object.assign(q, { answered: r.n, ok: r.ok, lastQid: r.qid, lastAt: r.last });
  }
  for (const r of db
    .prepare("SELECT user_id, module, COUNT(*) AS n, SUM(passed) AS passed, MAX(at) AS last FROM quiz_exams WHERE at >= ? GROUP BY user_id, module")
    .all(since) as { user_id: number; module: QuizModule; n: number; passed: number; last: number }[]) {
    const q = quizOf(r.user_id, r.module);
    if (q) Object.assign(q, { exams: r.n, passed: r.passed, lastAt: Math.max(q.lastAt, r.last) });
  }

  const out: LearnerRow[] = [];
  for (const u of rows.values()) {
    u.lastAt = Math.max(u.deutsch?.lastAt ?? 0, u.laixe?.lastAt ?? 0, u.lid?.lastAt ?? 0);
    if (u.lastAt) out.push(u);
  }
  return out.sort((a, b) => b.lastAt - a.lastAt);
}

export type FeedItem = { userId: number; userName: string; at: number; pillar: Pillar } & (
  | { kind: "lesson"; source: string; title: string; heard: number; dict: number }
  | { kind: "review"; n: number }
  | { kind: "deck"; deck: string; n: number }
  | { kind: "grammar"; slug: string; best: number; total: number; done: boolean }
  | { kind: "quiz"; module: QuizModule; n: number; ok: number; lastQid: string }
  | { kind: "exam"; module: QuizModule; exam: "random" | "bogen"; ref: string; cls: string; correct: number; total: number; passed: boolean }
);

/** Nhật ký học mới nhất trước, gom theo ngày (mỗi bài / mỗi loại 1 dòng một ngày; bài thi thử mỗi bài 1 dòng) */
export function learningFeed({ userId, pillar, since = 0, limit = 30, now = Date.now() }: { userId?: number; pillar?: Pillar; since?: number; limit?: number; now?: number } = {}): FeedItem[] {
  const db = dbConn();
  const off = berlinOffsetSec(now);
  const day = (col: string) => `date(${col} / 1000 + ${off}, 'unixepoch')`;
  const who = userId === undefined ? "" : " AND x.user_id = ?";
  const args = userId === undefined ? [since] : [since, userId];
  // Mỗi nguồn lấy tối đa `limit` dòng mới nhất rồi trộn lại
  const all = <T,>(sql: string, params: number[] = args) => db.prepare(`${sql} ORDER BY at DESC LIMIT ${Math.trunc(limit)}`).all(...params) as (T & { user_id: number; name: string; at: number })[];
  const base = (r: { user_id: number; name: string; at: number }) => ({ userId: r.user_id, userName: r.name, at: r.at });
  const items: FeedItem[] = [];

  if (!pillar || pillar === "deutsch") {
    for (const r of all<{ source: string; title: string; heard: number; dict: number }>(
      `SELECT x.user_id, u.name, x.source, COALESCE(NULLIF(p.title, ''), l.title, x.source) AS title, MAX(x.at) AS at,
         COUNT(DISTINCT CASE WHEN x.kind = 'heard' THEN x.idx END) AS heard, COUNT(DISTINCT CASE WHEN x.kind = 'dict' THEN x.idx END) AS dict
       FROM (
         SELECT user_id, source, idx, kind, at FROM study_events
         UNION ALL SELECT user_id, source, idx, 'heard', at FROM shadow_events
         -- lần lưu tiến độ gần nhất: bài học trước khi có study_events, hoặc mới mở mà chưa nghe hết câu nào
         UNION ALL SELECT user_id, source, NULL, 'open', updated_at FROM progress
       ) x JOIN users u ON u.id = x.user_id
         LEFT JOIN progress p ON p.user_id = x.user_id AND p.source = x.source
         LEFT JOIN lessons l ON x.source LIKE '/lesson/%' AND l.id = CAST(substr(x.source, 9) AS INTEGER)
       WHERE x.at >= ?${who} GROUP BY x.user_id, x.source, ${day("x.at")}`,
    ))
      items.push({ ...base(r), pillar: "deutsch", kind: "lesson", source: r.source, title: r.title, heard: r.heard, dict: r.dict });
    for (const r of all<{ n: number }>(
      `SELECT x.user_id, u.name, MAX(x.at) AS at, COUNT(*) AS n FROM review_events x JOIN users u ON u.id = x.user_id
       WHERE x.at >= ?${who} GROUP BY x.user_id, ${day("x.at")}`,
    ))
      items.push({ ...base(r), pillar: "deutsch", kind: "review", n: r.n });
    for (const r of all<{ deck: string; n: number }>(
      `SELECT x.user_id, u.name, x.deck, MAX(x.at) AS at, COUNT(*) AS n FROM deck_learned x JOIN users u ON u.id = x.user_id
       WHERE x.at >= ?${who} GROUP BY x.user_id, x.deck, ${day("x.at")}`,
    ))
      items.push({ ...base(r), pillar: "deutsch", kind: "deck", deck: r.deck, n: r.n });
    for (const r of all<{ slug: string; best: number; total: number; done: number }>(
      `SELECT x.user_id, u.name, x.slug, x.best, x.total, x.done, x.at AS at FROM grammar_progress x JOIN users u ON u.id = x.user_id WHERE x.at >= ?${who}`,
    ))
      items.push({ ...base(r), pillar: "deutsch", kind: "grammar", slug: r.slug, best: r.best, total: r.total, done: !!r.done });
  }

  if (pillar !== "deutsch") {
    const mod = pillar ? ` AND x.module = '${pillar === "lid" ? "lid" : "fuehrerschein"}'` : "";
    const pillarOf = (m: QuizModule): Pillar => (m === "lid" ? "lid" : "laixe");
    for (const r of all<{ module: QuizModule; qid: string; n: number; ok: number }>(
      `SELECT x.user_id, u.name, x.module, x.qid, MAX(x.at) AS at, COUNT(*) AS n, SUM(x.last_ok) AS ok FROM quiz_answers x JOIN users u ON u.id = x.user_id
       WHERE x.at >= ?${who}${mod} GROUP BY x.user_id, x.module, ${day("x.at")}`,
    ))
      items.push({ ...base(r), pillar: pillarOf(r.module), kind: "quiz", module: r.module, n: r.n, ok: r.ok, lastQid: r.qid });
    for (const r of all<{ module: QuizModule; kind: "random" | "bogen"; ref: string; license_class: string; correct: number; total: number; passed: number }>(
      `SELECT x.user_id, u.name, x.module, x.kind, x.ref, x.license_class, x.correct, x.total, x.passed, x.at AS at FROM quiz_exams x JOIN users u ON u.id = x.user_id
       WHERE x.at >= ?${who}${mod}`,
    ))
      items.push({ ...base(r), pillar: pillarOf(r.module), kind: "exam", module: r.module, exam: r.kind, ref: r.ref, cls: r.license_class, correct: r.correct, total: r.total, passed: !!r.passed });
  }
  return items.sort((a, b) => b.at - a.at).slice(0, limit);
}

/** Bài / video có nhiều người học nhất trong kỳ */
export function topLessons(since = 0, limit = 8): { source: string; title: string; learners: number }[] {
  return dbConn()
    .prepare(
      `SELECT p.source, COALESCE(l.title, MAX(p.title)) AS title, COUNT(*) AS learners
       FROM progress p JOIN users u ON u.id = p.user_id LEFT JOIN lessons l ON p.source LIKE '/lesson/%' AND l.id = CAST(substr(p.source, 9) AS INTEGER)
       WHERE p.updated_at >= ? GROUP BY p.source ORDER BY learners DESC, MAX(p.updated_at) DESC LIMIT ?`,
    )
    .all(since, limit) as { source: string; title: string; learners: number }[];
}

/** Giây học đã cộng dồn theo từng bài của 1 người */
export function studySeconds(userId: number): Map<string, number> {
  const rows = dbConn().prepare("SELECT source, seconds FROM study_time WHERE user_id = ?").all(userId) as { source: string; seconds: number }[];
  return new Map(rows.map((r) => [r.source, r.seconds]));
}

export type GrammarRow = { slug: string; done: boolean; best: number; total: number; at: number };
/** Bài ngữ pháp 1 người đã làm, mới nhất trước */
export function grammarRows(userId: number): GrammarRow[] {
  const rows = dbConn().prepare("SELECT slug, done, best, total, at FROM grammar_progress WHERE user_id = ? ORDER BY at DESC").all(userId) as (Omit<GrammarRow, "done"> & { done: number })[];
  return rows.map((r) => ({ ...r, done: !!r.done }));
}
