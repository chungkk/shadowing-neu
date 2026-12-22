// Test thứ tự bài trong tab Bài học của app. Chạy: npm run test:order
import assert from "node:assert/strict";
import test from "node:test";
import { studyOrder } from "../src/lib/lesson-order.ts";

const s = (percent, completed = false, recency = 0) => ({ percent, completed, recency });
const order = (o) => studyOrder(Object.keys(o), (k) => o[k]).join(" ");

test("đang dở → chưa học → học xong", () => {
  assert.equal(order({ xong: s(100), moi1: s(0), do: s(40), moi2: s(0) }), "do moi1 moi2 xong");
});

test("nhiều bài đang dở: mới học nhất đứng trước", () => {
  assert.equal(order({ cu: s(10, false, 5), vua: s(90, false, 1) }), "vua cu");
});

test("học lại từ đầu: chưa bắt đầu vẫn ở cuối, học dở thì lên đầu", () => {
  assert.equal(order({ xongRoi: s(0, true), moi: s(0), hocLai: s(20, true) }), "hocLai moi xongRoi");
});
