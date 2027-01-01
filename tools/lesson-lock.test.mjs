import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_LIB = path.join(ROOT, "src", "lib");

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/lib/")) {
      const target = path.join(SRC_LIB, specifier.slice("@/lib/".length));
      for (const cand of [target, `${target}.ts`, `${target}.mjs`, path.join(target, "index.ts")]) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          return { shortCircuit: true, url: pathToFileURL(cand).href };
        }
      }
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const baseDir = path.dirname(fileURLToPath(context.parentURL));
      const target = path.resolve(baseDir, specifier);
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        for (const cand of [`${target}.ts`, `${target}.mjs`, path.join(target, "index.ts")]) {
          if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
            return { shortCircuit: true, url: pathToFileURL(cand).href };
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
});

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-lesson-lock-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");

const db = await import("../src/lib/db.ts");
const access = await import("../src/lib/access.ts");

test.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

const seg = [{ start: 0, end: 5, text: "Hallo, ich lerne heute Deutsch." }];
const lesson = (level) =>
  db.createLesson({ title: `Bài ${level} ${Math.random()}`, videoId: Math.random().toString(36).slice(2, 13), description: "", level, segments: seg, published: true, dictation: true });
const newUser = (role = "user") => db.getUserById(db.createUser({ name: "T", email: `${Math.random()}@example.com`, passwordHash: "x", role }));
// Cho Exp bằng cách chép đúng nhiều câu (≥ 1 Exp mỗi từ)
const earn = (u, n) => {
  for (let i = 0; db.getPoints(u.id).total < n; i++) db.awardDictWords(u.id, "/lesson/999", i, 10, 10);
};
const stateOf = (u, id) => access.accessOf(u)(db.getLesson(id));

test("kho: bài nào cũng khoá kể cả A1, trừ bài học thử; admin luôn học được", () => {
  const a1 = lesson("A1");
  const trial = lesson("B1");
  db.bulkPatchLessons([trial], { open: true });
  const u = newUser();
  assert.equal(stateOf(null, a1), "locked");
  assert.equal(stateOf(u, a1), "locked");
  assert.equal(stateOf(null, trial), "open");
  assert.equal(stateOf(u, trial), "open");
  assert.equal(stateOf(newUser("admin"), a1), "open");
  assert.equal(access.dictationSentenceFor(u, a1, 0), null);
  assert.ok(access.dictationSentenceFor(u, trial, 0));
  db.bulkPatchLessons([trial], { open: false });
  assert.equal(stateOf(u, trial), "locked");
});

test("người mới chọn đúng 2 bài miễn phí, thư viện mỗi người một khác", () => {
  const [a, b, c] = [lesson("A1"), lesson("B2"), lesson("A1")];
  const u = newUser();
  const other = newUser();
  assert.deepEqual([access.lockInfo(u).picksLeft, access.lockInfo(u).price], [2, 0]);
  assert.equal(access.lockInfo(null).picksLeft, 0);
  assert.equal(access.pickForLibrary(u, [a, b, c]).status, 409); // quá lượt → không thêm bài nào
  assert.equal(stateOf(u, a), "locked");
  assert.equal(access.pickForLibrary(u, [a, b]).info.picksLeft, 0);
  assert.deepEqual([stateOf(u, a), stateOf(u, b), stateOf(u, c)], ["unlocked", "unlocked", "locked"]);
  assert.equal(stateOf(other, a), "locked");
  assert.equal(access.pickForLibrary(u, [c]).status, 409);
  assert.equal(access.pickForLibrary(other, [999999]).status, 404);
  assert.equal(access.lockInfo(u).price, 500);
  assert.equal(db.getPoints(u.id).total, 0);
  db.deleteLesson(a); // trang gỡ bài đã chọn → được chọn lại
  assert.equal(access.lockInfo(u).picksLeft, 1);
});

test("mở từng bài (cả app bản cũ): dùng lượt miễn phí trước, hết lượt mới trừ Exp", () => {
  const u = newUser();
  earn(u, 500);
  const before = db.getPoints(u.id).total;
  assert.equal(access.unlockLesson(u, lesson("A1")).kind, "pick");
  assert.equal(access.unlockLesson(u, lesson("B1")).kind, "pick");
  assert.equal(db.getPoints(u.id).total, before);
  assert.equal(access.unlockLesson(u, lesson("A1")).kind, "buy");
  assert.equal(db.getPoints(u.id).total, before - 500);
});

test("mua bài: thiếu Exp thì từ chối; đủ thì trừ 500 đúng 1 lần, không tụt Exp xếp hạng", () => {
  const b1 = lesson("B1");
  const u = newUser();
  access.pickForLibrary(u, [lesson("A1"), lesson("A1")]);
  assert.equal(access.unlockLesson(u, b1).status, 402);
  assert.equal(stateOf(u, b1), "locked");
  earn(u, 500);
  const before = db.getPoints(u.id);
  assert.equal(access.unlockLesson(u, b1).kind, "buy");
  assert.equal(access.unlockLesson(u, b1).kind, null);
  const after = db.getPoints(u.id);
  assert.equal(after.total, before.total - 500);
  assert.equal(after.earned, before.earned);
  assert.equal(after.today, before.today);
  assert.equal(db.getLeaderboard(u.id).me.total, before.earned);
  assert.equal(stateOf(u, b1), "unlocked");
  assert.ok(access.dictationSentenceFor(u, b1, 0));
  assert.equal(stateOf(newUser(), b1), "locked");
  assert.equal(db.adminListUsers().find((x) => x.id === u.id).points, after.total);
  db.deleteLesson(b1); // xoá bài → hoàn Exp
  assert.equal(db.getPoints(u.id).total, before.total);
});

