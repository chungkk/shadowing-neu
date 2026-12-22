import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_CLOUDFLARE_LARGE_MODEL,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_CLOUDFLARE_SMALL_MODEL,
  DEFAULT_GROQ_LARGE_MODEL,
  DEFAULT_GROQ_SMALL_MODEL,
  cloudflareChatUrl,
  describeActiveTranslateProviders,
  describeActiveWhisperProviders,
  hasAnyPunctuateProvider,
  hasAnyTranslateProvider,
  hasAnyWhisperProvider,
  isProviderCoolingDown,
  markProviderFailure,
  openaiAttachmentProviders,
  nextChatJsonProviders,
  nextDubProviders,
  nextPunctuateProviders,
  nextTranslateProviders,
  nextWhisperProviders,
  resetProviderStateForTests,
} from "../src/lib/ai-providers.ts";

const FULL_ENV = {
  TRANSCRIBE_API_KEY: "gsk_test",
  TRANSCRIBE_API_URL: "https://api.groq.com/openai/v1/audio/transcriptions",
  CLOUDFLARE_ACCOUNT_ID: "acc_123",
  CLOUDFLARE_AI_TOKEN: "cf_tok_123",
  GEMINI_API_KEY: "AIza_test", // dự phòng cho nội dung bài học, đứng trước OpenAI; không dùng cho chatJson
  OPENAI_API_KEY: "sk_test",
  OPENAI_TEXT_FALLBACK: "1", // mặc định tắt OpenAI cho chữ; bật ở đây để kiểm tra thứ tự đầy đủ
};

test("hasAnyTranslateProvider and hasAnyPunctuateProvider do not advance round-robin counters", () => {
  resetProviderStateForTests();
  for (let i = 0; i < 5; i++) {
    assert.equal(hasAnyTranslateProvider(FULL_ENV), true);
    assert.equal(hasAnyPunctuateProvider(FULL_ENV), true);
  }
  const first = nextTranslateProviders(FULL_ENV);
  const second = nextTranslateProviders(FULL_ENV);
  const third = nextTranslateProviders(FULL_ENV);
  const fourth = nextTranslateProviders(FULL_ENV);

  assert.equal(first[0].vendor, "groq");
  assert.equal(second[0].vendor, "cloudflare");
  assert.equal(third[0].vendor, "groq");
  assert.equal(fourth[0].vendor, "cloudflare");
});

test("nextTranslateProviders alternates 50/50 per tier and keeps OpenAI last", () => {
  resetProviderStateForTests();
  const c1 = nextTranslateProviders(FULL_ENV);
  const c2 = nextTranslateProviders(FULL_ENV);

  assert.deepEqual(
    c1.map((p) => p.name),
    [
      `groq:${DEFAULT_GROQ_SMALL_MODEL}`,
      `cloudflare:${DEFAULT_CLOUDFLARE_SMALL_MODEL}`,
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      `cloudflare:${DEFAULT_CLOUDFLARE_LARGE_MODEL}`,
      `gemini:${DEFAULT_GEMINI_MODEL}`,
      "openai",
    ],
  );
  assert.deepEqual(
    c2.map((p) => p.name),
    [
      `cloudflare:${DEFAULT_CLOUDFLARE_SMALL_MODEL}`,
      `groq:${DEFAULT_GROQ_SMALL_MODEL}`,
      `cloudflare:${DEFAULT_CLOUDFLARE_LARGE_MODEL}`,
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      `gemini:${DEFAULT_GEMINI_MODEL}`,
      "openai",
    ],
  );
  // Cloudflare: URL theo tài khoản, không gửi reasoning_effort
  assert.equal(c2[0].url, cloudflareChatUrl("acc_123"));
  assert.equal("reasoning_effort" in (c2[0].extra ?? {}), false);
});

