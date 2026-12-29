// Lái xe: cơ cấu đề ngẫu nhiên, ảnh có đủ trong public/, bản dịch không ngược nghĩa, luật chấm.  Chạy: npm run test:laixe
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
import test from "node:test";

registerHooks({
  resolve(spec, ctx, next) {
    try {
      return next(spec, ctx);
    } catch (e) {
      if (spec.startsWith(".")) return next(`${spec}.ts`, ctx);
      throw e;
    }
  },
});
const root = path.resolve(import.meta.dirname, "..");
const data = JSON.parse(fs.readFileSync(path.join(root, "src/content/fuehrerschein/questions.json"), "utf8"));
const { drawExam, grundQuota } = await import("../src/lib/laixe/exam.ts");
const { laixeMediaPath } = await import("../src/lib/laixe/media.ts");
const { grade, isRight } = await import("../src/lib/laixe/rules.ts");
const byId = new Map(data.questions.map((q) => [q.id, q]));

test("mọi hạng: đủ câu, không trùng, đúng hạng, đúng số câu cơ bản", () => {
  for (const cls of data.classOrder) {
    const pool = data.questions.filter((q) => q.cls.split(",").includes(cls));
    const ids = new Set(pool.map((q) => q.id));
    const { exam } = data.classes[cls];
    for (let i = 0; i < 100; i++) {
      const e = drawExam(cls, pool, exam);
      assert.equal(e.length, exam.questions, cls);
      assert.equal(new Set(e).size, e.length, cls);
      assert.ok(e.every((id) => ids.has(id)), cls);
      assert.equal(e.filter((id) => id.startsWith("1.")).length, exam.grundstoff, cls);
    }
  }
});

test("hạng B: cơ cấu nằm trong khoảng của 99 đề mẫu, bốc đủ nhanh, đề không lặp", () => {
  const pool = data.questions.filter((q) => q.cls.split(",").includes("B"));
  const count = (ids, t) => ids.filter((id) => byId.get(id).theme === t).length;
  const points = (ids) => ids.reduce((s, id) => s + byId.get(id).points, 0);
  const seen = new Set();
  const t0 = performance.now();
  const exams = Array.from({ length: 500 }, () => drawExam("B", pool, data.classes.B.exam));
  assert.ok((performance.now() - t0) / 500 < 50, "bốc 1 đề phải dưới 50 ms");
  for (const e of [...exams, ...data.musterboegen]) {
    assert.deepEqual(["1.1", "1.2", "1.3", "1.4"].map((t) => count(e, t)), [8, 6, 2, 3]);
    assert.ok(points(e) >= 108 && points(e) <= 112, `${points(e)} điểm`);
    const v = e.filter((id) => byId.get(id).video).length;
    assert.ok(v >= 2 && v <= 8, `${v} video`);
  }
  for (const e of exams) for (const id of e) seen.add(id);
  assert.ok(seen.size > pool.length * 0.95, `500 đề chỉ dùng ${seen.size}/${pool.length} câu`);
});

test("chia câu cơ bản theo tỉ lệ", () => {
  assert.deepEqual(grundQuota(20), [8, 6, 2, 3, 1]);
  for (const n of [10, 15]) assert.equal(grundQuota(n).reduce((a, b) => a + b), n);
});

test("mọi ảnh câu hỏi do hallovn.de phục vụ và có file", () => {
  for (const q of data.questions)
    for (const u of [...q.images, q.poster]) {
      if (!u) continue;
      const p = laixeMediaPath(u);
      assert.ok(p.startsWith("/") && fs.existsSync(path.join(root, "public", p)), `${q.id}: ${u} (chạy node scripts/import-laixe-images.mjs)`);
    }
});

test("bản dịch: 'Ich darf …' không thành 'không được', 'nicht/kein' không mất phủ định", () => {
  const neg = /nicht|kein|nie\b|niemand|ohne|weder|höchstens|maximal|nur/i;
  const bad = [];
  for (const q of data.questions)
    q.options.forEach((o, i) => {
      const vi = q.vi.o[i];
      if (/\b(darf|dürfen)\b/.test(o.text) && !neg.test(o.text) && /không được/.test(vi)) bad.push(`${q.id} ${o.key}: ${vi}`);
      if (/\b(nicht|kein\w*)\b/i.test(o.text) && !/không|chưa|chẳng|đừng|cấm|tránh|thiếu|kém|miễn|trừ|vô /i.test(vi)) bad.push(`${q.id} ${o.key}: ${vi}`);
    });
  assert.deepEqual(bad, []);
});

test("chấm: thiếu / thừa đáp án là sai, 2 câu 5 điểm là trượt", () => {
  const q = (id, points) => ({ id, points, options: [1, 2, 3], answer: ["A", "B"] });
  assert.ok(isRight(q("x", 5), ["B", "A"]));
  assert.ok(!isRight(q("x", 5), ["A"]));
  assert.ok(!isRight(q("x", 5), ["A", "B", "C"]));
  assert.ok(isRight({ options: [], answer: ["1,5"] }, ["1.5"]));
  const qs = [q("a", 5), q("b", 5), q("c", 3)];
  assert.equal(grade(qs, { c: ["A", "B"] }, 10).failReason, "twoFivePointErrors");
  assert.ok(grade(qs, { a: ["A", "B"], b: ["A", "B"] }, 10).passed);
});
