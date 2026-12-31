import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_GEMINI_BACKUP_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GROQ_LARGE_MODEL,
  DEFAULT_GROQ_SMALL_MODEL,
  describeActiveTranslateProviders,
  describeActiveWhisperProviders,
  geminiFallbackProviders,
  hasAnyPunctuateProvider,
  hasAnyTranslateProvider,
  hasAnyWhisperProvider,
  isDailyQuota,
  lessonBackgroundProviders,
  isProviderCoolingDown,
  noteHang,
  markProviderFailure,
  nextChatJsonProviders,
  nextDubProviders,
  nextPunctuateProviders,
  nextTranslateProviders,
  nextWhisperProviders,
  noteQuota,
  punctuateQuotaLeft,
  resetProviderStateForTests,
} from "../src/lib/ai-providers.ts";

const FULL_ENV = {
  GROQ_API_KEYS: "gsk_a,gsk_b",
  TRANSCRIBE_API_URL: "https://api.groq.com/openai/v1/audio/transcriptions",
  CLOUDFLARE_ACCOUNT_ID: "acc_123", // Cloudflare đã bỏ: biến còn sót không được dùng
  CLOUDFLARE_AI_TOKEN: "cf_tok_123",
  GEMINI_API_KEY: "AIza_test",
  OPENAI_API_KEY: "sk_test",
  OPENAI_TEXT_FALLBACK: "1", // mặc định tắt OpenAI cho chữ; bật ở đây để kiểm tra thứ tự đầy đủ
};
const G_SMALL = `groq:${DEFAULT_GROQ_SMALL_MODEL}`;
const G_LARGE = `groq:${DEFAULT_GROQ_LARGE_MODEL}`;
const GEMINI = `gemini:${DEFAULT_GEMINI_MODEL}`;
const GEMINI2 = `gemini:${DEFAULT_GEMINI_BACKUP_MODEL}`;

test("Cloudflare is gone everywhere, leftover CLOUDFLARE_* env is ignored", () => {
  resetProviderStateForTests();
  const cfOnly = { CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_AI_TOKEN: "tok", CLOUDFLARE_AI_ACCOUNTS: "a:b" };
  assert.equal(hasAnyTranslateProvider(cfOnly), false);
  assert.equal(hasAnyPunctuateProvider(cfOnly), false);
  for (const list of [nextTranslateProviders(false, FULL_ENV), nextChatJsonProviders("large", FULL_ENV), nextDubProviders(FULL_ENV), nextPunctuateProviders(FULL_ENV)])
    assert.equal(list.some((p) => p.vendor === "cloudflare" || p.url.includes("cloudflare")), false);
});

test("hasAny* checks do not advance round-robin counters; Groq keys rotate evenly", () => {
  resetProviderStateForTests();
  for (let i = 0; i < 5; i++) {
    assert.equal(hasAnyTranslateProvider(FULL_ENV), true);
    assert.equal(hasAnyPunctuateProvider(FULL_ENV), true);
  }
  assert.deepEqual([0, 1, 2, 3].map(() => nextTranslateProviders(false, FULL_ENV)[0].key), ["gsk_a", "gsk_b", "gsk_a", "gsk_b"]);
});

test("nextTranslateProviders: bài học Gemini → 120b; câu tự nhập 120b → 20b → Gemini", () => {
  resetProviderStateForTests();
  assert.deepEqual(nextTranslateProviders(true, FULL_ENV).map((p) => p.name), [GEMINI, GEMINI2, G_LARGE, G_LARGE, "openai", G_SMALL, G_SMALL]);
  assert.deepEqual(nextTranslateProviders(false, FULL_ENV).map((p) => p.name), [G_LARGE, G_LARGE, "openai", G_SMALL, G_SMALL, GEMINI, GEMINI2]);
});

