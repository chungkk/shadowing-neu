// Test chọn câu luyện nói + đo nhịp nói. Chạy: npm run test:shadow
import assert from "node:assert/strict";
import test from "node:test";
import { pickShadow } from "../src/lib/shadow-pick.ts";
import { compareSpeech, missedWords, speechPassed } from "../src/lib/speech-check.ts";
import { paceOf, speechSpan } from "../src/lib/speech-time.ts";

const S = (i, sec = 4, words = 8) => ({ start: i * 10, end: i * 10 + sec, text: `${Array.from({ length: words }, (_, k) => `Wort${i}x${k}`).join(" ")}.` });
const lesson = (n, ...a) => Array.from({ length: n }, (_, i) => S(i, ...a));

test("bài dài: 5 câu khác nhau, rải đều, đúng thứ tự, lần nào cũng như nhau", () => {
  const segs = lesson(100);
  const p = pickShadow(segs);
  assert.equal(p.length, 5);
  p.forEach((i, k) => assert.equal(Math.floor(i / 20), k));
  assert.deepEqual(pickShadow(segs), p);
});

test("ưu tiên câu ⭐; câu khó lúc chép luôn được lấy, khó nhất trước", () => {
  const segs = lesson(50);
  assert.ok(pickShadow(segs, { starred: new Set([3]) }).includes(3));
  const p = pickShadow(segs, { hard: [13, 11, 12] });
  assert.equal(p.length, 5);
  assert.ok([11, 12, 13].every((i) => p.includes(i)));
  assert.deepEqual(pickShadow(segs, { hard: [9, 8, 7, 6, 5, 4] }), [5, 6, 7, 8, 9]);
});

test("luyện riêng 1 đoạn, tránh câu chưa chép khi còn câu khác", () => {
  const segs = lesson(40);
  const within = [10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
  assert.ok(pickShadow(segs, { within, hard: [2, 14] }).every((i) => within.includes(i)));
  const avoid = new Set(segs.map((_, i) => i).filter((i) => i > 5));
  assert.ok(pickShadow(segs, { avoid }).every((i) => i <= 5));
  assert.equal(pickShadow(segs, { avoid: new Set(segs.map((_, i) => i)) }).length, 5);
});

test("tránh mẩu câu cụt và dòng nhiều người nói", () => {
  const T = (i, text) => ({ start: i * 5, end: i * 5 + 4, text });
  const segs = [
    T(0, "das an unsere Breiten relativ gut angepasst ist und wächst."),
    T(1, "Aber die Qualitäten sind wirklich besser geworden."),
    T(2, "– Ich heiße Nico. – Hallo, Nico. – Hallo."),
    T(3, "Heute sprechen wir über das Wetter in Berlin."),
    T(4, "Und dann gehen wir alle zusammen in"),
    T(5, "Morgen fahre ich mit dem Zug nach Hause."),
  ];
  assert.deepEqual(pickShadow(segs, { n: 3 }), [1, 3, 5]);
});

test("bỏ câu quá dài / chỉ có ký hiệu khi còn câu vừa sức", () => {
  const segs = lesson(20);
  segs[2] = S(2, 14, 30);
  segs[6] = { start: 60, end: 64, text: "♪ ♪" };
  const p = pickShadow(segs, { starred: new Set([2, 6]) });
  assert.ok(!p.includes(2) && !p.includes(6));
});

test("bài ít câu, bài rỗng, câu lặp", () => {
  assert.deepEqual(pickShadow(lesson(3)), [0, 1, 2]);
  assert.deepEqual(pickShadow([]), []);
  assert.deepEqual(pickShadow([{ start: 0, end: 3, text: "♪" }]), []);
  const same = lesson(4).map((s) => ({ ...s, text: "Das ist ein sehr schöner Tag." }));
  assert.equal(pickShadow(same).length, 1);
});

test("5 câu khác: không trùng khi còn câu mới, thiếu thì dùng lại câu cũ nhất", () => {
  const segs = lesson(30);
  const a = pickShadow(segs);
  const b = pickShadow(segs, { exclude: a });
  assert.ok(b.every((i) => !a.includes(i)));
  assert.deepEqual(pickShadow(lesson(6), { exclude: [4, 0, 1, 2, 3] }), [0, 1, 2, 4, 5]);
});

const RATE = 16000;
const clip = (...parts) => {
  const out = [];
  for (const [ms, amp] of parts) for (let k = 0; k < (RATE * ms) / 1000; k++) out.push(amp * Math.sin(k * 0.2) + 0.0005 * Math.sin(k * 1.7));
  return Float32Array.from(out);
};

test("đo thời gian nói: bỏ khoảng lặng hai đầu, tính cả chỗ ngắt giữa câu", () => {
  const ms = speechSpan(clip([600, 0], [1000, 0.3], [400, 0], [1000, 0.3], [800, 0]), RATE);
  assert.ok(Math.abs(ms - 2400) <= 60, String(ms));
});

test("đo thời gian nói: im lặng, ồn đều, bị cắt đầu → không nhận xét", () => {
  assert.equal(speechSpan(clip([3000, 0]), RATE), null);
  assert.equal(speechSpan(clip([3000, 0.3]), RATE), null);
  assert.equal(speechSpan(clip([1500, 0.3], [1000, 0]), RATE), null);
});

test("nhịp nói", () => {
  assert.equal(paceOf(null, 3), null);
  assert.equal(paceOf(1000, 1), null);
  assert.equal(paceOf(1500, 3), "fast");
  assert.equal(paceOf(3000, 3), "match");
  assert.equal(paceOf(4800, 3), "slow");
  assert.equal(paceOf(6000, 3), "very-slow");
});

test("chấm nói: chữ số, viết tách / liền, rút gọn 's không bị trừ oan", () => {
  const score = (a, b) => compareSpeech(a, b).score;
  assert.equal(score("Das kostet zwanzig Euro.", "Das kostet 20 Euro."), 100);
  assert.equal(score("Ich bin einundzwanzig.", "Ich bin 21."), 100);
  assert.equal(score("Er ist 1990 geboren.", "Er ist neunzehnhundertneunzig geboren."), 100);
  assert.equal(score("Morgen wird's kalt.", "Morgen wird es kalt."), 100);
  assert.equal(score("Morgen wird es kalt.", "Morgen wird's kalt."), 100);
  assert.equal(score("Im Supermarkt ist es voll.", "Im Super Markt ist es voll."), 100);
  assert.equal(score("Das ist ein Haus.", "Das ist eine Maus."), 50);
});

test("thiếu từ phủ định thì không đạt dù đủ 80%", () => {
  const r = compareSpeech("Das ist nicht mein Hund.", "Das ist mein Hund");
  assert.equal(r.score, 80);
  assert.deepEqual(missedWords(r), ["nicht"]);
  assert.equal(speechPassed(r), false);
  assert.equal(speechPassed(compareSpeech("Das ist heute mein Hund.", "Das ist mein Hund")), true);
});
