// Test ghép mốc thời gian từng từ của Whisper (src/lib/word-align.ts). Chạy: npm run test:align
import assert from "node:assert/strict";
import test from "node:test";

const { alignSegments, findGaps, insertGap, parseSilences, snapToSilences } = await import(new URL("../src/lib/word-align.ts", import.meta.url).href);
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

test("canh từ đầu câu theo khoảng lặng: báo sớm, báo trễ, và không đụng từ ở giữa tiếng nói", () => {
  const silences = parseSilences("silence_start: 1.0\nsilence_end: 1.8 | silence_duration: 0.8\nsilence_start: 3.0\nsilence_end: 3.5 | x");
  assert.deepEqual(silences, [[1, 1.8], [3, 3.5]]);
  const [a, b, c] = snapToSilences(
    [
      { start: 0, end: 1, text: "Ja.", words: [[0.2, "Ja.", 1]] },
      { start: 1, end: 3, text: "Dann geht", words: [[1.1, "Dann", 2.1], [2.1, "geht", 3]] },
      { start: 3.8, end: 5, text: "Es kommt", words: [[3.8, "Es", 4], [4, "kommt", 5]] },
    ],
    silences,
  );
  assert.equal(a.start, 0.2);
  assert.equal(b.start, 1.75);
  assert.equal(b.words[1][0], 2.1);
  assert.equal(c.start, 3.45);
});

test("canh theo khoảng lặng không làm từ nhảy qua từ kế tiếp khi Whisper trả 2 từ chồng giờ", () => {
  const [s] = snapToSilences([{ start: 1, end: 3, text: "mit einem", words: [[1.1, "mit", 2], [1.2, "einem", 3]] }], [[1, 1.6]]);
  assert.ok(s.words[0][0] <= s.words[1][0]);
});

test("findGaps: đoạn có tiếng mà không có chữ (bài Die Baumschule); khoảng lặng thật và nhạc hiệu ngắn thì bỏ qua", () => {
  const segs = [
    { start: 0, end: 9, text: "Wort der Woche.", words: [[3.4, "Wort", 4], [4, "der", 5], [5, "Woche.", 6.8]] },
    { start: 30, end: 35, text: "Nur stehen", words: [[30, "Nur", 31], [31, "stehen", 35]] },
    { start: 50, end: 52, text: "Ende." },
  ];
  assert.deepEqual(findGaps(segs, [[6.8, 8], [35.2, 49.8]], 55), [[6.8, 30]]);
});

test("insertGap: ghép đúng chỗ, bỏ câu bịa ngắn", () => {
  const segs = [{ start: 0, end: 9, text: "A" }, { start: 30, end: 35, text: "B" }];
  const found = [{ start: 8.5, end: 10, text: "Die Baumschule." }, { start: 10.5, end: 31, text: "Eine Schule der Art." }];
  const r = insertGap(segs, [6.8, 30], found);
  assert.deepEqual(r.map((s) => s.text), ["A", "Die Baumschule.", "Eine Schule der Art.", "B"]);
  assert.ok(r.every((s, i) => !i || r[i - 1].end <= s.start));
  assert.equal(insertGap(segs, [6.8, 30], [{ start: 10, end: 11, text: "Vielen Dank." }]), segs);
});
