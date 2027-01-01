import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_ELEVENLABS_TTS_MODEL,
  DEFAULT_ELEVENLABS_VOICE_ID,
  DEFAULT_OPENAI_TTS_MODEL,
  DEFAULT_OPENAI_TTS_VOICE,
  describeActiveTtsProviders,
  getElevenLabsKeys,
  hasAnyTtsProvider,
  isTtsCoolingDown,
  markTtsFailure,
  nextTtsProviders,
  providersForText,
  resetTtsProviderStateForTests,
} from "../src/lib/tts-providers.ts";

const ENV_20 = {
  OPENAI_API_KEY: "sk-openai-1",
  ELEVENLABS_API_KEYS: Array.from({ length: 20 }, (_, i) => `sk_el_${i + 1}`).join(","),
};

test("hasAnyTtsProvider does not advance round-robin counters", () => {
  resetTtsProviderStateForTests();
  for (let i = 0; i < 5; i++) {
    assert.equal(hasAnyTtsProvider(ENV_20), true);
  }
  const first = nextTtsProviders(ENV_20);
  const second = nextTtsProviders(ENV_20);
  assert.equal(first[0].vendor, "elevenlabs");
  assert.equal(first[0].key, "sk_el_1");
  assert.equal(second[0].vendor, "openai");
  assert.equal(second[0].key, "sk-openai-1");
});

test("alternates 50/50 between ElevenLabs and OpenAI while rotating all 20 ElevenLabs keys evenly", () => {
  resetTtsProviderStateForTests();
  const primaryVendors = [];
  const elKeysUsed = [];

  for (let i = 0; i < 40; i++) {
    const list = nextTtsProviders(ENV_20);
    primaryVendors.push(list[0].vendor);
    if (list[0].vendor === "elevenlabs") {
      elKeysUsed.push(list[0].key);
      // On ElevenLabs turns, tries 2 healthy EL keys then OpenAI as immediate cross-vendor fallback
      assert.equal(list[1].vendor, "elevenlabs");
      assert.equal(list[2].vendor, "openai");
    } else {
      assert.equal(list[1].vendor, "elevenlabs");
    }
  }

  assert.equal(primaryVendors.filter((v) => v === "elevenlabs").length, 20);
  assert.equal(primaryVendors.filter((v) => v === "openai").length, 20);
  assert.deepEqual(
    elKeysUsed,
    Array.from({ length: 20 }, (_, i) => `sk_el_${i + 1}`),
  );
});

test("demotes quota-exhausted ElevenLabs key and falls over to next healthy key / OpenAI", () => {
  resetTtsProviderStateForTests();
  const now = 1_000_000;
  const first = nextTtsProviders(ENV_20, now);
  assert.equal(first[0].key, "sk_el_1");

  // Simulate quota_exceeded on sk_el_1
  markTtsFailure(first[0], 401, null, now, '{"detail":{"status":"quota_exceeded","message":"This request exceeds your quota"}}');
  assert.equal(isTtsCoolingDown(first[0], now + 1000), true);
  assert.equal(isTtsCoolingDown(first[0], now + 7 * 60 * 60_000), false);

  // Next turn is OpenAI; the one after is ElevenLabs and must skip sk_el_1
  const second = nextTtsProviders(ENV_20, now + 1000);
  assert.equal(second[0].vendor, "openai");
  const third = nextTtsProviders(ENV_20, now + 2000);
  assert.equal(third[0].vendor, "elevenlabs");
  assert.equal(third[0].key, "sk_el_2");
  // Cooling key is demoted to the end
  assert.ok(third.findIndex((p) => p.key === "sk_el_1") > 15);
});

test("falls over to ElevenLabs immediately when OpenAI is cooling down", () => {
  resetTtsProviderStateForTests();
  const now = 2_000_000;
  const env = { OPENAI_API_KEY: "sk-oa", ELEVENLABS_API_KEYS: "sk_el_1,sk_el_2", TTS_PREFER: "openai" };
  const c1 = nextTtsProviders(env, now);
  assert.equal(c1[0].vendor, "openai");

  markTtsFailure(c1[0], 429, "60", now);
  const c2 = nextTtsProviders(env, now + 5000);
  assert.equal(c2[0].vendor, "elevenlabs");
  assert.equal(c2[0].key, "sk_el_1");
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
  assert.equal(
    describeActiveTtsProviders(ENV_20),
    "Đang bật: ElevenLabs (20 key) + OpenAI (luân phiên 50/50)",
  );
  assert.equal(
    describeActiveTtsProviders({ ...ENV_20, TTS_PREFER: "elevenlabs" }),
    "Đang bật: ElevenLabs (20 key) + OpenAI (ưu tiên ElevenLabs)",
  );
  assert.equal(describeActiveTtsProviders({ OPENAI_API_KEY: "sk-1" }), "Đang bật: OpenAI");
  assert.equal(describeActiveTtsProviders({}), "Chưa cấu hình (OpenAI TTS / ElevenLabs)");
  assert.equal(DEFAULT_ELEVENLABS_TTS_MODEL, "eleven_flash_v2_5");
  assert.equal(DEFAULT_ELEVENLABS_VOICE_ID, "Xb7hH8MSUJpSbSDYk0k2");
  assert.equal(DEFAULT_OPENAI_TTS_MODEL, "gpt-4o-mini-tts");
  assert.equal(DEFAULT_OPENAI_TTS_VOICE, "marin");
});

test("short words only use OpenAI, sentences keep every provider", () => {
  resetTtsProviderStateForTests();
  const list = nextTtsProviders(ENV_20);
  assert.equal(list[0].vendor, "elevenlabs");
  for (const word of ["Winter", "der Student", "sich freuen auf"]) {
    assert.deepEqual(providersForText(list, word).map((p) => p.vendor), ["openai"]);
  }
  assert.equal(providersForText(list, "Der Winter ist kalt."), list);
  const only = nextTtsProviders({ ELEVENLABS_API_KEYS: "sk_el_1" });
  assert.equal(providersForText(only, "Winter"), only);
});
