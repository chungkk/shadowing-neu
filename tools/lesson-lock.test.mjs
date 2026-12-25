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

test("mặc định: A1 mở, trình độ khác khoá; admin luôn học được", () => {
  const a1 = lesson("A1");
  const b1 = lesson("B1");
  const u = newUser();
  assert.equal(stateOf(null, a1), "open");
  assert.equal(stateOf(u, a1), "open");
  assert.equal(stateOf(null, b1), "locked");
  assert.equal(stateOf(u, b1), "locked");
  assert.equal(stateOf(newUser("admin"), b1), "open");
  assert.equal(access.dictationSentenceFor(u, b1, 0), null);
  assert.ok(access.dictationSentenceFor(u, a1, 0));
});

test("admin mở / khoá từng bài; trùng mặc định thì lại theo trình độ", () => {
  const a1 = lesson("A1");
  const b1 = lesson("B1");
  db.bulkPatchLessons([a1], { open: false });
  db.bulkPatchLessons([b1], { open: true });
  assert.equal(db.getLesson(a1).open, false);
  assert.equal(db.listLessons().find((l) => l.id === b1).open, true);
  db.bulkPatchLessons([a1], { open: true });
  db.bulkPatchLessons([a1], { level: "B2" });
  assert.equal(db.getLesson(a1).open, false);
});

test("mua bài: thiếu Exp thì từ chối; đủ thì trừ 500 đúng 1 lần, không tụt Exp xếp hạng", () => {
  const b1 = lesson("B1");
  const u = newUser();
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

test("bài A1 không trừ Exp", () => {
  const u = newUser();
  assert.equal(access.unlockLesson(u, lesson("A1")).kind, null);
  assert.equal(db.getPoints(u.id).total, 0);
});
