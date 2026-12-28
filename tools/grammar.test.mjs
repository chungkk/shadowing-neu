import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
registerHooks({
  resolve(specifier, context, nextResolve) {
    const target = specifier.startsWith("@/")
      ? path.join(SRC, specifier.slice(2))
      : specifier.startsWith(".") && context.parentURL?.startsWith("file:")
        ? path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
        : null;
    if (target && fs.existsSync(`${target}.ts`)) return { shortCircuit: true, url: pathToFileURL(`${target}.ts`).href };
    return nextResolve(specifier, context);
  },
});

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-grammar-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");
test.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

const { ALL_GRAMMAR_LESSONS } = await import("../src/lib/grammar.ts");
const { grammarExercises } = await import("../src/lib/grammar-exercises.ts");
const { gradeExercise, isGrammarPass, rightAnswer } = await import("../src/lib/grammar-grade.ts");
const { A1_EXERCISES } = await import("../src/content/grammar/exercises-a1.ts");
const { GRAMMAR_MISTAKES } = await import("../src/content/grammar/mistakes.ts");
const { GRAMMAR_ROADMAP, ROADMAP_ORDER, nextInRoadmap } = await import("../src/content/grammar/roadmap.ts");
const db = await import("../src/lib/db.ts");

const { GRAMMAR_SEO_TITLES } = await import("../src/content/grammar/seo-titles.ts");

const slugs = ALL_GRAMMAR_LESSONS.map((l) => l.slug);

test("Title Google: đủ mọi bài, không trùng, ≤ 58 ký tự, đúng trình độ", () => {
  assert.deepEqual(Object.keys(GRAMMAR_SEO_TITLES).sort(), [...slugs].sort());
  assert.equal(new Set(Object.values(GRAMMAR_SEO_TITLES)).size, slugs.length);
  for (const l of ALL_GRAMMAR_LESSONS) {
    const t = GRAMMAR_SEO_TITLES[l.slug];
    assert.ok(t.length <= 58, `${l.slug}: ${t.length} ký tự`);
    assert.ok(t.includes("tiếng Đức") && t.endsWith(l.level), `${l.slug}: ${t}`);
  }
});

test("Bài A1: 12–15 câu, đủ 3 dạng, dữ liệu hợp lệ", () => {
  const a1 = ALL_GRAMMAR_LESSONS.filter((l) => l.level === "A1").map((l) => l.slug);
  assert.deepEqual(Object.keys(A1_EXERCISES).sort(), [...a1].sort());
  for (const slug of a1) {
    const list = grammarExercises(slug);
    assert.ok(list.length >= 12 && list.length <= 15, `${slug}: ${list.length} câu`);
    assert.equal(new Set(list.map((e) => e.type)).size, 3, slug);
    assert.equal(new Set(list.map((e) => e.question)).size, list.length, `${slug}: trùng câu hỏi`);
  }
});

test("Mọi bài tập: đáp án hiện ra được chấm là đúng, bỏ qua là sai", () => {
  for (const slug of slugs) {
    for (const ex of grammarExercises(slug)) {
      const at = `${slug}: ${ex.question}`;
      assert.ok(ex.explanation, at);
      assert.equal(gradeExercise(ex, null), false, at);
      assert.equal(gradeExercise(ex, ""), false, at);
      if (ex.type === "choice") {
        assert.ok(ex.options[ex.answer], at);
        assert.equal(new Set(ex.options).size, ex.options.length, at);
        assert.ok(gradeExercise(ex, ex.answer), at);
        assert.equal(gradeExercise(ex, (ex.answer + 1) % ex.options.length), false, at);
      } else if (ex.type === "fill") {
        assert.equal(ex.question.split("___").length, 2, at);
        assert.ok(gradeExercise(ex, ` ${rightAnswer(ex).toUpperCase()} `), at);
      } else {
        assert.ok(ex.words.length >= 3, at);
        assert.equal(new Set(ex.words).size, ex.words.length, `${at}: trùng mảnh`);
        for (const w of [ex.words, ...ex.alts]) {
          assert.deepEqual([...w].sort(), [...ex.words].sort(), at);
          assert.ok(gradeExercise(ex, w.join(" ")), at);
        }
        assert.equal(gradeExercise(ex, [...ex.words].reverse().join(" ")), false, at);
      }
    }
  }
});

