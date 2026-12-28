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

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-admin-learning-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");

const db = await import("../src/lib/db.ts");
const al = await import("../src/lib/admin-learning.ts");

test.after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const DAY = 86_400_000;
const now = Date.now();
const user = (email) => db.createUser({ name: email.split("@")[0], email, passwordHash: "hash", role: "user" });
const a = user("a@example.com");
const b = user("b@example.com");
user("idle@example.com");

const lesson = db.createLesson({ title: "Bài thật", videoId: "abc", description: "", level: "A1", segments: [], published: true });
const src = `/lesson/${lesson}`;
db.saveProgress(a, { source: src, title: "Bài A", idx: 1, total: 10, mode: "shadow", dictLevel: "normal", dictDone: {}, seen: [0, 1], spoken: [], dictPick: [], dictRoundAt: 0, dictDrafts: {} });
db.recordStudyEvents(a, src, [0, 1], { 1: { correct: 3, total: 4 } });
db.recordQuizAnswers(a, "fuehrerschein", [{ qid: "1.1.01-001", ok: true }, { qid: "1.1.01-002", ok: false }]);
db.setQuizPref(a, "fuehrerschein", "class", "A1");
db.recordQuizExam(b, "lid", { kind: "random", ref: "by", cls: "by", correct: 20, total: 33, errorPoints: 13, maxErrorPoints: 16, passed: true, failReason: null, durationS: 600, answers: [] }, [{ qid: "g1", ok: true }]);
// b trả lời 1 câu Lái xe từ 40 ngày trước
db.recordQuizAnswers(b, "fuehrerschein", [{ qid: "1.1.01-001", ok: true }]);
db.dbConn().prepare("UPDATE quiz_answers SET at = ? WHERE user_id = ? AND module = 'fuehrerschein'").run(now - 40 * DAY, b);

test("learnerRows: đủ 3 mảng, bỏ người chưa học, lọc theo kỳ", () => {
  const all = new Map(al.learnerRows(0).map((r) => [r.id, r]));
  assert.deepEqual([...all.keys()].sort(), [a, b].sort());
  assert.equal(all.get(a).deutsch.lastTitle, "Bài A");
  assert.equal(all.get(a).deutsch.lessons, 1);
  assert.equal(all.get(a).laixe.answered, 2);
  assert.equal(all.get(a).laixe.ok, 1);
  assert.equal(all.get(a).laixe.pref, "A1");
  assert.equal(all.get(a).lid, null);
  assert.equal(all.get(b).lid.exams, 1);
  assert.equal(all.get(b).lid.passed, 1);
  assert.equal(all.get(b).lid.lastQid, "g1");
  assert.equal(all.get(b).laixe.answered, 1);
  assert.equal(al.learnerRows(now - 7 * DAY).find((r) => r.id === b).laixe, null);
});

test("learningFeed: gom 1 bài / ngày, lọc theo người và mảng", () => {
  const mine = al.learningFeed({ userId: a });
  const lessons = mine.filter((i) => i.kind === "lesson");
  assert.equal(lessons.length, 1);
  assert.deepEqual([lessons[0].title, lessons[0].heard, lessons[0].dict], ["Bài A", 2, 1]);
  assert.ok(mine.every((i) => i.userId === a));
  const lid = al.learningFeed({ pillar: "lid" });
  assert.deepEqual(lid.map((i) => i.kind).sort(), ["exam", "quiz"]);
  assert.ok(al.learningFeed({ pillar: "deutsch" }).every((i) => i.pillar === "deutsch"));
  assert.equal(al.learningFeed({ pillar: "laixe", since: now - 7 * DAY }).length, 1);
});

test("adminActivityDays theo người: tính cả câu Lái xe / LiD", () => {
  const sum = (id, k) => db.adminActivityDays(30, Date.now(), id).reduce((n, d) => n + d[k], 0);
  assert.equal(sum(a, "laixe"), 2);
  assert.equal(sum(a, "lid"), 0);
  assert.equal(sum(b, "lid"), 2);
  assert.equal(sum(b, "laixe"), 0); // 40 ngày trước
  assert.equal(sum(undefined, "laixe"), 2);
});

test("topLessons lấy tên bài hiện tại", () => {
  assert.deepEqual(al.topLessons(0).map((l) => ({ ...l })), [{ source: src, title: "Bài thật", learners: 1 }]);
});
