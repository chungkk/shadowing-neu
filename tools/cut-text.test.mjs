// Test sửa đoạn Whisper bị cụt chữ (src/lib/cut-text.ts). Chạy: npm run test:align
import assert from "node:assert/strict";
import test from "node:test";

const { dropLoops, findCutRuns, heardSame, keepOldWords, keptRatio, replaceCutRun, restoreFromWords } = await import(new URL("../src/lib/cut-text.ts", import.meta.url).href);

/** Chữ → dòng phụ đề, mỗi từ 0,4 giây */
const seg = (start, text) => {
  const words = text.split(" ").map((w, i) => [+(start + i * 0.4).toFixed(2), w, +(start + i * 0.4 + 0.35).toFixed(2)]);
  return { start, end: words.at(-1)[2], text, words };
};
const cut = "Statt langj B und demokratische Grundwerte zu st setzt er auf enge Kontakte zu autorit Machthabern Auf";
const full = "Statt langjährige Bündnisse und demokratische Grundwerte zu stärken, setzt er auf enge Kontakte zu autoritären Machthabern. Auf";
const lesson = [seg(0, "Na, dann los!"), seg(2, "Es geht um Donald Trump."), seg(5, cut), seg(13, "dem Gipfel wurde das deutlich."), seg(16, "Ja, genau.")];

test("tìm đúng đoạn cụt; dòng ngắn không dấu câu và bài vốn không dấu câu thì bỏ qua", () => {
  assert.deepEqual(findCutRuns(lesson), [[2, 2]]);
  assert.deepEqual(findCutRuns([seg(0, "Ja, gut."), seg(2, "und dann kommt er"), seg(5, "nach Hause.")]), []);
  assert.deepEqual(findCutRuns([seg(0, "DW Deutsch lernen mit dem Thema"), seg(3, "Die schwierige Suche nach einem Endlager"), ...lesson.slice(3)]), []);
  assert.deepEqual(findCutRuns([seg(0, cut), seg(9, cut), seg(18, cut)]), []);
});

test("đoạn cụt nằm trên nhiều dòng liền nhau → gộp làm một", () => {
  const w = cut.split(" ");
  const s = [lesson[0], lesson[1], seg(5, w.slice(0, 8).join(" ")), seg(8.2, w.slice(8).join(" ")), lesson[3]];
  assert.deepEqual(findCutRuns(s), [[2, 3]]);
});

test("ghép bản nghe lại theo từ hai bên: không lặp, không mất chữ, giờ tăng dần", () => {
  const out = replaceCutRun(lesson, [2, 2], [seg(2.1, `Es geht um Donald Trump. ${full} dem Gipfel wurde das`)]);
  assert.equal(out.map((s) => s.text).join(" "), ["Na, dann los!", "Es geht um Donald Trump.", full, "dem Gipfel wurde das deutlich.", "Ja, genau."].join(" "));
  const t = out.flatMap((s) => s.words.map((w) => w[0]));
  assert.ok(t.every((x, i) => !i || x >= t[i - 1]));
  assert.deepEqual(findCutRuns(out), []);
});

test("bản nghe lại khác hẳn / vẫn cụt / rỗng → không thay", () => {
  assert.equal(replaceCutRun(lesson, [2, 2], [seg(4, "Kaufen Sie jetzt das neue Auto, nur heute mit zwanzig Prozent Rabatt bei Ihrem Händler in der Stadt, wirklich.")]), null);
  assert.equal(replaceCutRun(lesson, [2, 2], [seg(5, cut)]), null);
  assert.equal(replaceCutRun(lesson, [2, 2], []), null);
});

test("đoạn cụt ở đầu bài và cuối bài", () => {
  assert.equal(replaceCutRun([seg(0, cut), lesson[3]], [0, 0], [seg(0, `${full} dem Gipfel wurde`)])[0].text.slice(0, 17), "Statt langjährige");
  const end = replaceCutRun([lesson[1], seg(5, cut)], [1, 1], [seg(2, `Es geht um Donald Trump. ${full}`)]);
  assert.equal(end.at(-1).text, "Auf");
});

test("keptRatio: chữ cụt là phần còn lại của chữ đủ", () => {
  assert.equal(keptRatio(cut, full), 1);
  assert.ok(keptRatio(cut, "Guten Tag zusammen.") < 0.1);
});

