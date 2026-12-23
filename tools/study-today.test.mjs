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

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-study-today-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");

const db = await import("../src/lib/db.ts");

test.after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const user = (email) => db.createUser({ name: "T", email, passwordHash: "hash", role: "user" });
const src = "/lesson/1";
const none = { shadow: 0, dictSentences: 0, dictWords: 0 };
const H = 3_600_000;

test("Shadowing: câu đã nghe hoặc ghi âm, mỗi câu 1 lần trong ngày; chưa đủ 3 câu vẫn báo", () => {
  const u = user("a@example.com");
  const now = Date.parse("2026-12-23T12:00:00Z");
  assert.deepEqual(db.todayStudy(u, -60, now), none);
  db.recordShadowSentence(u, src, 0, 900, -60, now); // quá ngắn
  assert.deepEqual(db.todayStudy(u, -60, now), none);
  db.recordShadowSentence(u, src, 0, 2000, -60, now);
  db.recordStudyEvents(u, src, [0, 1], {}, {}, now);
  db.recordStudyEvents(u, src, [1, 1], {}, {}, now + H);
  db.recordStudyEvents(u, src, [1], {}, {}, now + 8 * H);
  assert.equal(db.todayStudy(u, -60, now + 8 * H).shadow, 2);
  db.recordStudyEvents(u, src, [1], {}, {}, now + 24 * H); // hôm sau ôn lại câu cũ → tính cho hôm sau
  assert.equal(db.todayStudy(u, -60, now + 24 * H).shadow, 1);
  assert.deepEqual(db.todayStudy(user("b@example.com"), -60, now), none);
});

test("Chính tả: số câu + số từ đúng; làm lại cùng ngày không nhân đôi; câu sai hết không tính", () => {
  const u = user("c@example.com");
  const now = Date.parse("2026-12-23T12:00:00Z");
  const a = { 0: { correct: 7, total: 8 }, 1: { correct: 5, total: 5 }, 2: { correct: 0, total: 4 } };
  db.recordStudyEvents(u, src, [], a, undefined, now);
  assert.deepEqual(db.todayStudy(u, -60, now), { shadow: 0, dictSentences: 2, dictWords: 12 });
  db.recordStudyEvents(u, src, [], a, a, now); // client luôn gửi cả bài
  db.recordStudyEvents(u, src, [], { 0: { correct: 8, total: 8 } }, {}, now); // học lại từ đầu
  assert.deepEqual(db.todayStudy(u, -60, now), { shadow: 0, dictSentences: 2, dictWords: 13 });
  const next = now + 24 * H;
  db.recordStudyEvents(u, src, [], a, a, next);
  assert.deepEqual(db.todayStudy(u, -60, next), none);
  db.recordStudyEvents(u, src, [], { 0: { correct: 8, total: 8 } }, {}, next);
  assert.deepEqual(db.todayStudy(u, -60, next), { shadow: 0, dictSentences: 1, dictWords: 8 });
});

test("Sang ngày mới theo giờ máy người học", () => {
  const u = user("d@example.com");
  const at = Date.parse("2026-12-23T16:30:00Z"); // 23:30 ở VN, 17:30 ở Đức
  db.recordStudyEvents(u, src, [0], {}, {}, at);
  assert.equal(db.todayStudy(u, -420, at).shadow, 1);
  assert.equal(db.todayStudy(u, -420, at + H).shadow, 0);
  assert.equal(db.todayStudy(u, -60, at + H).shadow, 1);
});
