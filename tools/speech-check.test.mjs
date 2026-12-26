// Test chấm nói. Chạy: npm run test:speech
import assert from "node:assert/strict";
import test from "node:test";
import { compareSpeech, missedWords, speechPassed } from "../src/lib/speech-check.ts";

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