test("nextChatJsonProviders prefer=groq uses only Groq and rotates keys evenly", () => {
  resetProviderStateForTests();
  const env = { GROQ_API_KEYS: "gsk_a,gsk_b,gsk_c", GEMINI_API_KEY: "AIza_test", OPENAI_API_KEY: "sk-test" };
  const first = [];
  for (let i = 0; i < 6; i++) {
    const list = nextChatJsonProviders("groq", env);
    assert.ok(list.every((p) => p.vendor === "groq"));
    assert.deepEqual(list.map((p) => p.model), [...Array(3).fill(DEFAULT_GROQ_LARGE_MODEL), ...Array(3).fill(DEFAULT_GROQ_SMALL_MODEL)]);
    first.push(list[0].key);
  }
  assert.deepEqual(first, ["gsk_a", "gsk_b", "gsk_c", "gsk_a", "gsk_b", "gsk_c"]);
});

test("nextChatJsonProviders prefer=large alternates 50/50 Groq/Cloudflare", () => {
  resetProviderStateForTests();
  const l1 = nextChatJsonProviders("large", FULL_ENV);
  const l2 = nextChatJsonProviders("large", FULL_ENV);
  assert.equal(l1[0].name, `groq:${DEFAULT_GROQ_LARGE_MODEL}`);
  assert.equal(l1[1].name, `cloudflare:${DEFAULT_CLOUDFLARE_LARGE_MODEL}`);
  assert.equal(l1[2].name, "openai");
  assert.equal(l2[0].name, `cloudflare:${DEFAULT_CLOUDFLARE_LARGE_MODEL}`);
  assert.equal(l2[1].name, `groq:${DEFAULT_GROQ_LARGE_MODEL}`);
  assert.equal(l2[2].name, "openai");
});

test("nextDubProviders and nextPunctuateProviders alternate 50/50 and honor overrides", () => {
  resetProviderStateForTests();
  const d1 = nextDubProviders(FULL_ENV);
  const d2 = nextDubProviders(FULL_ENV);
  assert.deepEqual(
    d1.map((p) => p.name),
    [
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      `cloudflare:${DEFAULT_CLOUDFLARE_LARGE_MODEL}`,
      `cloudflare:${DEFAULT_CLOUDFLARE_SMALL_MODEL}`,
      `gemini:${DEFAULT_GEMINI_MODEL}`,
      "openai",
    ],
  );
  assert.deepEqual(
    d2.map((p) => p.name),
    [
      `cloudflare:${DEFAULT_CLOUDFLARE_LARGE_MODEL}`,
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      `cloudflare:${DEFAULT_CLOUDFLARE_SMALL_MODEL}`,
      `gemini:${DEFAULT_GEMINI_MODEL}`,
      "openai",
    ],
  );

  const dubPreferOpenAI = nextDubProviders({ ...FULL_ENV, DUB_TRANSLATE_PREFER: "openai" });
  assert.equal(dubPreferOpenAI[0].name, "openai");

  const dubPreferCf = nextDubProviders({ ...FULL_ENV, DUB_TRANSLATE_PREFER: "cloudflare" });
  assert.equal(dubPreferCf[0].vendor, "cloudflare");

  resetProviderStateForTests();
  const p1 = nextPunctuateProviders(FULL_ENV);
  const p2 = nextPunctuateProviders(FULL_ENV);
  assert.deepEqual(
    p1.map((p) => p.name),
    [`groq:${DEFAULT_GROQ_SMALL_MODEL}`, `cloudflare:${DEFAULT_CLOUDFLARE_SMALL_MODEL}`, `gemini:${DEFAULT_GEMINI_MODEL}`],
  );
  assert.deepEqual(
    p2.map((p) => p.name),
    [`cloudflare:${DEFAULT_CLOUDFLARE_SMALL_MODEL}`, `groq:${DEFAULT_GROQ_SMALL_MODEL}`, `gemini:${DEFAULT_GEMINI_MODEL}`],
  );

  assert.equal(hasAnyPunctuateProvider({ ...FULL_ENV, PUNCTUATE_MODEL: "off" }), false);
  assert.deepEqual(nextPunctuateProviders({ ...FULL_ENV, PUNCTUATE_MODEL: "off" }), []);
});

