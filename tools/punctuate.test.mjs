import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// src/lib dùng import không đuôi ("./ai-providers") như Next → thêm ".ts" khi chạy bằng node
registerHooks({
  resolve: (spec, ctx, next) => next(/^\.\.?\//.test(spec) && ctx.parentURL?.includes("/src/lib/") && !/\.\w+$/.test(spec) ? `${spec}.ts` : spec, ctx),
});
for (const k of Object.keys(process.env)) if (/GROQ|GEMINI|OPENAI|TRANSCRIBE|TRANSLATE|PUNCTUATE/.test(k)) delete process.env[k];
Object.assign(process.env, { GROQ_API_KEYS: "gsk_1,gsk_2", GEMINI_API_KEYS: "g1" });
const P = await import("../src/lib/punctuate.ts");
const A = await import("../src/lib/ai-providers.ts");

const words = (n) => Array.from({ length: n }, (_, i) => `wort${i}`);
const seg = (ws) => ({ start: 0, end: ws.length, text: ws.join(" "), words: ws.map((w, i) => [i, w]) });
/** Chấm câu mỗi 10 từ */
const good = (t) => t.split(" ").map((w, i) => (i % 10 === 9 ? `${w}.` : w)).join(" ");

/** Giả AI: `reply(model, text)` → chữ trả về, hoặc số = mã lỗi HTTP */
function mockAi(reply) {
  A.resetProviderStateForTests();
  const calls = [];
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    const text = body.messages.at(-1).content;
    calls.push({ model: body.model, words: text.split(" ").length });
    const r = reply(body.model, text);
    if (typeof r === "number") return new Response("lỗi", { status: r });
    return Response.json({ choices: [{ message: { content: r } }] });
  };
  return calls;
}
const quiet = async (fn) => {
  const e = console.error;
  console.error = () => {};
  try {
    return await fn();
  } finally {
    console.error = e;
  }
};

test("AI trả 200 nhưng không thêm dấu câu → sang model khác, không thử lại cùng model bằng key khác", async () => {
  const calls = mockAi((m, t) => (m.includes("20b") ? t : good(t)));
  const out = await quiet(() => P.ensurePunctuation([seg(words(300))]));
  assert.deepEqual(calls.map((c) => c.model), [A.DEFAULT_GROQ_SMALL_MODEL, A.DEFAULT_GEMINI_MODEL]);
  assert.equal(P.punctuationIncomplete(out), false);
  assert.deepEqual(out[0].words.map(([t]) => t), words(300).map((_, i) => i)); // thời gian từng từ giữ nguyên
});

test("model nào cũng thiếu dấu câu → giữ bản khá nhất và báo còn thiếu", async () => {
  const calls = mockAi((m, t) => (m.includes("120b") ? t.replace("wort50 ", "wort50. ") : t));
  const out = await quiet(() => P.ensurePunctuation([seg(words(300))]));
  assert.equal(calls.length, 4); // Groq 20b → Gemini → Gemini phụ → Groq 120b
  assert.match(out[0].text, /wort50\. /);
  assert.equal(P.punctuationIncomplete(out), true);
});

test("chỉ thiếu một đoạn → chỉ gửi đoạn đó, phần còn lại không đổi", async () => {
  const ok = good(words(2000).join(" ")).split(" ");
  const input = [...ok, ...words(200).map((w) => `x${w}`), ...ok];
  const calls = mockAi((_, t) => good(t));
  const out = await P.ensurePunctuation([seg(input)]);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].words < 300);
  assert.equal(P.punctuationIncomplete(out), false);
  assert.deepEqual(out[0].text.split(" ").slice(0, 2000), ok);
  assert.deepEqual(out[0].text.split(" ").slice(-1900), ok.slice(-1900));
});

test("đủ dấu câu → không gọi AI; mọi AI lỗi → trả bản gốc", async () => {
  const calls = mockAi((_, t) => good(t));
  await P.ensurePunctuation([seg(good(words(500).join(" ")).split(" "))]);
  assert.equal(calls.length, 0);
  mockAi(() => 500);
  const src = [seg(words(300))];
  assert.deepEqual(await quiet(() => P.ensurePunctuation(src)), src);
});

test("dịch: thiếu câu ở giữa thì giữ câu đã có; thiếu câu cuối (nghi đánh số lệch) thì bỏ cả lô", async () => {
  const { extractTranslations: ex } = await import("../src/lib/translate.ts");
  const j = (o) => JSON.stringify({ t: o });
  assert.deepEqual(ex("x", j({ 1: "a", 3: "c", 4: "d" }), 4, true), ["a", "", "c", "d"]);
  assert.throws(() => ex("x", j({ 1: "a", 2: "b", 3: "c" }), 4, true));
  assert.throws(() => ex("x", j({ 1: "a", 3: "c", 4: "d" }), 4)); // thuyết minh: vẫn đòi đủ
  assert.throws(() => ex("x", j(["a", "b", "c"]), 4, true));
});
