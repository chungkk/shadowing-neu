// Test đối chiếu Whisper với phụ đề khác (src/lib/sub-compare.ts). Chạy: npm run test:compare
// Các ca lấy từ bài thật (#455 PULS, tin DW, tagesschau).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";

// ear-vote / polish-core import nhau không ghi đuôi .ts
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("./") && !/\.[mc]?[tj]s$/.test(spec)) {
      const u = new URL(`${spec}.ts`, ctx.parentURL);
      if (existsSync(fileURLToPath(u))) return next(u.href, ctx);
    }
    return next(spec, ctx);
  },
});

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

// ---- Nhiều tai bỏ phiếu + trọng tài (ear-vote.ts, polish-core.ts). Ca thật từ #464, #469, #470 ----
const { polishText, dropsWords } = await import(new URL("../src/lib/polish-core.ts", import.meta.url).href);
const ear = (name, ...lines) => ({ name, segs: subs(...lines) });
/** Trọng tài chọn phương án có chữ này; null = không hỏi được */
const judge = (want) => async (items) => items.map((q) => (want === null ? null : q.options.findIndex((o) => o.includes(want)) + 1));
const textOf = (r) => r.segments.map((s) => s.text).join(" | ");

test("hai tai nghe giống nhau và trọng tài đồng ý → sửa; giữ dấu câu, giờ, tên riêng theo tiêu đề", async () => {
  const base = subs("Das Haus ist komplett entkehrt.", "Wir sind in Meer rum heute.");
  const ears = [ear("whisper", "Das Haus ist komplett entkernt.", "Wir sind in Mehrum heute."), ear("nano", "Das Haus ist komplett entkernt.", "Wir sind in mehrum heute."), ear("gemini", "Das Haus ist komplett entkehrt.", "Wir sind in Mehrum heute.")];
  const r = await polishText(base, ears.slice(0, 2), { judge: judge("ntkernt"), about: "Sprengung in Mehrum" });
  assert.equal(r.segments[0].text, "Das Haus ist komplett entkernt.");
  assert.equal(r.segments[0].start, base[0].start);
  const all = await polishText(base, ears, { judge: judge("ehrum"), about: "Sprengung in Mehrum" });
  assert.equal(all.segments[1].text, "Wir sind in Mehrum heute.");
});

test("hai tai cùng nghe sai mà trọng tài không đồng ý (hoặc không hỏi được) → chỉ báo", async () => {
  const base = subs("Noch eine Chemo möchte ich nicht.");
  const ears = [ear("whisper", "Noch eine Schämung möchte ich nicht."), ear("nano", "Noch eine Schämung möchte ich nicht.")];
  for (const j of [judge("Chemo"), judge(null), undefined]) {
    const r = await polishText(base, ears, { judge: j });
    assert.equal(textOf(r), "Noch eine Chemo möchte ich nicht.");
    assert.equal(r.doubts.length, 1);
  }
});

test("một tai nghe khác, tai kia nghe như bài → giữ, không báo", async () => {
  const r = await polishText(subs("Ich habe zwei Katzen daheim."), [ear("whisper", "Ich habe drei Tatzen daheim."), ear("nano", "Ich habe zwei Katzen daheim.")], { judge: judge("Tatzen") });
  assert.equal(textOf(r), "Ich habe zwei Katzen daheim.");
  assert.equal(r.doubts.length, 0);
});

test("chữ bài thiếu được thêm vào; chữ của bài không tự bị xoá", async () => {
  const add = await polishText(subs("Da muss man noch gucken."), [ear("whisper", "Da muss man noch mal gucken."), ear("nano", "Da muss man noch mal gucken.")], { judge: judge("mal") });
  assert.equal(textOf(add), "Da muss man noch mal gucken.");
  const cut = await polishText(subs("Er hat zugeschlagen Alter wirklich heute."), [ear("whisper", "Er hat zugeschlagen wirklich heute."), ear("nano", "Er hat zugeschlagen wirklich heute.")], { judge: judge("") });
  assert.equal(textOf(cut), "Er hat zugeschlagen Alter wirklich heute.");
  assert.ok(dropsWords(["Taman.", "Ist", "okay"], ["Das"]));
  assert.ok(!dropsWords(["Meer", "rum"], ["Mehrum"]));
});