test("nextChatJsonProviders: Groq only (+ OpenAI if enabled), never Gemini by itself", () => {
  resetProviderStateForTests();
  const env = { GROQ_API_KEYS: "gsk_a,gsk_b,gsk_c", GEMINI_API_KEY: "AIza_test", OPENAI_API_KEY: "sk-test", OPENAI_TEXT_FALLBACK: "1" };
  const first = [];
  for (let i = 0; i < 6; i++) {
    const list = nextChatJsonProviders("groq", env);
    assert.ok(list.every((p) => p.vendor === "groq"));
    assert.deepEqual(list.map((p) => p.model), [...Array(3).fill(DEFAULT_GROQ_LARGE_MODEL), ...Array(3).fill(DEFAULT_GROQ_SMALL_MODEL)]);
    first.push(list[0].key);
  }
  assert.deepEqual(first, ["gsk_a", "gsk_b", "gsk_c", "gsk_a", "gsk_b", "gsk_c"]);

  resetProviderStateForTests();
  assert.deepEqual(nextChatJsonProviders("large", FULL_ENV).map((p) => p.name), [G_LARGE, G_LARGE, "openai", G_SMALL, G_SMALL]);
  assert.deepEqual(nextChatJsonProviders(undefined, FULL_ENV).map((p) => p.name), [G_SMALL, G_SMALL, G_LARGE, G_LARGE, "openai"]);
  // Gemini chỉ thêm khi chatJson được gọi với geminiFallback (tra từ)
  assert.deepEqual(geminiFallbackProviders(FULL_ENV).map((p) => p.name), [GEMINI, GEMINI2]);
  assert.deepEqual(geminiFallbackProviders({ GROQ_API_KEYS: "gsk_a" }), []);
});

test("nextDubProviders and nextPunctuateProviders: Groq → Gemini (→ OpenAI), overrides honored", () => {
  resetProviderStateForTests();
  assert.deepEqual(nextDubProviders(FULL_ENV).map((p) => p.name), [G_LARGE, G_LARGE, GEMINI, GEMINI2, "openai"]);
  assert.equal(nextDubProviders({ ...FULL_ENV, DUB_TRANSLATE_PREFER: "openai" })[0].name, "openai");
  assert.equal(nextDubProviders(FULL_ENV)[0].extra.temperature, 0.45);

  resetProviderStateForTests();
  assert.deepEqual(nextPunctuateProviders(FULL_ENV).map((p) => p.name), [G_SMALL, G_SMALL, GEMINI, GEMINI2, G_LARGE, G_LARGE]);
  assert.equal(hasAnyPunctuateProvider({ ...FULL_ENV, PUNCTUATE_MODEL: "off" }), false);
  assert.deepEqual(nextPunctuateProviders({ ...FULL_ENV, PUNCTUATE_MODEL: "off" }), []);
});

test("comma-separated GROQ_API_KEYS and GEMINI_API_KEYS rotate evenly and keep the other keys as fallback", () => {
  resetProviderStateForTests();
  const env = { GROQ_API_KEYS: "gsk_one, gsk_two" };
  const small = () => nextPunctuateProviders(env).filter((p) => p.tier === "small").map((p) => p.key);
  assert.deepEqual(small(), ["gsk_one", "gsk_two"]);
  assert.deepEqual(small(), ["gsk_two", "gsk_one"]);
  assert.deepEqual(small(), ["gsk_one", "gsk_two"]);
  const gem = { GEMINI_API_KEYS: "g1,g2,g3" };
  assert.deepEqual([0, 1, 2, 3].map(() => nextTranslateProviders(false, gem)[0].key), ["g1", "g2", "g3", "g1"]);
});

