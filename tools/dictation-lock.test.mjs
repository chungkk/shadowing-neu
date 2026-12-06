import assert from "node:assert/strict";
import test from "node:test";
import {
  DICTATION_MAX_CONCURRENT,
  DICTATION_MIN_PERCENT,
  calcDictationPercent,
  computeGuestDictationBlockers,
  hasStartedDictation,
  isDictationPoolFull,
  isDictationUnlocked,
  lessonsNeededToUnlock,
  minDictationSentences,
  pickClosestBlocker,
  remainingToUnlock,
  removeDictationBlocker,
  upsertDictationBlocker,
} from "../src/lib/lesson-lock.ts";

const mkBlocker = (overrides) => ({
  lessonId: 10,
  slug: "bai-10",
  title: "Bài 10",
  level: "A2",
  videoId: "abc",
  done: 4,
  total: 20,
  need: 18,
  percent: 20,
  ...overrides,
});

test("calcDictationPercent & minDictationSentences: bất biến khớp mốc 90% với mọi tổng số câu 1..500", () => {
  assert.equal(DICTATION_MAX_CONCURRENT, 3);
  assert.equal(DICTATION_MIN_PERCENT, 90);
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
      `done=${need}/${total} phải đạt >= 90%`,
    );
    assert.ok(
      calcDictationPercent(need - 1, total) < DICTATION_MIN_PERCENT,
      `done=${need - 1}/${total} phải < 90%`,
    );
  }
});

test("hasStartedDictation: chỉ tính đã bắt đầu khi có câu xong hoặc có bản nháp (chỉ xem Shadowing = false)", () => {
  assert.equal(hasStartedDictation(0, 0), false);
  assert.equal(hasStartedDictation(1, 0), true);
  assert.equal(hasStartedDictation(0, 1), true);
  assert.equal(hasStartedDictation(3, 2), true);
});

test("isDictationUnlocked: tối đa 3 bài đồng thời, đầy 3 bài thì khoá bài mới cho tới khi 1 bài đạt >= 90%", () => {
  const b1 = mkBlocker({ lessonId: 10, slug: "bai-10", done: 4, total: 20, need: 18, percent: 20 });
  const b2 = mkBlocker({ lessonId: 11, slug: "bai-11", done: 10, total: 20, need: 18, percent: 50 });
  const b3 = mkBlocker({ lessonId: 12, slug: "bai-12", done: 16, total: 20, need: 18, percent: 80 });

  // 0, 1, 2 bài đang dở (< 3) → mở cho mọi bài mới
  assert.equal(isDictationUnlocked({ lessonId: 99, dictPercent: 0, completed: 0, blockers: [] }), true);
  assert.equal(isDictationUnlocked({ lessonId: 99, dictPercent: 0, completed: 0, blockers: [b1] }), true);
  assert.equal(isDictationUnlocked({ lessonId: 99, dictPercent: 0, completed: 0, blockers: [b1, b2] }), true);

  // Đủ 3 bài đang dở → cả 3 bài đang dở vẫn mở; bài mới < 90% bị khoá; bài >= 90% hoặc completed > 0 vẫn mở
  const full = [b3, b2, b1];
  assert.equal(isDictationPoolFull(full), true);
  assert.equal(lessonsNeededToUnlock(full), 1);
  assert.equal(isDictationUnlocked({ lessonId: 10, dictPercent: 20, completed: 0, blockers: full }), true);
  assert.equal(isDictationUnlocked({ lessonId: 11, dictPercent: 50, completed: 0, blockers: full }), true);
  assert.equal(isDictationUnlocked({ lessonId: 12, dictPercent: 80, completed: 0, blockers: full }), true);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 0, completed: 0, blockers: full }), false);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 89, completed: 0, blockers: full }), false);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 90, completed: 0, blockers: full }), true);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 10, completed: 1, blockers: full }), true);

  // 1 trong 3 bài (b3) đạt >= 90% → gỡ khỏi blockers còn 2 bài → bài mới lập tức mở khoá
  const afterFinishOne = removeDictationBlocker(full, 12);
  assert.equal(afterFinishOne.length, 2);
  assert.equal(isDictationPoolFull(afterFinishOne), false);
  assert.equal(lessonsNeededToUnlock(afterFinishOne), 0);
  assert.equal(isDictationUnlocked({ lessonId: 25, dictPercent: 0, completed: 0, blockers: afterFinishOne }), true);
});

