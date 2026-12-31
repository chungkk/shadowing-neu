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

// ---- Canh cuối từ, kẹp từ dài, cắt khúc ở khoảng lặng (2026-12-22, đo bằng scripts/eval-timing.mts) ----
const wa = await import(new URL("../src/lib/word-align.ts", import.meta.url).href);

test("từ cuối trước khoảng lặng bị kéo qua khoảng lặng → cắt cuối từ về lúc hết tiếng", () => {
  const segs = [
    { start: 10, end: 16.72, text: "Ich habe.", words: [[10, "Ich", 10.4], [10.6, "habe.", 16.72]] },
    { start: 16.8, end: 18, text: "Gut.", words: [[16.8, "Gut.", 17.5]] },
  ];
  const out = wa.snapToSilences(segs, [[11.2, 16.75]]);
  assert.equal(out[0].words[1][2], 11.28);
  assert.equal(out[0].end, 11.28);
});

test("khoảng lặng ngắn (< 0,3 s) không cắt cuối từ", () => {
  const segs = [{ start: 0, end: 2, text: "Hallo Welt", words: [[0, "Hallo", 0.9], [1.2, "Welt", 2]] }];
  const out = wa.snapToSilences(segs, [[0.75, 1.0]]);
  assert.equal(out[0].words[0][2], 0.9);
});

test("clampLongWords: giữ phía sát lời nói kế bên", () => {
  const segs = [
    { start: 0, end: 8, text: "Ja habe", words: [[0, "Ja", 0.3], [0.35, "habe", 6.5]] },
    { start: 20, end: 26, text: "Ich bin", words: [[20, "Ich", 25], [25.05, "bin", 25.4]] },
  ];
  const out = wa.clampLongWords(segs);
  assert.equal(out[0].words[1][0], 0.35);
  assert.ok(out[0].words[1][2] < 2); // cắt cuối (trống phía sau dài hơn)
  assert.ok(out[1].words[0][0] > 23); // từ đầu sau nhạc: giữ cuối, dời đầu
  assert.equal(out[1].start, out[1].words[0][0]);
});

test("planChunksAtSilences: cắt ở khoảng lặng dài gần điểm chia, mọi khúc ≤ maxSec", () => {
  const plan = wa.planChunksAtSilences(4138, 1500, [[1370, 1370.2], [1381, 1382.4], [1395, 1395.5], [2760, 2761]]);
  assert.ok(plan.every((c) => c.length <= 1500));
  assert.equal(plan.length, 3);
  assert.equal(plan[1].start, 1381.7);
  assert.equal(plan[2].start, 2760.5);
  assert.equal(Math.round(plan.reduce((n, c) => n + c.length, 0)), 4138);
});

test("planChunksAtSilences: không có khoảng lặng → chia đều, ngắn → 1 khúc", () => {
  assert.deepEqual(wa.planChunksAtSilences(900, 1500, []), [{ start: 0, length: 900 }]);
  const plan = wa.planChunksAtSilences(3000, 1500, []);
  assert.ok(plan.every((c) => c.length <= 1500));
});

test("tokenize: Whisper giữ mốc đầu từ, đệm cuối câu; YouTube dời sớm; playFrom phát sớm nhưng không lấn câu trước", async () => {
  const { tokenize, playFrom } = await import(new URL("../src/lib/subtitles.ts", import.meta.url).href);
  const wh = (start, w, end) => ({ start, end, text: w, words: [[start, w, end]] });
  // Từ cuối dòng vẫn được đệm 0,25 s (trước đây bị chặn ở s.end → cụt âm cuối), dòng cuối bài cũng vậy
  const [a, b] = tokenize([wh(1, "Hallo", 1.5), wh(3, "Welt", 3.5)]);
  assert.deepEqual([a.t, a.end, b.t, b.end], [1, 1.75, 3, 3.75]);
  // …nhưng không chạm từ đầu dòng sau
  assert.ok(Math.abs(tokenize([wh(1, "Hallo", 1.5), wh(1.6, "Welt", 2)])[0].end - 1.54) < 1e-9);
  // Từ cuối thiếu mốc hết từ → lấy cuối dòng, không thành vô hạn
  assert.equal(tokenize([{ start: 1, end: 2, text: "Hallo Welt", words: [[1, "Hallo", 1.4], [1.5, "Welt"]] }])[1].end, 2);
  // Phụ đề YouTube (không có mốc hết từ): cả dòng sớm 0,05 s, không âm
  const [y] = tokenize([{ start: 1, end: 2, text: "Hallo", words: [[1, "Hallo"]] }]);
  assert.deepEqual([y.t, y.end], [0.95, 1.95]);
  assert.equal(tokenize([{ start: 0, end: 1, text: "Hallo", words: [[0, "Hallo"]] }])[0].t, 0);
  assert.equal(playFrom([{ start: 0, end: 1 }, { start: 1.05, end: 2 }], 1), 1);
  assert.equal(playFrom([{ start: 0, end: 1 }, { start: 3, end: 4 }], 1), 2.9);
});

