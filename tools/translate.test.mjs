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