test("Điền từ: nhận ae/oe/ue/ss, vẫn phân biệt có / không có Umlaut", () => {
  const ex = { type: "fill", question: "Du ___.", answers: ["fährst"], explanation: "x" };
  assert.ok(gradeExercise(ex, "faehrst"));
  assert.ok(gradeExercise(ex, "FÄHRST."));
  assert.ok(gradeExercise(ex, "fährst")); // ä dạng tổ hợp (macOS)
  assert.equal(gradeExercise(ex, "fahrst"), false);
});

test("Lỗi hay mắc và lộ trình phủ đủ mọi bài, đúng trình độ", () => {
  assert.deepEqual(Object.keys(GRAMMAR_MISTAKES).sort(), [...slugs].sort());
  for (const [slug, list] of Object.entries(GRAMMAR_MISTAKES)) {
    assert.ok(list.length >= 2, slug);
    for (const m of list) assert.ok(m.wrong && m.right && m.why && m.wrong !== m.right, slug);
  }
  assert.deepEqual([...ROADMAP_ORDER].sort(), [...slugs].sort());
  const level = new Map(ALL_GRAMMAR_LESSONS.map((l) => [l.slug, l.level]));
  for (const s of GRAMMAR_ROADMAP) for (const slug of s.slugs) assert.equal(level.get(slug), s.level, slug);
  assert.equal(nextInRoadmap(new Set()), ROADMAP_ORDER[0]);
  assert.equal(nextInRoadmap(new Set([ROADMAP_ORDER[1]]), ROADMAP_ORDER[0]), ROADMAP_ORDER[2]);
  assert.equal(nextInRoadmap(new Set(ROADMAP_ORDER)), null);
});

test("Đạt 80% mới tính xong; Exp cộng đúng 1 lần và vào tổng, bảng xếp hạng, chuỗi ngày", () => {
  assert.ok(isGrammarPass(12, 15) && !isGrammarPass(11, 15) && !isGrammarPass(0, 0));
  const id = db.createUser({ name: "T", email: "grammar@example.com", passwordHash: "x", role: "user" });
  const [a, b] = slugs;

  assert.equal(db.recordGrammarQuiz(id, a, 11, 15), 0);
  assert.deepEqual(db.getGrammarProgress(id), { done: [], best: { [a]: { correct: 11, total: 15 } } });
  assert.equal(db.streakInfo(id, 0).studiedToday, false);

  assert.equal(db.recordGrammarQuiz(id, a, 12, 15), 24);
  assert.deepEqual(db.getGrammarProgress(id).done, [a]);
  assert.deepEqual(db.getPoints(id), { total: 24, earned: 24, today: 24 });
  assert.equal(db.streakInfo(id, 0).studiedToday, true);
  assert.equal(db.getLeaderboard(id).me.total, 24);

  assert.equal(db.recordGrammarQuiz(id, a, 15, 15), 0, "đạt lần hai không cộng thêm");
  assert.equal(db.recordGrammarQuiz(id, a, 3, 15), 0);
  assert.deepEqual(db.getGrammarProgress(id), { done: [a], best: { [a]: { correct: 15, total: 15 } } }, "lượt kém không xoá kết quả");

  db.setGrammarDone(id, [a], false);
  assert.deepEqual(db.getGrammarProgress(id).done, []);
  assert.equal(db.recordGrammarQuiz(id, a, 15, 15), 0, "bỏ đánh dấu rồi làm lại không kiếm thêm Exp");

  db.setGrammarDone(id, [b], true);
  assert.equal(db.getPoints(id).total, 24, "tự đánh dấu không được Exp");
  assert.equal(db.recordGrammarQuiz(id, b, 2, 2), 4, "tự đánh dấu trước vẫn nhận Exp khi đạt bài tập");

  assert.equal(db.exportUserData(id).grammarProgress.length, 2);
  db.adminListUsers();
  db.adminActivityDays(30, Date.now(), id);
  db.adminActivityDays();
  db.adminSystemStats();
  db.hasLearned(id);
  db.deleteUser(id);
  assert.deepEqual(db.getGrammarProgress(id), { done: [], best: {} });
});