const { alignInput, applyAlignment, mergeIntoSentences } = await import(new URL("../src/lib/subtitles.ts", import.meta.url).href);

test("canh chữ theo audio: gửi đủ từ, ghép lại giữ nguyên chữ + dòng, có mốc hết từ", () => {
  const segs = [
    { start: 1, end: 3, text: "Guten Tag.", words: [[1, "Guten"], [2, "Tag."]] },
    { start: 3, end: 6, text: "Wie geht es?", turn: true }, // phụ đề kênh: không có giờ từng từ
  ];
  const { words, breaks } = alignInput(segs);
  assert.deepEqual(words.map((x) => x[1]), ["Guten", "Tag.", "Wie", "geht", "es?"]);
  assert.deepEqual(breaks, [0, 2]);
  assert.ok(words.every((x) => x[2] === null));
  const out = applyAlignment(segs, [[1.2, 1.5], [1.6, 2], [3.3, 3.5], [3.5, 3.8], [3.8, 4.1]], -0.1);
  assert.deepEqual(out.map((s) => s.text), segs.map((s) => s.text));
  assert.equal(out[1].turn, true);
  assert.deepEqual(out[1].words, [[3.2, "Wie", 3.4], [3.4, "geht", 3.7], [3.7, "es?", 4]]);
  assert.equal(out[0].start, 1.1);
  assert.equal(out[1].end, 4);
  assert.ok(mergeIntoSentences(out).at(-1).end < 4.3); // dừng khi dứt lời, không kéo tới 6 s
});

test("canh chữ theo audio: số từ lệch → báo lỗi, không ghi bậy", () => {
  const segs = [{ start: 0, end: 2, text: "Ja genau." }];
  assert.throws(() => applyAlignment(segs, [[0, 1]]));
  assert.throws(() => applyAlignment(segs, [[0, 1], [1, 2], [2, 3]]));
});

const { relaxCrushed, sentenceMap } = await import(new URL("../src/lib/subtitles.ts", import.meta.url).href);
const rate = (words, t) => words.join(" ").length / (t.at(-1)[1] - t[0][0]);

test("câu bị dồn: lấy lại giờ cũ nếu vừa chỗ trống, không thì rải ra trước từ kế tiếp", () => {
  const words = ["Hallo", "Mein", "Licht", "geht", "aus,", "wir", "gehen", "Weiter"];
  const crushed = [[0, 1], [9.6, 9.65], [9.65, 9.7], [9.7, 9.75], [9.75, 9.8], [9.8, 9.85], [9.85, 9.9], [10, 11]];
  const old = [[0, 1], [4, 4.3], [4.3, 4.8], [4.8, 5.2], [5.2, 5.6], [5.6, 5.9], [5.9, 6.4], [10, 11]];
  const back = relaxCrushed(words, crushed, old);
  assert.deepEqual(back.slice(1, 7), old.slice(1, 7));
  assert.deepEqual([back[0], back[7]], [[0, 1], [10, 11]]);
  // giờ cũ nằm ngoài chỗ trống → rải đều, đúng thứ tự, không đè từ bên cạnh
  const far = relaxCrushed(words, crushed, old.map(([a, b]) => [a + 50, b + 50]));
  assert.ok(rate(words.slice(1, 7), far.slice(1, 7)) < 20);
  far.forEach(([a, b], i) => assert.ok(b >= a && (!i || a >= far[i - 1][0])));
  assert.ok(far[1][0] >= 1 && far[6][1] <= 10.001);
  // nói nhanh nhưng bình thường → không đụng
  const fine = words.map((_, i) => [i * 0.25, i * 0.25 + 0.2]);
  assert.deepEqual(relaxCrushed(words, fine, old), fine);
});

test("chỗ ngắt câu đổi sau khi canh → số câu cũ trỏ sang câu mới chứa nó; chữ khác → null", () => {
  const seg = (start, end, text) => ({ start, end, text });
  const before = [seg(0, 3, "Heute gehen wir alle"), seg(3, 6, "in den schönen Park."), seg(6, 9, "Danach essen wir Kuchen.")];
  const after = [seg(0, 3, "Heute gehen wir alle"), seg(8, 11, "in den schönen Park."), seg(11, 14, "Danach essen wir Kuchen.")];
  const m = sentenceMap(before, after);
  assert.equal(m.total, 3);
  assert.equal(m.same, false);
  assert.deepEqual([0, 1].map(m.to), [0, 2]);
  assert.equal(sentenceMap(before, before).same, true);
  assert.equal(sentenceMap(before, [seg(0, 3, "Ganz anders.")]), null);
});

