// Test chọn tai nghe khi chấm nói + chạy thử TinyASR thật (vendor/tinyasr). Chạy: npm run test:speech
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { Worker } from "node:worker_threads";

// import trong src không ghi đuôi
registerHooks({
  resolve(s, c, next) {
    try {
      return next(s, c);
    } catch (e) {
      if (s.startsWith("./")) return next(`${s}.ts`, c);
      throw e;
    }
  },
});
const { listenSpeech } = await import("../src/lib/speech-listen.ts");

const ear = (answer) => {
  const f = async () => {
    f.calls++;
    if (answer instanceof Error) throw answer;
    return answer;
  };
  f.calls = 0;
  return f;
};
const T = "Ich bin hier aufgewachsen und geboren.";

test("có câu gốc: TinyASR đạt thì không gọi Whisper", async () => {
  const whisper = ear("x");
  assert.equal(await listenSpeech(T, ear("Ich bin hier aufgewachsen und geboren"), whisper), "Ich bin hier aufgewachsen und geboren");
  assert.equal(whisper.calls, 0);
});

test("TinyASR chưa đạt → lấy bản khớp câu gốc hơn", async () => {
  assert.equal(await listenSpeech(T, ear("Ich bin Bier"), ear(T)), T);
  assert.equal(await listenSpeech(T, ear("Ich bin hier"), ear("Ich")), "Ich bin hier");
  assert.equal(await listenSpeech(T, ear(""), ear("Ich bin")), "Ich bin");
});

test("một bên lỗi thì bên kia đỡ, cả hai lỗi mới báo lỗi", async () => {
  const bad = () => ear(new Error("429"));
  assert.equal(await listenSpeech(T, ear("Ich bin"), bad()), "Ich bin");
  assert.equal(await listenSpeech(T, bad(), ear("Ich bin")), "Ich bin");
  assert.equal(await listenSpeech(T, ear("Ich bin"), null), "Ich bin");
  await assert.rejects(listenSpeech(T, bad(), bad()), /429/);
});

test("app cũ không gửi câu gốc: Whisper trước, TinyASR chỉ đỡ khi lỗi", async () => {
  const tiny = ear("tiny");
  assert.equal(await listenSpeech("", tiny, ear("whisper")), "whisper");
  assert.equal(tiny.calls, 0);
  assert.equal(await listenSpeech("", tiny, ear(new Error("429"))), "tiny");
});

test("TinyASR nạp được model, im lặng → không bịa chữ", async () => {
  const w = new Worker(new URL("../vendor/tinyasr/worker.mjs", import.meta.url));
  try {
    const answer = await new Promise((resolve, reject) => {
      w.once("message", resolve);
      w.once("error", reject);
      w.postMessage({ id: 1, pcm: new Float32Array(32_000) });
    });
    assert.deepEqual(answer, { id: 1, text: "" });
  } finally {
    await w.terminate();
  }
});