test("punctuateQuotaLeft: from Groq headers, unknown keys count as full, recovers over the day", () => {
  resetProviderStateForTests();
  const env = { GROQ_API_KEYS: "a,b" };
  const now = 1_000_000_000;
  assert.equal(punctuateQuotaLeft(env, now), 1);
  const h = (left) => new Headers({ "x-ratelimit-remaining-requests": String(left), "x-ratelimit-limit-requests": "100" });
  noteQuota({ vendor: "groq", key: "a", model: DEFAULT_GROQ_SMALL_MODEL }, h(0), now);
  assert.equal(punctuateQuotaLeft(env, now), 0.5);
  noteQuota({ vendor: "groq", key: "b", model: DEFAULT_GROQ_SMALL_MODEL }, h(20), now);
  assert.equal(punctuateQuotaLeft(env, now), 0.1);
  assert.ok(Math.abs(punctuateQuotaLeft(env, now + 43_200_000) - 0.6) < 1e-9);
  noteQuota({ vendor: "gemini", key: "a", model: DEFAULT_GROQ_SMALL_MODEL }, h(100), now); // không phải Groq → bỏ qua
  assert.equal(punctuateQuotaLeft(env, now), 0.1);
});

test("429 and 401/403/503 cooldowns demote failing providers while keeping them as last resort", () => {
  resetProviderStateForTests();
  const now = 1_000_000;
  const env = { GROQ_API_KEYS: "gsk_test", GEMINI_API_KEY: "AIza_test" };
  const initial = nextTranslateProviders(false, env, now);
  assert.equal(initial[0].name, G_LARGE);

  markProviderFailure(initial[0], 429, "30", now);
  assert.equal(isProviderCoolingDown(initial[0], now + 5_000), true);
  assert.equal(isProviderCoolingDown(initial[0], now + 31_000), false);
  const after429 = nextTranslateProviders(false, env, now + 1_000);
  assert.equal(after429[0].name, G_SMALL);
  assert.equal(after429.at(-1).name, G_LARGE);

  // 401 key failure demotes ALL models on that vendor+key → Gemini lên đầu
  markProviderFailure(initial[0], 401, null, now);
  assert.equal(isProviderCoolingDown({ ...initial[0], model: DEFAULT_GROQ_SMALL_MODEL }, now + 1_000), true);
  assert.equal(nextTranslateProviders(false, env, now + 1_000)[0].name, GEMINI);

  // 503 overload demotes that model across ALL keys of the same vendor, small model stays healthy
  resetProviderStateForTests();
  const multiEnv = { GROQ_API_KEYS: "gsk_1,gsk_2", GEMINI_API_KEY: "AIza_test" };
  markProviderFailure({ vendor: "groq", key: "gsk_1", model: DEFAULT_GROQ_LARGE_MODEL }, 503, null, now);
  assert.equal(isProviderCoolingDown({ vendor: "groq", key: "gsk_2", model: DEFAULT_GROQ_LARGE_MODEL }, now + 10_000), true);
  assert.equal(isProviderCoolingDown({ vendor: "groq", key: "gsk_2", model: DEFAULT_GROQ_SMALL_MODEL }, now + 10_000), false);
  const dubAfter503 = nextDubProviders(multiEnv, now + 10_000);
  assert.equal(dubAfter503[0].name, GEMINI);

  // Hết hạn mức NGÀY: không chờ lại, chuyển ngay
  assert.equal(isDailyQuota("Rate limit reached ... on requests per day (RPD): Limit 100"), true);
  assert.equal(isDailyQuota('"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"'), true);
  assert.equal(isDailyQuota("on tokens per minute (TPM): Limit 8000"), false);
});

test("describeActiveTranslateProviders summarizes setup without exposing keys", () => {
  const desc = describeActiveTranslateProviders(FULL_ENV);
  assert.equal(desc, "Đang bật: Groq (2 key) · Gemini dịch phụ đề, dự phòng dấu câu / thuyết minh · OpenAI dự phòng cuối");
  for (const secret of ["gsk_a", "AIza_test", "sk_test", "acc_123", "cf_tok_123"]) assert.equal(desc.includes(secret), false);
  assert.equal(describeActiveTranslateProviders({ GROQ_API_KEYS: "gsk_1,gsk_2,gsk_3" }), "Đang bật: Groq (3 key)");
  assert.equal(describeActiveTranslateProviders({}), "Groq · Gemini · OpenAI");
});

