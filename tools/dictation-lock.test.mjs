import assert from "node:assert/strict";
import test from "node:test";
import {
  DICTATION_MIN_PERCENT,
  calcDictationPercent,
  computeGuestDictationBlocker,
  hasStartedDictation,
  isDictationUnlocked,
  minDictationSentences,
} from "../src/lib/lesson-lock.ts";

test("calcDictationPercent & minDictationSentences: bất biến khớp mốc 60% với mọi tổng số câu 1..500", () => {
  assert.equal(DICTATION_MIN_PERCENT, 60);
  assert.equal(calcDictationPercent(0, 0), 0);
  assert.equal(calcDictationPercent(0, 20), 0);
  assert.equal(calcDictationPercent(1, 200), 1);
  assert.equal(calcDictationPercent(199, 200), 99);
  assert.equal(calcDictationPercent(200, 200), 100);
  assert.equal(minDictationSentences(0), 0);

  for (let total = 1; total <= 500; total++) {
    const need = minDictationSentences(total);
    assert.ok(need >= 1 && need <= total, `total=${total}, need=${need}`);
    assert.ok(
      calcDictationPercent(need, total) >= DICTATION_MIN_PERCENT,
      `done=${need}/${total} phải đạt >= 60%`,
    );
    assert.ok(
      calcDictationPercent(need - 1, total) < DICTATION_MIN_PERCENT,
      `done=${need - 1}/${total} phải < 60%`,
    );
  }
});

test("hasStartedDictation: chỉ tính đã bắt đầu khi có câu xong hoặc có bản nháp", () => {
  assert.equal(hasStartedDictation(0, 0), false);
  assert.equal(hasStartedDictation(1, 0), true);
  assert.equal(hasStartedDictation(0, 1), true);
  assert.equal(hasStartedDictation(3, 2), true);
});

test("isDictationUnlocked: mở cho blocker, bài >= 60%, bài đã completed > 0; khoá bài mới < 60%", () => {
  const blocker = {
    lessonId: 10,
    slug: "bai-10",
    title: "Bài 10",
    level: "A2",
    videoId: "abc",
    done: 4,
    total: 20,
    need: 12,
    percent: 20,
  };

  assert.equal(isDictationUnlocked({ lessonId: 99, dictPercent: 0, completed: 0, blocker: null }), true);
  assert.equal(isDictationUnlocked({ lessonId: 10, dictPercent: 20, completed: 0, blocker }), true);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 0, completed: 0, blocker }), false);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 59, completed: 0, blocker }), false);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 60, completed: 0, blocker }), true);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 10, completed: 1, blocker }), true);
});

test("computeGuestDictationBlocker: chọn bài dở < 60% mới nhất, bỏ qua bài chưa bắt đầu / >= 60% / completed", () => {
  const mk = (overrides) => ({
    lessonId: 1,
    slug: "bai-1",
    title: "Bài 1",
    level: "A1",
    videoId: "vid1",
    total: 10,
    idx: 0,
    dictLevel: "easy",
    done: {},
    drafts: {},
    completed: 0,
    updatedAt: 1000,
    ...overrides,
  });

  // Chưa bắt đầu (không done, không draft) → null
  assert.equal(computeGuestDictationBlocker({ 1: mk() }), null);

  // Đã đạt 6/10 (60%) → null
  const done6 = Object.fromEntries([0, 1, 2, 3, 4, 5].map((i) => [i, { correct: 3, total: 3 }]));
  assert.equal(computeGuestDictationBlocker({ 1: mk({ done: done6 }) }), null);

  // Đã completed = 1 dù đang học lại 10% → null
  assert.equal(
    computeGuestDictationBlocker({ 1: mk({ done: { 0: { correct: 2, total: 2 } }, completed: 1 }) }),
    null,
  );

  // Có 2 bài dở < 60% (bài 2 mới hơn bài 1) → chọn bài 2
  const blocker = computeGuestDictationBlocker({
    1: mk({ lessonId: 1, slug: "bai-1", title: "Bài 1", done: { 0: { correct: 2, total: 2 } }, updatedAt: 1000 }),
    2: mk({
      lessonId: 2,
      slug: "bai-2",
      title: "Bài 2",
      drafts: { 0: { input: "Hallo", revealed: [] } },
      updatedAt: 2000,
    }),
  });
  assert.deepEqual(blocker, {
    lessonId: 2,
    slug: "bai-2",
    title: "Bài 2",
    level: "A1",
    videoId: "vid1",
    done: 0,
    total: 10,
    need: 6,
    percent: 0,
  });
});