test("câu 17–20 từ vừa 8 giây để nguyên; số câu cũ (ngưỡng 16) đổi được sang số câu mới", () => {
  const words = "Es gibt immer wieder Momente im Leben, in denen sich der eigene Blick auf die Welt völlig verändert.".split(" ");
  const line = (at, sec) => ({ start: at, end: at + sec, text: words.join(" ") });
  const segs = [line(0, 5), line(5, 9)];
  assert.equal(mergeIntoSentences(segs, 16).length, 4);
  assert.equal(mergeIntoSentences(segs).length, 3); // câu sau dài 9 giây → vẫn tách
  const m = sentenceMap(segs, segs, 16);
  assert.deepEqual([0, 1, 2, 3].map(m.to), [0, 0, 1, 2]);
  assert.deepEqual([0, 1, 2].map(m.from), [[0, 1], [2], [3]]);
});

test("findSuspects: câu ngắn sát khoảng trống dài / câu đơn độc giữa nhạc; câu trong hội thoại liền thì không", () => {
  const s = (start, end, text) => ({ start, end, text });
  const segs = [s(5, 8, "Das ist ein ganz normaler Satz im Gespräch."), s(8.2, 9, "Danke."), s(9.2, 10, "Bitte."), s(30, 31, "Vielen Dank."), s(50, 53, "Vertrauen Sie auf die Kraft der Musik."), s(70, 74, "So, jetzt geht es weiter mit dem Unterricht.")];
  assert.deepEqual(wa.findSuspects(segs, 75), [2, 3, 4]);
});

test("dropPastEnd: bỏ câu nằm sau khi audio đã hết; không biết thời lượng thì giữ", () => {
  const segs = [
    { start: 100, end: 108, text: "Dann wird er es schon irgendwie schaffen." },
    { start: 137.3, end: 138, text: "Vielen Dank." },
  ];
  assert.deepEqual(wa.dropPastEnd(segs, 109.1), segs.slice(0, 1));
  assert.deepEqual(wa.dropPastEnd(segs, 0), segs);
});

test("giữ đúng từng dòng SRT: không tách ở chỗ ngừng, không ghép câu ngắn, canh giờ xong vẫn giữ", () => {
  const segs = [
    { start: 0.26, end: 5.92, text: "Ich heiße Nevin.", words: [[0.26, "Ich", 0.5], [0.5, "heiße", 1], [5.3, "Nevin.", 5.92]] },
    { start: 9.88, end: 10.52, text: "Kenn ich Sie?", words: [[9.88, "Kenn", 10], [10, "ich", 10.2], [10.2, "Sie?", 10.52]] },
    { start: 11, end: 13.64, text: "Nein, ich bin neu hier." }, // dòng admin sửa: không còn giờ từng từ
  ];
  const lines = segs.map((s) => ({ ...s, line: true }));
  const texts = segs.map((s) => s.text);
  assert.notDeepEqual(mergeIntoSentences(segs).map((s) => s.text), texts);
  const out = mergeIntoSentences(lines);
  assert.deepEqual(out.map((s) => s.text), texts);
  assert.equal(out[0].start, 0.26);
  assert.ok(out[1].end <= out[2].start);
  const times = alignInput(lines).words.map(([t]) => [t, t + 0.2]);
  assert.deepEqual(mergeIntoSentences(applyAlignment(lines, times)).map((s) => s.text), texts);
});

test("clipSpan: nghe riêng một câu không lẫn tiếng câu kế bên", async () => {
  const { clipSpan } = await import(new URL("../src/lib/subtitles.ts", import.meta.url).href);
  const near = (a, from, until) => assert.deepEqual([a.from, a.until].map((x) => Math.round(x * 1000) / 1000), [from, until]);
  // Bài 720, câu 256–258: câu sau bắt đầu 0,06 giây sau khi hết câu
  const s = [{ start: 1231.7, end: 1235.66 }, { start: 1235.91, end: 1240.45 }, { start: 1240.51, end: 1243.2 }];
  near(clipSpan(s, 1, 1, true), 1235.81, 1240.45);
  near(clipSpan(s, 1), 1235.66, 1240.51); // kho câu: đệm bị chặn ở câu trước / câu sau
  near(clipSpan(s, 0, 1), 1231.45, 1240.51); // ghép cả nửa sau
  near(clipSpan(s, 2), 1240.45, 1243.65); // câu cuối: đệm đủ
  near(clipSpan([{ start: 0.1, end: 2 }, { start: 1.8, end: 3 }], 0), 0, 2); // phụ đề chồng giờ → không cắt câu
});