test("bài học thử không tốn lượt, không trừ Exp", () => {
  const u = newUser();
  const trial = lesson("A1");
  db.bulkPatchLessons([trial], { open: true });
  assert.equal(access.pickForLibrary(u, [trial]).status, 409);
  assert.equal(access.unlockLesson(u, trial).kind, "free");
  assert.equal(access.unlockLesson(u, trial).kind, null); // đã có sẵn
  assert.ok(db.paidLessonIds(u.id).has(trial));
  const admin = newUser("admin");
  const b1 = lesson("B1");
  assert.equal(access.unlockLesson(admin, b1).kind, "free");
  assert.ok(db.paidLessonIds(admin.id).has(b1));
  assert.equal(access.lockInfo(u).picksLeft, 2);
});

test("bài khoá: không ghi được tiến độ, thời gian học hay lượt nói; mở rồi thì được", () => {
  const u = newUser();
  const id = lesson("B1");
  const source = `/lesson/${id}`;
  assert.equal(access.progressSentenceCount(u, source), null);
  assert.equal(access.canStudySource(u, source), false);
  assert.equal(access.canStudySource(u, "/lesson/999999"), false);
  access.pickForLibrary(u, [id]);
  assert.equal(access.progressSentenceCount(u, source), 1);
  assert.equal(access.canStudySource(u, source), true);
});

test("tài khoản phụ cùng hộp thư không được chọn bài miễn phí lần nữa", () => {
  const make = (email) => access.lockInfo(db.getUserById(db.createUser({ name: "T", email, passwordHash: "x", role: "user" }))).picksLeft;
  assert.equal(make("an.nguyen@gmail.com"), 2);
  assert.equal(make("annguyen+2@gmail.com"), 0);
  assert.equal(make("a.n.nguyen@googlemail.com"), 0);
  assert.equal(make("an.nguyen@web.de"), 2);
  assert.equal(make("annguyen@web.de"), 2); // ngoài Gmail, dấu chấm là hộp thư khác
  assert.equal(make("an.nguyen+x@web.de"), 0);
});

test("nhận Exp nhanh hơn người gõ thật thì bị chặn, qua 10 phút lại được", () => {
  const u = newUser();
  earn(u, 400);
  assert.equal(db.expTooFast(u.id), false); // cao nhất từng thấy ở người học thật: 230 / 10 phút
  earn(u, 600);
  assert.equal(db.expTooFast(u.id), true);
  assert.equal(db.expTooFast(u.id, Date.now() + 11 * 60_000), false);
  earn(u, 3000);
  assert.equal(db.expTooFast(u.id, Date.now() + 11 * 60_000), true); // trần mỗi ngày
  assert.equal(db.expTooFast(u.id, Date.now() + 25 * 3600_000), false);
});

test("chuyển đổi: người cũ giữ bài đã học, thiếu thì được chọn bù; A1 chưa học thì khoá", () => {
  const conn = db.dbConn();
  conn.exec("UPDATE lessons SET published = 0"); // chỉ xét các bài tạo dưới đây
  const a1 = Array.from({ length: 5 }, () => lesson("A1"));
  const b1 = lesson("B1");
  const hidden = lesson("A1");
  const [none, one, three, bought] = [newUser(), newUser(), newUser(), newUser()];
  const study = (u, id) => conn.prepare("INSERT INTO study_time (user_id, source, seconds, updated_at) VALUES (?, ?, 60, 1000)").run(u.id, `/lesson/${id}`);
  study(one, a1[4]);
  for (const id of [a1[4], a1[3], b1, hidden]) study(three, id);
  db.setLessonPublished(hidden, false);
  conn.prepare("INSERT INTO lesson_unlocks (user_id, lesson_id, kind, cost, at) VALUES (?, ?, 'buy', 500, 1), (?, ?, 'pick', 0, 1)").run(bought.id, b1, bought.id, a1[0]);
  conn.exec("ALTER TABLE users DROP COLUMN free_picks; UPDATE lessons SET open = NULL");
  conn.close();
  delete globalThis.__db;
  db.invalidateLessonsCache?.();

  assert.deepEqual([none, one, three, bought].map((u) => access.lockInfo(u).picksLeft), [2, 1, 0, 0]);
  assert.equal(stateOf(three, b1), "unlocked");
  assert.equal(stateOf(one, b1), "locked");
  assert.equal(access.canViewLesson(three, db.getLesson(hidden)), false); // bài đã gỡ khỏi trang không hiện lại
  assert.equal(stateOf(bought, b1), "unlocked");
  assert.equal(a1.filter((id) => db.getLesson(id).open).length, 3); // 3 bài A1 nhiều người học nhất thành bài học thử
  assert.ok(db.getLesson(a1[4]).open && db.getLesson(a1[3]).open);
  assert.equal(access.lockInfo(newUser()).picksLeft, 2);
});