test("OpenAI is off for text by default", () => {
  resetProviderStateForTests();
  const env = { GROQ_API_KEYS: "gsk_a", OPENAI_API_KEY: "sk_test" };
  for (const list of [nextTranslateProviders(false, env), nextChatJsonProviders(undefined, env), nextChatJsonProviders("large", env), nextDubProviders(env)])
    assert.equal(list.some((p) => p.vendor === "openai"), false);
  assert.equal(hasAnyTranslateProvider({ OPENAI_API_KEY: "sk_test" }), false);
});

test("Gemini: lesson content (translate, dub, punctuate), not plain chatJson; reasoning off; depleted key benched", () => {
  resetProviderStateForTests();
  const env = { GEMINI_API_KEYS: "AIza_1,AIza_2" };
  assert.equal(hasAnyTranslateProvider(env), true);
  assert.equal(hasAnyPunctuateProvider(env), true);
  for (const list of [nextTranslateProviders(false, env), nextDubProviders(env), nextPunctuateProviders(env)]) {
    assert.deepEqual(list.map((p) => p.vendor), ["gemini", "gemini", "gemini", "gemini"]);
    assert.equal(list[0].extra.reasoning_effort, "none");
  }
  assert.deepEqual(nextChatJsonProviders(undefined, env), []);
  assert.deepEqual(nextChatJsonProviders("large", { ...FULL_ENV }).filter((p) => p.vendor === "gemini"), []);

  const now = 5_000_000;
  const [k1] = nextTranslateProviders(false, env, now);
  markProviderFailure(k1, 402, null, now, "Your prepayment credits are depleted.");
  assert.equal(isProviderCoolingDown(k1, now + 60 * 60_000), true);
  assert.equal(nextTranslateProviders(false, env, now + 1).at(-1).key, k1.key);
});

test("nextWhisperProviders rotates Groq v3 <-> turbo, never uses Cloudflare, and excludes paid OpenAI by default", () => {
  resetProviderStateForTests();
  const env = {
    TRANSCRIBE_API_KEY: "gsk_test",
    TRANSCRIBE_API_URL: "https://api.groq.com/openai/v1/audio/transcriptions",
    TRANSCRIBE_MODEL: "whisper-large-v3",
    CLOUDFLARE_ACCOUNT_ID: "acc_123",
    CLOUDFLARE_AI_TOKEN: "cf_tok_123",
    OPENAI_API_KEY: "sk_paid_should_not_be_used",
  };

  assert.equal(hasAnyWhisperProvider(env), true);
  assert.equal(hasAnyWhisperProvider({ OPENAI_API_KEY: "sk_only" }), false);

  const w1 = nextWhisperProviders(env);
  const w2 = nextWhisperProviders(env);

  assert.deepEqual(
    w1.map((p) => p.name),
    ["groq:whisper-large-v3", "groq:whisper-large-v3-turbo"],
  );
  assert.deepEqual(
    w2.map((p) => p.name),
    ["groq:whisper-large-v3-turbo", "groq:whisper-large-v3"],
  );
  assert.equal(w1.some((p) => p.vendor === "cloudflare"), false);
  assert.equal(w1.some((p) => p.vendor === "openai"), false);

  // Explicit opt-in enables OpenAI paid fallback at the tail
  const withPaid = nextWhisperProviders({ ...env, WHISPER_OPENAI_FALLBACK: "1" });
  assert.equal(withPaid[withPaid.length - 1].name, "openai:whisper-1");

  // Long hourly/daily 429 cooldowns (Groq Dec 14 limits: 30m/hr Whisper, 100 RPD text)
  const now = 5_000_000;
  markProviderFailure(w1[0], 429, "1800", now);
  assert.equal(isProviderCoolingDown(w1[0], now + 10 * 60_000), true);
  assert.equal(isProviderCoolingDown(w1[1], now + 10 * 60_000), false);

  resetProviderStateForTests();
  markProviderFailure(w1[0], 429, "1800", now);
  const afterV3Cap = nextWhisperProviders(env, now + 1_000);
  assert.equal(afterV3Cap[0].name, "groq:whisper-large-v3-turbo");
  assert.equal(afterV3Cap[1].name, "groq:whisper-large-v3");

  // When BOTH Groq Whisper models hit 429 (e.g. RPD / hourly audio limit), both stay in the list (cooling ones last)
  markProviderFailure(w1[1], 429, null, now, "Rate limit reached: requests per day (RPD) limit 100");
  assert.equal(isProviderCoolingDown(w1[1], now + 20 * 60_000), true);
  const afterBothGroqCap = nextWhisperProviders(env, now + 1_000);
  assert.equal(afterBothGroqCap.length, 2);

  const summary = describeActiveWhisperProviders(env);
  assert.equal(summary, "Đang bật: Groq (v3 ↔ v3-turbo)");
  assert.equal(summary.includes("gsk_test"), false);
  assert.equal(summary.includes("acc_123"), false);
});