test("comma-separated GROQ_API_KEYS rotates keys and preserves fallback keys", () => {
  resetProviderStateForTests();
  const env = { GROQ_API_KEYS: "gsk_one, gsk_two" };
  const c0 = nextPunctuateProviders(env); // active=1 → keyStep 0
  const c1 = nextPunctuateProviders(env); // active=1 → keyStep 1
  const c2 = nextPunctuateProviders(env); // active=1 → keyStep 2
  assert.deepEqual(
    c0.map((p) => p.key),
    ["gsk_one", "gsk_two"],
  );
  assert.deepEqual(
    c1.map((p) => p.key),
    ["gsk_two", "gsk_one"],
  );
  assert.deepEqual(
    c2.map((p) => p.key),
    ["gsk_one", "gsk_two"],
  );
});

test("429 and 401/403 cooldown demotes failing provider while keeping it as last-resort fallback", () => {
  resetProviderStateForTests();
  const now = 1_000_000;
  const env = { TRANSCRIBE_API_KEY: "gsk_test", CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_AI_TOKEN: "tok" };
  const initial = nextTranslateProviders(env, now);
  assert.equal(initial[0].name, `groq:${DEFAULT_GROQ_SMALL_MODEL}`);

  // Mark groq small as 429 for 30s
  markProviderFailure(initial[0], 429, "30", now);
  assert.equal(isProviderCoolingDown(initial[0], now + 5_000), true);
  assert.equal(isProviderCoolingDown(initial[0], now + 31_000), false);

  // Even when round-robin would normally pick groq first, groq:20b is demoted behind healthy providers
  resetProviderStateForTests();
  markProviderFailure(initial[0], 429, "30", now);
  const after429 = nextTranslateProviders(env, now + 1_000);
  assert.equal(after429[0].name, `cloudflare:${DEFAULT_CLOUDFLARE_SMALL_MODEL}`);
  assert.equal(after429[after429.length - 1].name, `groq:${DEFAULT_GROQ_SMALL_MODEL}`);

  // 401 key failure demotes ALL models on that vendor+key
  markProviderFailure({ vendor: "groq", key: "gsk_test", model: DEFAULT_GROQ_SMALL_MODEL }, 401, null, now);
  assert.equal(
    isProviderCoolingDown({ vendor: "groq", key: "gsk_test", model: DEFAULT_GROQ_LARGE_MODEL }, now + 1_000),
    true,
  );

  // 503 overload demotes that model across ALL keys of the same vendor, while keeping the small model healthy
  resetProviderStateForTests();
  const multiEnv = { GROQ_API_KEYS: "gsk_1,gsk_2", CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_AI_TOKEN: "tok" };
  markProviderFailure({ vendor: "groq", key: "gsk_1", model: DEFAULT_GROQ_LARGE_MODEL }, 503, null, now);
  assert.equal(isProviderCoolingDown({ vendor: "groq", key: "gsk_2", model: DEFAULT_GROQ_LARGE_MODEL }, now + 10_000), true);
  assert.equal(isProviderCoolingDown({ vendor: "groq", key: "gsk_2", model: DEFAULT_GROQ_SMALL_MODEL }, now + 10_000), false);
  const dubAfter503 = nextDubProviders(multiEnv, now + 10_000);
  assert.equal(dubAfter503[0].name, `cloudflare:${DEFAULT_CLOUDFLARE_LARGE_MODEL}`);
  assert.equal(dubAfter503[dubAfter503.length - 1].name, `groq:${DEFAULT_GROQ_LARGE_MODEL}`);
});

test("describeActiveTranslateProviders summarizes active setup and key counts without exposing keys", () => {
  const descBoth = describeActiveTranslateProviders(FULL_ENV);
  assert.match(descBoth, /Groq \+ Cloudflare Workers AI \(luân phiên 50\/50\)/);
  assert.match(descBoth, /OpenAI/);
  assert.equal(descBoth.includes("gsk_test"), false);
  assert.equal(descBoth.includes("AIza_test"), false);
  assert.equal(descBoth.includes("sk_test"), false);

  assert.equal(descBoth.includes("acc_123"), false);
  assert.equal(descBoth.includes("cf_tok_123"), false);

  assert.equal(describeActiveTranslateProviders({ GROQ_API_KEYS: "gsk_1,gsk_2,gsk_3" }), "Đang bật: Groq (3 key)");
  assert.equal(describeActiveTranslateProviders({}), "Groq · Cloudflare Workers AI · Gemini · OpenAI");
});