test("chỗ sai vắt qua hai dòng → chia chữ mới về đúng dòng", async () => {
  const r = await polishText(subs("Wir fahren zum Schwer", "iner See hinaus jetzt."), [ear("whisper", "Wir fahren zum Schweriner Pinnower See hinaus jetzt."), ear("nano", "Wir fahren zum Schweriner Pinnower See hinaus jetzt.")], { judge: judge("Pinnower") });
  assert.equal(r.segments.length, 2);
  assert.equal(textOf(r).replace(" | ", " "), "Wir fahren zum Schweriner Pinnower See hinaus jetzt.");
});

test("phụ đề người làm và dòng admin đã sửa: không đổi chữ, chỉ báo", async () => {
  const base = subs("Das Haus ist komplett entkehrt.");
  const ears = [ear("whisper", "Das Haus ist komplett entkernt."), ear("nano", "Das Haus ist komplett entkernt.")];
  for (const opt of [{ readOnly: true }, { locked: () => true }]) {
    const r = await polishText(base, ears, { judge: judge("entkernt"), ...opt });
    assert.equal(textOf(r), "Das Haus ist komplett entkehrt.");
    assert.deepEqual(r.doubts.map((d) => d.now), ["entkernt"]);
  }
});

test("tai nghe audio khác hẳn (sai video, sai tiếng) → không được bỏ phiếu", async () => {
  const wrong = "Heute kochen wir gemeinsam eine leckere Suppe mit Kartoffeln.";
  const r = await polishText(subs("Das Haus ist komplett entkehrt und leer."), [ear("whisper", wrong), ear("nano", wrong)], { judge: judge("Suppe") });
  assert.equal(textOf(r), "Das Haus ist komplett entkehrt und leer.");
});

// Ca thật #467: bài bỏ qua 1 phút phỏng vấn tiếng Anh mà các tai vẫn chép → trước đây phép căn hỏng, mọi tai "khớp 0%"
test("bài bỏ trống một đoạn dài mà các tai vẫn chép → vẫn căn được, không chèn đoạn đó vào bài", async () => {
  const say = (from, text) => ({ start: from, end: from + 3, text });
  const base = [say(0, "Ich wurde im Tal schon geröntscht."), say(90, "Danach war ich lange im Krankenhaus.")];
  const english = Array.from({ length: 24 }, (_, i) => say(6 + i * 3.4, "I can not move my legs and she started crying"));
  const heard = (name) => ({ name, segs: [say(0, "Ich wurde im Tal schon geröntgt."), ...english, say(90, "Danach war ich lange im Krankenhaus.")] });
  const r = await polishText(base, [heard("whisper"), heard("nano")], { judge: judge("geröntgt") });
  assert.ok(r.match.nano > 0.8);
  assert.equal(textOf(r), "Ich wurde im Tal schon geröntgt. | Danach war ich lange im Krankenhaus.");
});

test("tai giống hệt bài trên bài dài = chính nguồn của bài → không tính là phiếu giữ", async () => {
  const text = (w) => Array.from({ length: 80 }, (_, i) => `Satz nummer ${"abcdefgh"[i % 8]}${"klmnopqrst"[i % 10]} kommt ${i === 40 ? w : "jetzt"}.`);
  const base = subs(...text("entkehrt"));
  const r = await polishText(base, [{ name: "youtube", segs: base }, ear("whisper", ...text("entkernt")), ear("nano", ...text("entkernt"))], { judge: judge("entkernt") });
  assert.equal(r.fixes.length, 1);
});

test("mỗi tai một kiểu, không tai nào nghe như bài: trọng tài không rõ → báo; trọng tài xác nhận bài → thôi", async () => {
  const base = subs("Ich wurde im Tal schon geröntscht und operiert.");
  const ears = [ear("whisper", "Ich wurde im Tal schon geröntgt und operiert."), ear("nano", "Ich wurde im Tal schon geröhnigt und operiert.")];
  assert.equal((await polishText(base, ears, { judge: judge("xyz") })).doubts.length, 1);
  assert.equal((await polishText(base, ears, { judge: judge("geröntscht") })).doubts.length, 0);
});

