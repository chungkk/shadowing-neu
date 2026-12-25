// Test kho bản dịch câu: thứ tự AI, bản cũ dự phòng, không lưu bản của mô hình nhỏ. Chạy: npm run test:translate
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import test, { after } from "node:test";

registerHooks({
  resolve: (spec, ctx, next) => next(/^\.\.?\//.test(spec) && ctx.parentURL?.includes("/src/lib/") && !/\.\w+$/.test(spec) ? `${spec}.ts` : spec, ctx),
});
for (const k of Object.keys(process.env)) if (/GROQ|GEMINI|OPENAI|TRANSCRIBE|TRANSLATE/.test(k)) delete process.env[k];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-translate-"));
Object.assign(process.env, { DATABASE_PATH: path.join(dir, "shadow.db"), GROQ_API_KEYS: "gsk_1", GEMINI_API_KEYS: "g1" });
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const T = await import("../src/lib/translate.ts");
const A = await import("../src/lib/ai-providers.ts");
const { getTranslations, saveTranslations } = await import("../src/lib/db.ts");

const sha = (s) => createHash("sha1").update(s).digest("hex");
const saveOld = (text, translation) => saveTranslations([{ key: `vi:${sha(text)}`, text, translation, provider: "groq:openai/gpt-oss-20b" }]);

/** Giả AI: `up(model)` = false → lỗi 500; trả về các model đã gọi */
function mockAi(up) {
  A.resetProviderStateForTests();
  console.error = () => {};
  const calls = [];
  globalThis.fetch = async (_url, init) => {
    const { model, messages } = JSON.parse(init.body);
    calls.push(model);
    if (!up(model)) return new Response("lỗi", { status: 500 });
    const { s } = JSON.parse(messages.at(-1).content);
    const t = Object.fromEntries(Object.keys(s).map((k) => [k, `bản dịch mới của ${model}`]));
    return Response.json({ choices: [{ message: { content: JSON.stringify({ t }) } }] });
  };
  return calls;
}

test("câu bài học: có bản cũ vẫn dịch lại bằng Gemini, rồi lưu dùng lại", async () => {
  saveOld("Satz eins.", "câu một cũ");
  assert.equal(T.hasUncachedSentences(["Satz eins."]), true);
  const calls = mockAi(() => true);
  const [vi] = await T.translateSentences(["Satz eins."], true);
  assert.match(vi, /gemini/);
  assert.deepEqual(await T.translateSentences(["Satz eins."], true), [vi]);
  assert.equal(calls.length, 1);
  assert.deepEqual(T.savedTranslations(["Satz eins."]), [vi]);
});

test("AI hỏng hết: còn bản cũ thì dùng, không có thì báo lỗi", async () => {
  saveOld("Satz zwei.", "câu hai cũ");
  mockAi(() => false);
  assert.deepEqual(await T.translateSentences(["Satz zwei."], true), ["câu hai cũ"]);
  await assert.rejects(T.translateSentences(["Satz drei."], true));
});

test("chỉ còn mô hình nhỏ: hiện tạm, không lưu vào kho", async () => {
  mockAi((m) => m.includes("-20b"));
  assert.match((await T.translateSentences(["Satz vier."], true))[0], /-20b/);
  assert.equal(getTranslations([`vi2:${sha("Satz vier.")}`]).size, 0);
});

test("bản dịch lẫn chữ Trung / Nhật / Ả Rập bị loại", () => {
  assert.equal(T.looksTranslated("Das Projekt startete 2011.", "Dự án khởi động vào năm 2011."), true);
  for (const x of ["Dự án khởi动 vào năm 2011.", "vận động hành lang về khíガス", "bài hát miط tả tuổi trẻ"]) assert.equal(T.looksTranslated("Das Projekt startete 2011.", x), false);
});

const R = await import("../src/lib/translation-review.ts");
test("lượt soát: nhận sửa đúng, chặn câu cụt / ghi chú / đổi số / tự thêm phủ định", () => {
  const ok = (de, old, vi) => R.safeFix(de, old, vi);
  assert.equal(ok("Zehn Minuten wird er vorgebacken.", "Bánh được nướng sơ trong mười phần trăm.", "Bánh được nướng sơ trong mười phút."), true);
  assert.equal(ok("Merz hat gesagt, dass Europa dabei sein muss.", "Ông Merz nói châu Âu phải tham gia.", "Ông Merz nói..."), false);
  assert.equal(ok("Huang ist wieder Chef von Nvidia.", "Huang đã trở lại làm CEO của Nvidia.", "Huang là nhân vật ngoài phụ đề gốc này."), false);
  assert.equal(ok("Das sind 40 km.", "Đó là 40 km.", "Đó là 14 km."), false);
  assert.equal(ok("Siegmund gehört nun zur Runde der Ministerpräsidenten.", "Siegmund giờ đây gia nhập hàng ngũ các thủ hiến.", "Siegmund giờ đây không thuộc nhóm các thủ hiến."), false);
});

test("bài mới: dịch → soát → đánh dấu; dòng đã soát không bị ghi đè", async () => {
  const lines = ["Zeile eins.", "Zeile zwei."];
  const calls = mockAi(() => true);
  await T.translateLessonLines(lines);
  assert.deepEqual(T.translationState(lines), ["draft", "draft"]);
  assert.ok(calls.every((m) => m.includes("gemini")));
  globalThis.fetch = async () => Response.json({ choices: [{ message: { content: JSON.stringify({ loi: [{ n: 2, vi: "dòng hai đã sửa cho đúng" }] }) } }] });
  await T.reviewLessonLines(lines);
  assert.deepEqual(T.translationState(lines), ["done", "done"]);
  assert.equal(T.savedTranslations(lines)[1], "dòng hai đã sửa cho đúng");
  mockAi(() => true);
  await T.translateLessonLines(lines);
  assert.equal(T.savedTranslations(lines)[1], "dòng hai đã sửa cho đúng");
});

test("lượt soát: phủ định — câu hỏi \"không?\", chữ có dấu, und/unser không phải phủ định", () => {
  const ok = R.safeFix;
  assert.equal(ok("Hast du Zeit?", "Bạn có giờ.", "Bạn có thời gian không?"), true);
  assert.equal(ok("Das ist unüblich.", "Điều đó phổ biến.", "Điều đó không phổ biến."), true);
  assert.equal(ok("Unser Haus ist groß und alt.", "Nhà chúng tôi lớn và cũ.", "Nhà chúng tôi không lớn và cũ."), false);
  assert.equal(ok("Das ist nicht gut.", "Điều đó không tốt.", "Điều đó rất tốt."), false);
});

test("câu lặp trong bài: bản sửa không bị ghi đè; số dòng dạng chuỗi và mục hỏng vẫn chạy", async () => {
  const lines = ["Das ist fein.", "Zeile drei.", "Das ist fein."];
  mockAi(() => true);
  await T.translateLessonLines(lines);
  globalThis.fetch = async () => Response.json({ choices: [{ message: { content: JSON.stringify({ loi: [{ n: "1", vi: "thế này là ổn rồi" }, { n: 2 }, { n: 99, vi: "x" }] }) } }] });
  await T.reviewLessonLines(lines);
  assert.deepEqual(T.translationState(lines), ["done", "done", "done"]);
  assert.equal(T.savedTranslations(lines)[0], "thế này là ổn rồi");
});

test("hàng chờ: bài cũ vừa có người học cũng được dịch + soát, kèm tên bài; bài cũ không ai học thì không", async () => {
  const db = new (await import("node:sqlite")).DatabaseSync(process.env.DATABASE_PATH);
  const add = (title, text) =>
    db.prepare("INSERT INTO lessons (title, video_id, segments, channel_title, created_at) VALUES (?, 'v', ?, 'Kênh A', '2020-01-01 00:00:00')").run(title, JSON.stringify([{ start: 0, end: 5, text }])).lastInsertRowid;
  const learned = add("Der Tunnelblick", "So fühlt er sich an, der Tunnelblick.");
  add("Bài ngủ quên", "Niemand lernt diese Lektion.");
  db.prepare("INSERT INTO progress (user_id, source, updated_at) VALUES (1, ?, ?)").run(`/lesson/${learned}`, Date.now());
  db.close();
  const { lessonsToTranslate } = await import("../src/lib/db.ts");
  assert.deepEqual(lessonsToTranslate(2).map((l) => l.title), ["Der Tunnelblick"]);
  const bodies = [];
  globalThis.fetch = async (_u, o) => {
    const b = JSON.parse(o.body);
    bodies.push(b);
    const out = b.messages[0].content.includes("biên tập viên") ? { loi: [] } : { t: { 1: "Tunnelblick mang lại cảm giác như thế đấy." } };
    return Response.json({ choices: [{ message: { content: JSON.stringify(out) } }] });
  };
  await T.translateLessonLines(["So fühlt er sich an, der Tunnelblick."], "Der Tunnelblick · Kênh A");
  await T.reviewLessonLines(["So fühlt er sich an, der Tunnelblick."], "Der Tunnelblick · Kênh A");
  assert.equal(bodies.length, 2);
  for (const b of bodies) {
    assert.equal(JSON.parse(b.messages[1].content).bai, "Der Tunnelblick · Kênh A");
    assert.equal(b.reasoning_effort, "low");
  }
});

test("chạy nền: Gemini quá tải không làm mất lượt; hồi lại thì dịch tiếp", async () => {
  const db = new (await import("node:sqlite")).DatabaseSync(process.env.DATABASE_PATH);
  const texts = ["Wir fahren morgen früh nach Berlin.", "Danach essen wir zusammen zu Abend."];
  db.prepare("INSERT INTO lessons (title, video_id, segments) VALUES ('t', 'v', ?)").run(JSON.stringify(texts.map((text, i) => ({ start: i * 9, end: i * 9 + 8, text }))));
  db.close();
  const L = await import("../src/lib/lesson-translate.ts");
  for (let i = 0; i < 4; i++) {
    mockAi(() => true);
    globalThis.fetch = async () => new Response("quá tải", { status: 503 });
    await L.runLessonTranslate();
  }
  assert.ok(T.translationState(texts).includes("missing"));
  assert.equal(globalThis.__lessonTrTries.size, 0);
});