test("câu đủ chữ nhưng tình cờ không có dấu câu / umlaut → nghe lại giống hệt, không coi là cụt", () => {
  const plain = "Und da ist auch Deutschland gefragt und deswegen machen wir das auch hier in Leipzig";
  const s = [lesson[0], seg(5, plain), lesson[4]];
  assert.equal(heardSame(s, [1, 1], [seg(4, `Na, dann los! ${plain} und versuchen`)]), true);
  assert.equal(heardSame(lesson, [2, 2], [seg(5, full)]), false);
  assert.deepEqual(findCutRuns([lesson[0], seg(2, "Wie bei der Lichterprozession ziehen heutzutage die Kinder beim Sankt-Martins-Zug mit Laternen"), lesson[4]]), []);
});

test("bản nghe lại nghe sai từ không cụt → giữ từ cũ, vẫn lấy dấu câu và chữ có umlaut của bản mới", () => {
  const join = (old, now) => keepOldWords(old, seg(0, now).words).map((w) => w[1]).join(" ");
  assert.equal(join("wenn ich alleine bin und Barbara nicht f mich kocht", "wenn ich alleine bin und Barber, nicht für mich kocht."), "wenn ich alleine bin und Barbara, nicht für mich kocht.");
  assert.equal(join("Uhr morgens und habe meine Kollegen abgeholt", "Uhr morgens und dann hat mein Kollegen abgeholt."), "Uhr morgens und habe meine Kollegen abgeholt.");
  assert.equal(join("eines gearteten Stockholm gibt und", "eines gearteten Stockholmsyndroms gibt und"), "eines gearteten Stockholmsyndroms gibt und");
  assert.equal(join("in einer Situation als als", "in einer Situation als Angestellter."), "in einer Situation als Angestellter.");
  assert.equal(join("in den Bauchfragen sehr gut", "in den Bauch fragen, sehr gut"), "in den Bauch fragen, sehr gut");
  assert.equal(join("Die M dazu hat er", "Die Möglichkeit dazu hat er"), "Die Möglichkeit dazu hat er");
  assert.equal(join("der US unter seiner F ver hat", "der US-Außenpolitik unter seiner Führung verändert hat."), "der US-Außenpolitik unter seiner Führung verändert hat.");
});

const raw = (start, text) => text.split(" ").map((word, i) => ({ word, start: start + i * 0.4, end: start + i * 0.4 + 0.35 }));

test("dòng cụt chữ → lấy lại từ danh sách từng từ của Groq (video xNQFX-wAuuc)", () => {
  const words = [...raw(117.5, "Entschuldigung, Sie müssen sich erst anstellen."), ...raw(121.4, "Ah, danke."), ...raw(124, "Doch, doch. Aber weißt du, der Nächste über")];
  const segs = [
    { start: 90, end: 119.9, text: " Entschuldigung Sie m sich erst anstellen" },
    { start: 121.4, end: 122.9, text: "Ah, danke." },
    { start: 124, end: 128, text: "Doch doch Aber wei du der N" },
  ];
  assert.deepEqual(restoreFromWords(segs, words).map((s) => s.text), ["Entschuldigung, Sie müssen sich erst anstellen.", "Ah, danke.", "Doch, doch. Aber weißt du, der Nächste über"]);
});

test("dòng không khớp chính xác với danh sách từ → để nguyên", () => {
  const segs = [{ start: 0, end: 3, text: "Ich gehe heute nach Hause" }];
  assert.deepEqual(restoreFromWords(segs, raw(0, "Ich ging gestern nach Hause.")), segs);
});

test("dropLoops: bỏ chuỗi lặp trên nền nhạc, giữ câu thật và người nói lặp thật", () => {
  const t = (...xs) => dropLoops(xs.map((text) => ({ text }))).map((s) => s.text);
  assert.deepEqual(t("Bis dann.", "Die", "Die Die Die Die Die Die Die Entschuldigung, Sie müssen", "Ah, danke."), ["Bis dann.", "Entschuldigung, Sie müssen", "Ah, danke."]);
  assert.deepEqual(t("Die Die Die Die Die"), []);
  assert.deepEqual(t("Na ja, also in ganz ganz ganz ganz ganz seltenen Fällen"), ["Na ja, also in ganz seltenen Fällen"]);
  const real = ["Nein, nein, nein, nein, nein!", "Ja ja ja", "Die"];
  assert.deepEqual(t(...real), real);
});

test("chỗ nối chép lặp (hết câu rồi viết thường) → nghe lại; viết tắt thì không", () => {
  const seam = "Doch, doch. gefunden doch doch ich hatte arbeit aber weißt du";
  assert.deepEqual(findCutRuns([lesson[0], seg(2, seam), lesson[4]]), [[1, 1]]);
  assert.deepEqual(findCutRuns([lesson[0], seg(2, "Das kostet ca. zehn Euro bzw. elf, sagt Dr. med. Klein."), lesson[4]]), []);
});
