// Test nhận dạng từ tiếng Đức đã chia trong lời thoại (src/lib/german-forms.ts). Chạy: npm run test:forms
import assert from "node:assert/strict";
import test from "node:test";

const { cleanLemma, formsOf, matchForms, splitQuery, splitVerb, tokenizeDe, undoTelex } = await import(new URL("../src/lib/german-forms.ts", import.meta.url).href);

/** Các phần tìm được trong câu: "tauchen … auf" → ["tauchen auf"] */
const find = (word, text, opts = { strict: true }) => {
  const toks = tokenizeDe(text);
  return matchForms(toks, formsOf(word, opts)).map((h) => h.parts.map((p) => toks[p].w).join(" "));
};

test("động từ tách: viết liền, phân từ, zu ở giữa", () => {
  assert.deepEqual(find("auftauchen", "Wenn er plötzlich auftaucht, erschrecken alle."), ["auftaucht"]);
  assert.deepEqual(find("auftauchen", "Er ist wieder aufgetaucht."), ["aufgetaucht"]);
  assert.deepEqual(find("auftauchen", "Er scheint nie aufzutauchen."), ["aufzutauchen"]);
});

test("động từ tách: tiền tố ở cuối mệnh đề", () => {
  assert.deepEqual(find("auftauchen", "Und manchmal tauchen neue Fundstücke auf, die alles verändern."), ["tauchen auf"]);
  assert.deepEqual(find("auftauchen", "Dort tauchen die ersten Dinosaurier auf und dann geht es weiter."), ["tauchen auf"]);
  assert.deepEqual(find("anfangen", "Es fängt gleich an."), ["fängt an"]);
});

test("tiền tố là giới từ → không phải động từ tách", () => {
  assert.deepEqual(find("aufstehen", "Er steht auf der Straße."), []);
  assert.deepEqual(find("ankommen", "Er kommt an einem Haus vorbei."), []);
});

test("động từ gốc: bỏ câu có tiền tố tách (từ khác)", () => {
  assert.deepEqual(find("stehen", "Er steht um sechs Uhr auf."), []);
  assert.deepEqual(find("stehen", "Er steht auf der Straße."), ["steht"]);
});

test("bất quy tắc, kể cả có tiền tố không tách", () => {
  assert.deepEqual(find("gehen", "Sie ging nach Hause."), ["ging"]);
  assert.deepEqual(find("verstehen", "Ich habe das nicht verstanden."), ["verstanden"]);
  assert.deepEqual(find("nehmen", "Nimmst du das? Nimm es!"), ["Nimmst", "Nimm"]);
  assert.deepEqual(find("sein", "Ich bin hier und sein Bruder war da.").includes("bin"), true);
});

test("gốc động từ trùng danh từ ở đầu câu", () => {
  assert.deepEqual(find("anfangen", "Anfang September war das anders."), []);
  assert.deepEqual(find("schlafen", "Schlaf ist wichtig."), []);
});

test("hoa / thường phân biệt danh từ và động từ", () => {
  assert.deepEqual(find("Wagen", "Der Wagen steht da, wir wagen es."), ["Wagen"]);
  assert.deepEqual(find("wagen", "Der Wagen steht da, wir wagen es."), ["wagen"]);
  assert.deepEqual(find("haus", "Zwei Häuser.", {}), ["Häuser"]); // người dùng gõ thường
});

test("động từ meinen không khớp đại từ meine", () => {
  assert.deepEqual(find("meinen", "Ich meine es ernst, meint meine Mutter."), ["meint"]);
});

test("tính từ: đuôi biến cách, so sánh", () => {
  assert.deepEqual(find("groß", "Ein großer Hund, der größte, ist größer."), ["großer", "größte", "größer"]);
  assert.deepEqual(find("teuer", "Das ist eine teure Maschine."), ["teure"]);
});

test("tách động từ + dọn dạng từ điển", () => {
  assert.deepEqual(splitVerb("herausfinden"), { particle: "heraus", base: "finden" });
  assert.equal(splitVerb("wiederholen"), null);
  assert.equal(splitVerb("überlegen"), null);
  assert.deepEqual(splitQuery("taucht auf"), { verb: "taucht", particle: "auf" });
  assert.deepEqual(cleanLemma("sich verabschieden (von)"), { word: "verabschieden", article: false });
  assert.deepEqual(cleanLemma("die Aussprache"), { word: "Aussprache", article: true });
});

test("gõ khi đang bật Telex: khôi phục phím dấu", () => {
  assert.ok(undoTelex("àutaucht").includes("auftaucht"));
  assert.ok(undoTelex("lẹen").length > 0);
  assert.ok(undoTelex("mêr").includes("meer"));
  assert.deepEqual(undoTelex("schön"), []);
  assert.deepEqual(undoTelex("Häuser"), []);
});
