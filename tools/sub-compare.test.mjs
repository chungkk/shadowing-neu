// Test đối chiếu Whisper với phụ đề khác (src/lib/sub-compare.ts). Chạy: npm run test:compare
// Các ca lấy từ bài thật (#455 PULS, tin DW, tagesschau).
import assert from "node:assert/strict";
import test from "node:test";

const { applyChoices, findConflicts, isCut, leaning, soundsLike, swapText, votes, withinLine } = await import(new URL("../src/lib/sub-compare.ts", import.meta.url).href);
/** Mỗi dòng 1 câu, 0,4 giây / từ, dòng cách nhau 1 giây */
const subs = (...lines) => {
  let t = 0;
  return lines.map((text) => {
    const words = text.split(" ").map((w, i) => [t + i * 0.4, w, t + i * 0.4 + 0.35]);
    const s = { start: t, end: words.at(-1)[2], text, words };
    t = s.end + 1;
    return s;
  });
};
const diff = (a, b) => findConflicts(subs(...a), subs(...b)).conflicts.map((c) => [c.heard.join(" "), c.alt.join(" ")]);

test("tìm đúng chỗ nghe khác nhau, kể cả khi số từ hai bên khác nhau", () => {
  assert.deepEqual(diff(["Wir fahren jetzt ins Lamprohr, um Werte zu kriegen."], ["Wir fahren jetzt ins Labor. Um Werte zu kriegen."]), [["Lamprohr,", "Labor."]]);
  assert.deepEqual(diff(["Peter, so schnell können sieben kommen."], ["Seht ihr, so schnell können sieben kommen."]), [["Peter,", "Seht ihr,"]]);
});

test("chỉ khác cách viết / nói gọn / tiếng đệm / số → không tính", () => {
  assert.deepEqual(diff(["Das Vitamin-D fehlt mir heute."], ["Das Vitamin D fehlt mir heute."]), []);
  assert.deepEqual(diff(["Ich habe zum Beispiel einen Test."], ["Ich hab z.B. 'n Test."]), []);
  assert.deepEqual(diff(["Es gibt es noch einmal hier."], ["Es gibt's noch einmal hier."]), []);
  assert.deepEqual(diff(["Das Transferin und das Eisen."], ["Das Transferin äh und das Eisen."]), []);
  assert.deepEqual(diff(["Das kostet 6,95 Euro im Laden."], ["Das kostet 5,95 Euro im Laden."]), []);
});

test("hai bản không cùng nội dung → độ khớp thấp", () => {
  const { match } = findConflicts(subs("Heute backen wir einen Kuchen mit Äpfeln."), subs("Guten Abend, hier ist das Erste Deutsche Fernsehen."));
  assert.ok(match < 0.6, String(match));
});

test("lượt nghe thứ hai giống bản kia → sửa; giống chữ cũ → giữ", () => {
  const a = subs("Dann fahren wir zu Doktor Kopf ins Lamprohr.", "Es ist nur ein kleiner Pixel, aber es brennt.", "Sollten alle drei teste in ähnliche Aussage ergeben.");
  const ref = subs("Dann fahren wir zu Doktor Kopp ins Labor.", "Es ist nur ein kleiner Piks, aber es brennt.", "Sollten alle drei Tests eine ähnliche Aussage ergeben.");
  const again = subs("Dann fahren wir zu Doktor Kopf ins Labor.", "Es ist nur ein kleiner Pikse, aber es brennt.", "Sollten alle drei teste eine ähnliche Aussage ergeben.");
  const { conflicts } = findConflicts(a, ref);
  const v = votes(a, conflicts, again);
  const out = applyChoices(a, [...v].map(([conflict, text]) => ({ conflict, text })));
  assert.deepEqual(out.map((s) => s.text), [
    "Dann fahren wir zu Doktor Kopf ins Labor.",
    "Es ist nur ein kleiner Piks, aber es brennt.",
    "Sollten alle drei Tests eine ähnliche Aussage ergeben.",
  ]);
});

