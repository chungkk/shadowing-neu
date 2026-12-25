import assert from "node:assert/strict";
import test from "node:test";
import { calcDictationPercent, dictSections, hardSentences, hasStartedDictation } from "../src/lib/dictation-progress.ts";

test("calcDictationPercent: chưa chép = 0%, dở dang luôn 1–99%, chỉ đủ câu mới 100%", () => {
  assert.equal(calcDictationPercent(0, 0), 0);
  assert.equal(calcDictationPercent(0, 20), 0);
  assert.equal(calcDictationPercent(1, 200), 1);
  assert.equal(calcDictationPercent(199, 200), 99);
  assert.equal(calcDictationPercent(200, 200), 100);
});

test("hasStartedDictation: chỉ tính khi có câu xong hoặc bản nháp", () => {
  assert.equal(hasStartedDictation(0, 0), false);
  assert.equal(hasStartedDictation(1, 0), true);
  assert.equal(hasStartedDictation(0, 1), true);
});

test("dictSections: đoạn 10 câu, đuôi ngắn gộp vào đoạn trước", () => {
  const ids = (n) => Array.from({ length: n }, (_, i) => i);
  assert.deepEqual(dictSections(ids(24)).map((s) => s.length), [10, 14]);
  assert.deepEqual(dictSections(ids(25)).map((s) => s.length), [10, 10, 5]);
  assert.deepEqual(dictSections(ids(3)), [[0, 1, 2]]);
  assert.deepEqual(dictSections([1, 3]), [[1, 3]]);
  assert.deepEqual(dictSections([]), []);
});

test("hardSentences: câu phải xem nhiều từ nhất trước, câu tự chép đủ thì không tính", () => {
  assert.deepEqual(hardSentences({ 0: { correct: 5, total: 5 }, 3: { correct: 4, total: 5 }, 7: { correct: 1, total: 5 }, 9: { correct: 0, total: 0 } }), [7, 3]);
});