test("pickClosestBlocker, remainingToUnlock, upsertDictationBlocker & lessonsNeededToUnlock", () => {
  const b1 = mkBlocker({ lessonId: 1, done: 2, total: 20, need: 18, percent: 10 }); // còn 16 câu
  const b2 = mkBlocker({ lessonId: 2, done: 16, total: 20, need: 18, percent: 80 }); // còn 2 câu
  const b3 = mkBlocker({ lessonId: 3, done: 7, total: 10, need: 9, percent: 70 }); // còn 2 câu, % thấp hơn b2

  assert.equal(remainingToUnlock(b2), 2);
  assert.equal(pickClosestBlocker([b1, b3, b2])?.lessonId, 2);
  assert.equal(pickClosestBlocker([]), null);

  // Upsert cập nhật đúng bài hiện tại lên đầu mà không làm mất các bài đang dở khác
  const updated = upsertDictationBlocker([b1, b2], { ...b2, done: 17, percent: 85 });
  assert.deepEqual(
    updated.map((b) => [b.lessonId, b.done]),
    [
      [2, 17],
      [1, 2],
    ],
  );

  // Trường hợp hiếm dữ liệu cũ có 4 bài dở → cần hoàn thành 2 bài để xuống dưới 3
  const b4 = mkBlocker({ lessonId: 4, done: 1, total: 10, need: 9, percent: 10 });
  assert.equal(lessonsNeededToUnlock([b1, b2, b3, b4]), 2);
});

test("computeGuestDictationBlockers: trả toàn bộ bài dở < 90% mới nhất trước, hoàn thành 1 trong 3 bài xuống còn 2", () => {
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
  const makeDone = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { correct: 3, total: 3 }]));

  // Chưa bắt đầu (không done, không draft) → []
  assert.deepEqual(computeGuestDictationBlockers({ 1: mk() }), []);

  // Đã đạt 9/10 (90%) → []
  assert.deepEqual(computeGuestDictationBlockers({ 1: mk({ done: makeDone(9) }) }), []);

  // Đã completed = 1 dù đang học lại 10% → []
  assert.deepEqual(
    computeGuestDictationBlockers({ 1: mk({ done: makeDone(1), completed: 1 }) }),
    [],
  );

  // Có 3 bài dở < 90% (8/10 = 80% vẫn bị tính đang dở) → trả đủ cả 3 theo thứ tự mới nhất trước
  const map3 = {
    1: mk({ lessonId: 1, slug: "bai-1", title: "Bài 1", done: makeDone(2), updatedAt: 1000 }),
    2: mk({
      lessonId: 2,
      slug: "bai-2",
      title: "Bài 2",
      drafts: { 0: { input: "Hallo", revealed: [] } },
      updatedAt: 3000,
    }),
    3: mk({ lessonId: 3, slug: "bai-3", title: "Bài 3", done: makeDone(8), updatedAt: 2000 }),
  };
  const blockers3 = computeGuestDictationBlockers(map3);
  assert.equal(blockers3.length, 3);
  assert.deepEqual(
    blockers3.map((b) => [b.lessonId, b.done, b.need, b.percent]),
    [
      [2, 0, 9, 0],
      [3, 8, 9, 80],
      [1, 2, 9, 20],
    ],
  );
  assert.equal(isDictationUnlocked({ lessonId: 4, dictPercent: 0, completed: 0, blockers: blockers3 }), false);

  // Bài 3 làm thêm 1 câu → 9/10 (90%) → chỉ còn 2 bài dở → bài 4 mở khoá
  const blockers2 = computeGuestDictationBlockers({
    ...map3,
    3: mk({ lessonId: 3, slug: "bai-3", title: "Bài 3", done: makeDone(9), updatedAt: 4000 }),
  });
  assert.equal(blockers2.length, 2);
  assert.deepEqual(
    blockers2.map((b) => b.lessonId),
    [2, 1],
  );
  assert.equal(isDictationUnlocked({ lessonId: 4, dictPercent: 0, completed: 0, blockers: blockers2 }), true);
});
