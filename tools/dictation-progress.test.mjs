import assert from "node:assert/strict";
import test from "node:test";
import { calcDictationPercent, hasStartedDictation } from "../src/lib/dictation-progress.ts";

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
