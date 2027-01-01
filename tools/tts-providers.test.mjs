import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_ELEVENLABS_TTS_MODEL,
  DEFAULT_ELEVENLABS_VOICE_ID,
  describeActiveTtsProviders,
  getElevenLabsKeys,
  hasAnyTtsProvider,
  isShortText,
  isTtsCoolingDown,
  markTtsFailure,
  nextTtsProviders,
  resetTtsProviderStateForTests,
} from "../src/lib/tts-providers.ts";

const KEYS = Array.from({ length: 20 }, (_, i) => `sk_el_${i + 1}`);
// API OpenAI đã bỏ: biến còn sót không được dùng
const ENV_20 = { OPENAI_API_KEY: "sk-openai-1", TTS_PREFER: "openai", ELEVENLABS_API_KEYS: KEYS.join(",") };

test("hasAnyTtsProvider does not advance round-robin; all 20 keys rotate evenly", () => {
  resetTtsProviderStateForTests();
  for (let i = 0; i < 5; i++) assert.equal(hasAnyTtsProvider(ENV_20), true);
  const lists = Array.from({ length: 40 }, () => nextTtsProviders(ENV_20));
  assert.deepEqual(lists.map((l) => l[0].key), [...KEYS, ...KEYS]);
  for (const l of lists) assert.deepEqual(l.map((p) => p.key).sort(), [...KEYS].sort());
});

test("OpenAI key alone does not enable TTS", () => {
  const env = { OPENAI_API_KEY: "sk-1", OPENAI_TTS_API_KEYS: "sk-2" };
  assert.equal(hasAnyTtsProvider(env), false);
  assert.deepEqual(nextTtsProviders(env), []);
});

test("demotes quota-exhausted key and falls over to the next healthy key", () => {
  resetTtsProviderStateForTests();
  const now = 1_000_000;
  const [first] = nextTtsProviders(ENV_20, now);
  assert.equal(first.key, "sk_el_1");
  markTtsFailure(first, 401, null, now, '{"detail":{"status":"quota_exceeded","message":"This request exceeds your quota"}}');
  assert.equal(isTtsCoolingDown(first, now + 1000), true);
  assert.equal(isTtsCoolingDown(first, now + 7 * 60 * 60_000), false);
  const second = nextTtsProviders(ENV_20, now + 1000);
  assert.equal(second[0].key, "sk_el_2");
  assert.equal(second.at(-1).key, "sk_el_1");
});

test("429 cools down only that key, 503 cools down the whole model", () => {
  resetTtsProviderStateForTests();
  const now = 2_000_000;
  const [a, b] = nextTtsProviders(ENV_20, now);
  markTtsFailure(a, 429, "60", now);
  assert.equal(isTtsCoolingDown(a, now + 5000), true);
  assert.equal(isTtsCoolingDown(b, now + 5000), false);
  markTtsFailure(a, 503, null, now);
  assert.equal(isTtsCoolingDown(b, now + 5000), true);
});

test("supports numbered ELEVENLABS_API_KEY_1..N and deduplicates keys", () => {
  const keys = getElevenLabsKeys({
    ELEVENLABS_API_KEYS: "sk_a, sk_b",
    ELEVENLABS_API_KEY: "sk_b",
    ELEVENLABS_API_KEY_1: "sk_c",
    ELEVENLABS_API_KEY_20: "sk_d",
  });
  assert.deepEqual(keys, ["sk_a", "sk_b", "sk_c", "sk_d"]);
});

test("describeActiveTtsProviders reports key counts without leaking secrets", () => {
  assert.equal(describeActiveTtsProviders(ENV_20), "Đang bật: ElevenLabs (20 key)");
  assert.equal(describeActiveTtsProviders({ ELEVENLABS_API_KEY: "sk_a" }), "Đang bật: ElevenLabs");
  assert.equal(describeActiveTtsProviders({ OPENAI_API_KEY: "sk-1" }), "Chưa cấu hình (ElevenLabs)");
  assert.equal(DEFAULT_ELEVENLABS_TTS_MODEL, "eleven_flash_v2_5");
  assert.equal(DEFAULT_ELEVENLABS_VOICE_ID, "Xb7hH8MSUJpSbSDYk0k2");
});

test("isShortText: tối đa 3 từ → máy tự đọc, server không tạo giọng mới", () => {
  for (const word of ["Winter", "der Student", "sich freuen auf"]) assert.equal(isShortText(word), true);
  assert.equal(isShortText("Der Winter ist kalt."), false);
});