test("hai lượt nghe khác nhau: lượt hai nghiêng về bản kia → được sửa; nghiêng về chữ cũ hoặc giống hệt chữ cũ → không", () => {
  const a = subs("... schön im Trag. Gibt es Ihre Postezahl?", "Hier ist die Muskelschokolade aus Biomilch.", "Das zeigt ein Test von Sanovo aus Berlin.");
  const ref = subs("Schönen guten Tag. Darf ich Ihre Postleitzahl wissen?", "Hier ist die Musso Schocola aus Biomilch.", "Das zeigt ein Test von Sanofi aus Berlin.");
  const again = subs("Schön in Krag, dürft ihr die Postanzahl wissen?", "Hier ist die Mousse-Schokolade aus Biomilch.", "Das zeigt ein Test von Sanovo aus Berlin.");
  const { conflicts } = findConflicts(a, ref);
  assert.equal(conflicts.length, 4);
  assert.equal(votes(a, conflicts, again).size, 0);
  const lean = leaning(a, conflicts, again);
  const out = applyChoices(a, conflicts.filter((c) => lean.has(c)).map((c) => ({ conflict: c, text: c.alt })));
  assert.deepEqual(out.map((s) => s.text), ["Schönen guten Tag. Darf ich Ihre Postleitzahl wissen?", a[1].text, a[2].text]);
});

test("thay chữ giữ dấu câu, chữ hoa đầu câu, giờ của dòng và words khớp text", () => {
  const a = subs("Das war gut. Peter, so schnell geht das.");
  const [c] = findConflicts(a, subs("Das war gut. seht ihr? so schnell geht das.")).conflicts;
  const [s] = applyChoices(a, [{ conflict: c, text: ["seht", "ihr?"] }]);
  assert.equal(s.text, "Das war gut. Seht ihr, so schnell geht das.");
  assert.equal(s.words.map((w) => w[1]).join(" "), s.text);
  assert.deepEqual([s.start, s.end], [a[0].start, a[0].end]);
  assert.ok(s.words.every((w, i) => w[2] >= w[0] && (!i || w[0] >= s.words[i - 1][0])));
  assert.equal(a[0].text, "Das war gut. Peter, so schnell geht das."); // không sửa bản gốc
});

test("chỗ khác nhau vắt qua hai dòng → giữ nguyên", () => {
  const a = subs("Wir sehen den blauen", "Elefant im Zoo heute.");
  const conflicts = findConflicts(a, subs("Wir sehen den grauen", "Elefanten im Zoo heute.")).conflicts;
  assert.deepEqual(applyChoices(a, conflicts.map((c) => ({ conflict: c, text: c.alt }))).map((s) => s.text), a.map((s) => s.text));
  assert.equal(withinLine(a, conflicts).size, 0);
});

test("chữ cụt và nghe na ná", () => {
  const c = (heard, alt) => ({ from: 0, to: heard.length, heard, alt, time: 0 });
  assert.equal(isCut(c(["Repr"], ["Repräsentantenhaus."])), true);
  assert.equal(isCut(c(["ein"], ["einen"])), false);
  assert.equal(soundsLike(c(["Volodymyr", "Zelensky"], ["Wolodymyr", "Selenskyj"])), true);
  assert.equal(soundsLike(c(["ausdrücklich"], ["sehr", "deutlich", "gesagt"])), false);
});

test("admin bấm dùng chữ của bản kia: đúng dòng theo giờ, chữ không còn thì báo", () => {
  const a = subs("Herr Kopf ist da.", "Herr Kopf geht jetzt.");
  assert.deepEqual(swapText(a, a[1].start + 0.4, "Kopf", "Kopp").map((s) => s.text), ["Herr Kopf ist da.", "Herr Kopp geht jetzt."]);
  assert.equal(swapText(a, 0, "Meier", "Kopp"), null);
});

test("video 3 giờ (~27.000 từ) so trong vài giây", () => {
  const long = Array.from({ length: 2700 }, (_, i) => `Satz ${i} hier kommt noch ein langer Text mit Wörtern.`);
  const t = Date.now();
  assert.ok(findConflicts(subs(...long), subs(...long)).match > 0.99);
  assert.ok(Date.now() - t < 5_000);
});
