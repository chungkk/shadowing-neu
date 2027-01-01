// Test thứ tự bài trong tab Bài học của app. Chạy: npm run test:order
import assert from "node:assert/strict";
import test from "node:test";
import { libraryOrder, studyOrder } from "../src/lib/lesson-order.ts";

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

test("thư viện: đang học → bài mới thêm → học xong", () => {
  const b = (o) => ({ started: false, finished: false, recency: 0, addedAt: 0, ...o });
  const o = {
    xongCu: b({ started: true, finished: true, recency: 4 }),
    themCu: b({ addedAt: 10 }),
    hocCu: b({ started: true, recency: 3, addedAt: 99 }),
    themMoi: b({ addedAt: 20 }),
    vuaHoc: b({ started: true, recency: 0 }),
    vuaXong: b({ started: true, finished: true, recency: 1 }),
  };
  assert.equal(libraryOrder(Object.keys(o), (k) => o[k]).join(" "), "vuaHoc hocCu themMoi themCu vuaXong xongCu");
});
