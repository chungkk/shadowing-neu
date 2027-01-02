// src/lib/lid/image-sizes.json = kích thước ảnh câu hỏi LiD, để màn câu hỏi chừa sẵn chỗ (ảnh tới không đẩy đáp án xuống).
// Kiểm: node --test tools/lid-images.test.mjs · Thêm / thay ảnh thì sinh lại: UPDATE=1 node --test tools/lid-images.test.mjs
import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import test from "node:test";
import sharp from "sharp";

const OUT = new URL("../src/lib/lid/image-sizes.json", import.meta.url);
const DIR = new URL("../public/lid/", import.meta.url);

test("mọi ảnh câu hỏi LiD đều có kích thước đúng", async () => {
  const files = readdirSync(DIR).filter((f) => /^q.+\.jpe?g$/.test(f)).sort();
  const sizes = {};
  for (const f of files) {
    const { width, height } = await sharp(readFileSync(new URL(f, DIR))).metadata();
    sizes[`/lid/${f}`] = [width, height];
  }
  if (process.env.UPDATE) writeFileSync(OUT, JSON.stringify(sizes, null, 1).replace(/\[\s+(\d+),\s+(\d+)\s+\]/g, "[$1, $2]") + "\n");
  assert.deepEqual(JSON.parse(readFileSync(OUT, "utf8")), sizes);
});