test("OpenAI is off for text by default but still serves attachments (letter OCR)", () => {
  resetProviderStateForTests();
  const env = { GROQ_API_KEYS: "gsk_a", OPENAI_API_KEY: "sk_test" };
  for (const list of [nextTranslateProviders(env), nextChatJsonProviders(undefined, env), nextChatJsonProviders("large", env), nextDubProviders(env)])
    assert.equal(list.some((p) => p.vendor === "openai"), false);
  assert.equal(hasAnyTranslateProvider({ OPENAI_API_KEY: "sk_test" }), false);
  assert.deepEqual(openaiAttachmentProviders(env).map((p) => p.name), ["openai"]);
  assert.deepEqual(openaiAttachmentProviders({ GROQ_API_KEYS: "gsk_a" }), []);
});

test("Gemini: lesson content only (translate, dub, punctuate), never chatJson; reasoning off; depleted key benched", () => {
  resetProviderStateForTests();
  const env = { GEMINI_API_KEYS: "AIza_1,AIza_2" };
  assert.equal(hasAnyTranslateProvider(env), true);
  assert.equal(hasAnyPunctuateProvider(env), true);
  for (const list of [nextTranslateProviders(env), nextDubProviders(env), nextPunctuateProviders(env)]) {
    assert.deepEqual(list.map((p) => p.vendor), ["gemini", "gemini"]);
    assert.equal(list[0].extra.reasoning_effort, "none");
  }
  assert.deepEqual(nextChatJsonProviders(undefined, env), []);
  assert.deepEqual(nextChatJsonProviders("large", { ...FULL_ENV }).filter((p) => p.vendor === "gemini"), []);

  const now = 5_000_000;
  const [k1] = nextTranslateProviders(env, now);
  markProviderFailure(k1, 402, null, now, "Your prepayment credits are depleted.");
  assert.equal(isProviderCoolingDown(k1, now + 60 * 60_000), true);
  assert.equal(nextTranslateProviders(env, now + 1).at(-1).key, k1.key);
});

test("Cloudflare multi-account daily 10k-neuron exhaustion and 5035 paid-model cooldowns are scoped accurately", () => {
  resetProviderStateForTests();
  const now = 2_000_000;
  const cfMultiEnv = {
    CLOUDFLARE_AI_ACCOUNTS: "acc1:tok1, acc2:tok2",
  };
  const list = nextPunctuateProviders(cfMultiEnv, now);
  assert.equal(list.length, 2);
  assert.equal(list[0].url, cloudflareChatUrl("acc1"));
  assert.equal(list[1].url, cloudflareChatUrl("acc2"));

  // Exhausting 10,000 daily neurons on acc1 cools down acc1 for 30 min, keeping acc2 healthy
  markProviderFailure(
    list[0],
    429,
    null,
    now,
    '{"errors":[{"code":3036,"message":"You have used up your daily free allocation of 10,000 neurons."}]}',
  );
  assert.equal(isProviderCoolingDown(list[0], now + 20 * 60_000), true);
  assert.equal(isProviderCoolingDown(list[1], now + 1_000), false);
  const afterCap = nextPunctuateProviders(cfMultiEnv, now + 1_000);
  assert.equal(afterCap[0].url, cloudflareChatUrl("acc2"));

  // 5035 Workers Paid restriction cools down only that model, keeping Gemma 4 small active
  resetProviderStateForTests();
  const cfLarge = {
    vendor: "cloudflare",
    url: cloudflareChatUrl("acc1"),
    key: "tok1",
    model: DEFAULT_CLOUDFLARE_LARGE_MODEL,
  };
  const cfSmall = {
    vendor: "cloudflare",
    url: cloudflareChatUrl("acc1"),
    key: "tok1",
    model: DEFAULT_CLOUDFLARE_SMALL_MODEL,
  };
  markProviderFailure(cfLarge, 403, null, now, '{"errors":[{"code":5035,"message":"Requires Workers Paid"}]}');
  assert.equal(isProviderCoolingDown(cfLarge, now + 10 * 60_000), true);
  assert.equal(isProviderCoolingDown(cfSmall, now + 10 * 60_000), false);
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
