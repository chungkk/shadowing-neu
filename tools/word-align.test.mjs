// Test ghép mốc thời gian từng từ của Whisper (src/lib/word-align.ts). Chạy: npm run test:align
import assert from "node:assert/strict";
import test from "node:test";

const { alignSegments } = await import(new URL("../src/lib/word-align.ts", import.meta.url).href);
const w = (word, start, end) => ({ word, start, end });

test("từ đầu câu bắt đầu ngay trước segment + lặp lại trong câu (bài Der Tunnelblick)", () => {
  const [, s] = alignSegments(
    [
      { start: 8.16, end: 9.36, text: " Der Tunnelblick." },
      { start: 10.68, end: 14.6, text: " Dunkelheit. Nichts als Dunkelheit um einen herum." },
    ],
    [
      w("Der", 8.16, 8.4), w("Tunnelblick.", 8.4, 9.84), w("Dunkelheit.", 10.62, 12.06), w("Nichts", 12.06, 12.48),
      w("als", 12.48, 12.8), w("Dunkelheit", 12.8, 13.54), w("um", 13.54, 13.8), w("einen", 13.8, 14.16), w("herum.", 14.16, 15.08),
    ],
  );
  assert.deepEqual(s.words.map((x) => x[0]), [10.62, 12.06, 12.48, 12.8, 13.54, 13.8, 14.16]);
  assert.equal(s.start, 10.62);
  assert.equal(s.words.at(-1)[2], 14.6); // không kéo theo khoảng lặng sau câu
});

test("từ cuối câu trước giống từ đầu câu sau → không dùng lại từ của câu trước", () => {
  const out = alignSegments(
    [{ start: 0, end: 1, text: "Das ist gut." }, { start: 1.1, end: 2, text: "Gut so." }],
    [w("Das", 0, 0.3), w("ist", 0.3, 0.6), w("gut", 0.6, 1), w("Gut", 1.05, 1.5), w("so", 1.5, 2)],
  );
  assert.equal(out[1].words[0][0], 1.05);
});

test("từ viết khác nhau → lấy mốc của từ API nằm giữa; thời gian luôn tăng dần", () => {
  const [s] = alignSegments(
    [{ start: 0, end: 3, text: "Rund 20 Prozent sagen ja." }],
    [w("Rund", 0, 0.4), w("zwanzig", 0.7, 1.2), w("Prozent", 1.2, 1.8), w("sagen", 1.8, 2.3), w("ja", 2.3, 2.8)],
  );
  assert.equal(s.words[1][0], 0.7);
  assert.ok(s.words.every((x, i, a) => !i || x[0] >= a[i - 1][0]));
});

test("nhạc hiệu đầu bài: từ đầu bị kéo về 0:00 → chỉ giữ sát lúc đọc", () => {
  const [s] = alignSegments([{ start: 0, end: 5, text: "D.W. Deutsch" }], [w("D.W.", 0, 4.28), w("Deutsch", 4.28, 4.56)]);
  assert.ok(Math.abs(s.words[0][0] - 3.28) < 1e-9);
});