test("model treo → nghỉ 60 giây trên mọi key; lỗi thường thì không", () => {
  resetProviderStateForTests();
  const p = { vendor: "groq", key: "gsk_1", model: "m" };
  assert.equal(noteHang(p, new Error("sai định dạng")), false);
  assert.equal(isProviderCoolingDown(p), false);
  assert.equal(noteHang(p, new DOMException("quá giờ", "TimeoutError")), true);
  assert.equal(isProviderCoolingDown({ ...p, key: "gsk_2" }), true);
  assert.equal(noteHang(p, new TypeError("fetch failed")), true);
  resetProviderStateForTests();
});

test("Gemini hết lượt ngày → nghỉ 30 phút dù lỗi ghi retry in 20s; hết lượt phút → theo lời nhắn", () => {
  resetProviderStateForTests();
  const now = Date.now();
  const p = { vendor: "gemini", key: "g1", model: "m" };
  markProviderFailure(p, 429, null, now, "Quota exceeded: GenerateRequestsPerDayPerProjectPerModel-FreeTier. Please retry in 20.5s.");
  assert.equal(isProviderCoolingDown(p, now + 29 * 60_000), true);
  resetProviderStateForTests();
  markProviderFailure(p, 429, null, now, "GenerateRequestsPerMinute. Please retry in 40.5s.");
  assert.equal(isProviderCoolingDown(p, now + 39_000), true);
  assert.equal(isProviderCoolingDown(p, now + 41_000), false);
  resetProviderStateForTests();
});

test("Gemini chính hết lượt ngày → Gemini phụ lên thay trước Groq; việc nền không dùng model phụ", () => {
  resetProviderStateForTests();
  const env = { GROQ_API_KEYS: "gsk_a", GEMINI_API_KEYS: "g1,g2" };
  const now = 9_000_000;
  for (const key of ["g1", "g2"])
    markProviderFailure({ vendor: "gemini", url: nextTranslateProviders(true, env, now)[0].url, key, model: DEFAULT_GEMINI_MODEL }, 429, null, now, "GenerateRequestsPerDayPerProjectPerModel-FreeTier");
  assert.deepEqual(nextTranslateProviders(true, env, now + 1).map((p) => p.name).slice(0, 3), [GEMINI2, GEMINI2, G_LARGE]);
  assert.deepEqual(lessonBackgroundProviders(false, env, now + 1), []);
  assert.ok(geminiFallbackProviders({ ...env, GEMINI_BACKUP_MODEL: "off" }).every((p) => p.model === DEFAULT_GEMINI_MODEL));
  resetProviderStateForTests();
});
