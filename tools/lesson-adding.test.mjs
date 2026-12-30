// Bài mới ẩn cho tới khi hoàn thiện xong (lib/lesson-adding.ts). Chạy: node --test --conditions=react-server tools/lesson-adding.test.mjs
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("./") && !/\.[mc]?[tj]s$/.test(spec)) {
      const u = new URL(`${spec}.ts`, ctx.parentURL);
      if (existsSync(fileURLToPath(u))) return next(u.href, ctx);
    }
    return next(spec, ctx);
  },
});
const dir = mkdtempSync(path.join(tmpdir(), "adding-"));
process.env.DATABASE_PATH = path.join(dir, "t.db");
process.env.ALIGN_URL = "http://127.0.0.1:1";
after(() => rmSync(dir, { recursive: true, force: true }));
const lib = (f) => import(new URL(`../src/lib/${f}.ts`, import.meta.url).href);
const db = await lib("db");
const A = await lib("lesson-adding");
db.dbConn().exec("CREATE TABLE IF NOT EXISTS lesson_polish (lesson_id INTEGER PRIMARY KEY, status TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, report TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL)");

let n = 0;
const make = (published = true) =>
  A.addLesson({ title: `Bài ${++n}`, videoId: `video${String(n).padStart(6, "0")}`, description: "", level: "B1", published, segments: [{ start: 0, end: 2, text: "Hallo Welt." }], podcast: null });
const visible = (id) => db.listLessons().some((l) => l.id === id);
const aligned = (id, status, attempts = 0) =>
  db.dbConn().prepare("INSERT OR REPLACE INTO lesson_align (lesson_id, status, good, reason, attempts, updated_at) VALUES (?, ?, 0.9, '', ?, 0)").run(id, status, attempts);
const row = (id) => A.newLessons().find((l) => l.id === id);

test("bài mới ẩn; canh giờ xong → tự hiện và có báo cáo", () => {
  const id = make();
  assert.equal(visible(id), false);
  A.showReadyLessons();
  assert.equal(visible(id), false);
  assert.equal(row(id).adding, true);
  aligned(id, "done");
  A.showReadyLessons();
  assert.equal(visible(id), true);
  assert.equal(row(id).result, "done");
  assert.equal(A.isAdding(id), false);
});

test("lỗi: còn lượt thử → chờ; hết lượt hoặc quá 3 giờ → vẫn hiện", () => {
  const a = make();
  aligned(a, "error", 2);
  const b = make();
  A.showReadyLessons();
  assert.deepEqual([visible(a), visible(b)], [false, false]);
  aligned(a, "error", 4);
  A.showReadyLessons();
  assert.equal(row(a).result, "error");
  assert.equal(visible(b), false);
  A.showReadyLessons(Date.now() + 3.1 * 3600_000);
  assert.equal(row(b).result, "timeout");
  assert.deepEqual([visible(a), visible(b)], [true, true]);
});

test("hiện ngay, chuyển nháp, đăng từ danh sách bài, bản nháp thường", () => {
  const now = make();
  A.showLesson(now, "manual");
  assert.equal(visible(now), true);
  const draft = make();
  A.cancelAdding(draft);
  aligned(draft, "done");
  A.showReadyLessons();
  assert.equal(visible(draft), false);
  const listed = make();
  db.setLessonPublished(listed, true);
  A.showReadyLessons();
  assert.equal(row(listed).result, "manual");
  assert.equal(A.isAdding(make(false)), false);
});

test("bài hiện sau cùng nằm đầu danh sách mới nhất; không có dịch vụ canh chữ → hiện ngay", () => {
  const first = make();
  db.dbConn().prepare("UPDATE lessons SET created_at = datetime('now', '-2 hours') WHERE id = ?").run(first);
  db.dbConn().prepare("UPDATE lessons SET created_at = datetime('now', '-1 hours') WHERE id != ?").run(first);
  A.showLesson(first, "done");
  assert.equal(db.listLessons()[0].id, first);
  delete process.env.ALIGN_URL;
  assert.equal(visible(make()), true);
});
