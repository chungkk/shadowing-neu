// Test chọn bài đầu tiên cho người mới (app). Chạy: npm run test:first
import assert from "node:assert/strict";
import test from "node:test";
import { pickFirstLesson } from "../src/lib/first-lesson.ts";

const L = (id, level, duration, wordCount, extra = {}) => ({ id, level, duration, wordCount, published: true, dictation: true, ownerId: null, ...extra });

test("cùng trình độ: chọn bài nói chậm nhất, không phải bài ngắn nhất", () => {
  assert.equal(pickFirstLesson([L(1, "B1", 60, 150), L(2, "B1", 90, 100), L(3, "B1", 100, 200)], "B1").id, 2);
});

test("trình độ chỉ có 1 bài: xét thêm trình độ gần nhất", () => {
  const list = [L(303, "A1", 77, 131), L(296, "A2", 81, 117), L(55, "A2", 75, 108), L(9, "B1", 90, 60)];
  assert.equal(pickFirstLesson(list, "A1").id, 55);
});

test("đủ bài thì không lấn sang trình độ khác", () => {
  const list = [L(1, "A2", 80, 160), L(2, "A2", 80, 170), L(3, "A2", 80, 180), L(4, "A1", 80, 40)];
  assert.equal(pickFirstLesson(list, "A2").id, 1);
});

test("bỏ bài nháp, bài riêng, bài không chép được, bài quá dài", () => {
  const list = [L(1, "A1", 80, 10, { published: false }), L(2, "A1", 80, 10, { ownerId: 7 }), L(3, "A1", 80, 10, { dictation: false }), L(4, "A1", 900, 10), L(5, "A1", 80, 150)];
  assert.equal(pickFirstLesson(list, "A1").id, 5);
});

test("chỉ có bài dài: vẫn chọn được; không có bài nào: undefined", () => {
  assert.equal(pickFirstLesson([L(4, "B2", 900, 1500)], "A1").id, 4);
  assert.equal(pickFirstLesson([], "A1"), undefined);
});

test("bằng nhau hoặc thiếu số từ: kết quả ổn định theo id", () => {
  assert.equal(pickFirstLesson([L(8, "A1", 80, undefined), L(3, "A1", 80, undefined), L(5, "A1", 80, undefined)], "A1").id, 3);
});

test("bài đang khoá không gợi ý cho người mới", () => {
  assert.equal(pickFirstLesson([L(1, "B1", 80, 10, { access: "locked" }), L(2, "A1", 80, 150, { access: "open" })], "B1").id, 2);
});