// Ca thật: video RTL Hessen v_9J8cTCgEs (phụ đề tự động + Gemini cùng một kiểu, Whisper + Nano kiểu kia)
test("hoà phiếu 2–2 → hỏi trọng tài; tên riêng theo mô tả thì không cần hỏi", async () => {
  const base = subs("Die Schwestern Melissa und Celina freuen sich.", "Das ist das Geschenk, dass sie sich wünschen.");
  const right = ["Die Schwestern Melissa und Selina freuen sich.", "Das ist das Geschenk, das sie sich wünschen."];
  const ears = [ear("whisper", ...right), ear("nano", ...right), ear("gemini", ...base.map((s) => s.text))];
  const asked = [];
  const r = await polishText(base, ears, { about: "Melissa und Selina aus Darmstadt", judge: async (items) => items.map((q) => (asked.push(q.options), 2)) });
  assert.equal(textOf(r), right.join(" | "));
  assert.deepEqual(asked, [["dass", "das"]]);
  const keep = await polishText(base, ears, { judge: async (items) => items.map(() => 1) });
  assert.equal(textOf(keep), base.map((s) => s.text).join(" | "));
});

test("ba tai đều nghe khác bài, mỗi tai viết một kiểu → báo", async () => {
  const say = (w) => `Ich habe gedacht ich ${w} noch ein bisschen aus.`;
  const r = await polishText(subs(say("halte")), [ear("whisper", say("halt's")), ear("nano", say("halte es")), ear("gemini", say("halts"))], { judge: async (items) => items.map(() => 1) });
  assert.deepEqual(r.doubts.map((d) => d.now), ["halte es"]);
});

// ---- Dấu câu (punct-vote.ts) ----
const { votePunctuation } = await import(new URL("../src/lib/punct-vote.ts", import.meta.url).href);

test("dấu câu: hai tai cùng ý → theo, chữ hoa / thường của từ sau đi theo; danh từ vẫn viết hoa", async () => {
  const r = await votePunctuation(subs("Ich hatte schon Wehen. Und dann kam. Bruno auf die Welt, das war schön"), [
    ear("whisper", "Ich hatte schon Wehen und dann kam Bruno auf die Welt. Das war schön"),
    ear("nano", "Ich hatte schon Wehen und dann kam Bruno auf die Welt. Das war schön"),
  ]);
  assert.equal(textOf(r), "Ich hatte schon Wehen und dann kam Bruno auf die Welt. Das war schön");
});

test("dấu câu: máy khác bỏ sót tiếng đệm thì dấu cạnh đó không tính; dòng admin sửa giữ nguyên", async () => {
  const text = "Das hat er für uns gemacht, ne? Und das ist schön.";
  const ears = ["whisper", "nano"].map((n) => ear(n, "Das hat er für uns gemacht. Und das ist schön."));
  assert.equal(textOf(await votePunctuation(subs(text), ears)), text);
  const own = "Ich hatte Wehen. Und dann ging es los.";
  const other = ["whisper", "nano"].map((n) => ear(n, "Ich hatte Wehen und dann ging es los."));
  assert.equal(textOf(await votePunctuation(subs(own), other, { lockedLines: [true] })), own);
});

test("dấu câu: AI chỉ nối được chỗ các tai không thống nhất, và không được đổi từ", async () => {
  const text = "Der Rückbau beginnt. Mit schwerem Gerät. Wegen der Geschichte mit Papa. Dass er das so arrangiert hat.";
  const ears = [
    ear("whisper", "Der Rückbau beginnt. Mit schwerem Gerät. Wegen der Geschichte mit Papa, dass er das so arrangiert hat."),
    ear("nano", "Der Rückbau beginnt. Mit schwerem Gerät. Wegen der Geschichte mit Papa. Dass er das so arrangiert hat."),
  ];
  const good = async (list) => list.map((p) => p.text.replace("beginnt. Mit", "beginnt mit").replace("Papa. Dass", "Papa, dass"));
  assert.equal(textOf(await votePunctuation(subs(text), ears, { ask: good })), "Der Rückbau beginnt. Mit schwerem Gerät. Wegen der Geschichte mit Papa, dass er das so arrangiert hat.");
  const bad = async (list) => list.map((p) => p.text.replace("Papa. Dass", "Papa, weil"));
  assert.equal(textOf(await votePunctuation(subs(text), ears, { ask: bad })), text);
});
