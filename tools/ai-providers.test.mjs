import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_CLOUDFLARE_LARGE_MODEL,
  DEFAULT_CLOUDFLARE_SMALL_MODEL,
  DEFAULT_CLOUDFLARE_WHISPER_MODEL,
  DEFAULT_GEMINI_LARGE_MODEL,
  DEFAULT_GEMINI_SMALL_MODEL,
  DEFAULT_GROQ_LARGE_MODEL,
  DEFAULT_GROQ_SMALL_MODEL,
  GEMINI_CHAT_URL,
  cloudflareChatUrl,
  cloudflareRunUrl,
  describeActiveTranslateProviders,
  describeActiveWhisperProviders,
  hasAnyPunctuateProvider,
  hasAnyTranslateProvider,
  hasAnyWhisperProvider,
  isProviderCoolingDown,
  markProviderFailure,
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
  GEMINI_API_KEY: "AIza_test",
  OPENAI_API_KEY: "sk_test",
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
  assert.equal(second[0].vendor, "gemini");
  assert.equal(third[0].vendor, "groq");
  assert.equal(fourth[0].vendor, "gemini");
});

test("nextTranslateProviders alternates 50/50 per tier and keeps OpenAI last", () => {
  resetProviderStateForTests();
  const c1 = nextTranslateProviders(FULL_ENV);
  const c2 = nextTranslateProviders(FULL_ENV);

  assert.deepEqual(
    c1.map((p) => p.name),
    [
      `groq:${DEFAULT_GROQ_SMALL_MODEL}`,
      `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`,
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      `gemini:${DEFAULT_GEMINI_LARGE_MODEL}`,
      "openai",
    ],
  );
  assert.deepEqual(
    c2.map((p) => p.name),
    [
      `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`,
      `groq:${DEFAULT_GROQ_SMALL_MODEL}`,
      `gemini:${DEFAULT_GEMINI_LARGE_MODEL}`,
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      "openai",
    ],
  );
  assert.equal(c2[0].url, GEMINI_CHAT_URL);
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

test("nextChatJsonProviders respects prefer=groq-gemini and prefer=large with 50/50 Groq/Gemini", () => {
  resetProviderStateForTests();
  const cfEnv = { ...FULL_ENV, CLOUDFLARE_ACCOUNT_ID: "acc", CLOUDFLARE_AI_TOKEN: "tok" };
  for (let i = 0; i < 4; i++) {
    const list = nextChatJsonProviders("groq-gemini", cfEnv);
    assert.ok(list.every((p) => p.vendor === "groq" || p.vendor === "gemini"));
    assert.equal(list[0].vendor, i % 2 ? "gemini" : "groq");
  }

  resetProviderStateForTests();
  const freeOnlyEnv = { TRANSCRIBE_API_KEY: "gsk_test", GEMINI_API_KEY: "AIza_test" };
  const f1 = nextChatJsonProviders("groq-gemini", freeOnlyEnv);
  const f2 = nextChatJsonProviders("groq-gemini", freeOnlyEnv);
  assert.deepEqual(
    f1.map((p) => p.name),
    [
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`,
      `groq:${DEFAULT_GROQ_SMALL_MODEL}`,
    ],
  );
  assert.deepEqual(
    f2.map((p) => p.name),
    [
      `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`,
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      `groq:${DEFAULT_GROQ_SMALL_MODEL}`,
    ],
  );

  resetProviderStateForTests();
  const l1 = nextChatJsonProviders("large", FULL_ENV);
  const l2 = nextChatJsonProviders("large", FULL_ENV);
  assert.equal(l1[0].name, `groq:${DEFAULT_GROQ_LARGE_MODEL}`);
  assert.equal(l1[1].name, `gemini:${DEFAULT_GEMINI_LARGE_MODEL}`);
  assert.equal(l1[2].name, "openai");
  assert.equal(l2[0].name, `gemini:${DEFAULT_GEMINI_LARGE_MODEL}`);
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
      `gemini:${DEFAULT_GEMINI_LARGE_MODEL}`,
      `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`,
      "openai",
    ],
  );
  assert.deepEqual(
    d2.map((p) => p.name),
    [
      `gemini:${DEFAULT_GEMINI_LARGE_MODEL}`,
      `groq:${DEFAULT_GROQ_LARGE_MODEL}`,
      `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`,
      "openai",
    ],
  );

  const dubPreferOpenAI = nextDubProviders({ ...FULL_ENV, DUB_TRANSLATE_PREFER: "openai" });
  assert.equal(dubPreferOpenAI[0].name, "openai");

  const dubPreferGemini = nextDubProviders({ ...FULL_ENV, DUB_TRANSLATE_PREFER: "gemini" });
  assert.equal(dubPreferGemini[0].vendor, "gemini");

  resetProviderStateForTests();
  const p1 = nextPunctuateProviders(FULL_ENV);
  const p2 = nextPunctuateProviders(FULL_ENV);
  assert.deepEqual(
    p1.map((p) => p.name),
    [`groq:${DEFAULT_GROQ_SMALL_MODEL}`, `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`],
  );
  assert.deepEqual(
    p2.map((p) => p.name),
    [`gemini:${DEFAULT_GEMINI_SMALL_MODEL}`, `groq:${DEFAULT_GROQ_SMALL_MODEL}`],
  );

  assert.equal(hasAnyPunctuateProvider({ ...FULL_ENV, PUNCTUATE_MODEL: "off" }), false);
  assert.deepEqual(nextPunctuateProviders({ ...FULL_ENV, PUNCTUATE_MODEL: "off" }), []);
});

test("comma-separated GEMINI_API_KEYS rotates keys and preserves fallback keys", () => {
  resetProviderStateForTests();
  const env = { GEMINI_API_KEYS: "AIza_one, AIza_two" };
  const c0 = nextPunctuateProviders(env); // active=1 → keyStep 0
  const c1 = nextPunctuateProviders(env); // active=1 → keyStep 1
  const c2 = nextPunctuateProviders(env); // active=1 → keyStep 2
  assert.deepEqual(
    c0.map((p) => p.key),
    ["AIza_one", "AIza_two"],
  );
  assert.deepEqual(
    c1.map((p) => p.key),
    ["AIza_two", "AIza_one"],
  );
  assert.deepEqual(
    c2.map((p) => p.key),
    ["AIza_one", "AIza_two"],
  );
});

test("429 and 401/403 cooldown demotes failing provider while keeping it as last-resort fallback", () => {
  resetProviderStateForTests();
  const now = 1_000_000;
  const env = { TRANSCRIBE_API_KEY: "gsk_test", GEMINI_API_KEY: "AIza_test" };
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
  assert.equal(after429[0].name, `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`);
  assert.equal(after429[after429.length - 1].name, `groq:${DEFAULT_GROQ_SMALL_MODEL}`);

  // 401 key failure demotes ALL models on that vendor+key
  markProviderFailure({ vendor: "gemini", key: "AIza_test", model: DEFAULT_GEMINI_SMALL_MODEL }, 401, null, now);
  assert.equal(
    isProviderCoolingDown({ vendor: "gemini", key: "AIza_test", model: DEFAULT_GEMINI_LARGE_MODEL }, now + 1_000),
    true,
  );

  // 503 overload demotes that model across ALL keys of the same vendor, while keeping Flash-Lite healthy
  resetProviderStateForTests();
  const multiEnv = { TRANSCRIBE_API_KEY: "gsk_test", GEMINI_API_KEYS: "AIza_1,AIza_2" };
  markProviderFailure({ vendor: "gemini", key: "AIza_1", model: DEFAULT_GEMINI_LARGE_MODEL }, 503, null, now);
  assert.equal(
    isProviderCoolingDown({ vendor: "gemini", key: "AIza_2", model: DEFAULT_GEMINI_LARGE_MODEL }, now + 10_000),
    true,
  );
  assert.equal(
    isProviderCoolingDown({ vendor: "gemini", key: "AIza_2", model: DEFAULT_GEMINI_SMALL_MODEL }, now + 10_000),
    false,
  );
  const dubAfter503 = nextDubProviders(multiEnv, now + 10_000);
  assert.equal(dubAfter503[0].name, `groq:${DEFAULT_GROQ_LARGE_MODEL}`);
  assert.equal(dubAfter503[1].name, `gemini:${DEFAULT_GEMINI_SMALL_MODEL}`);
  assert.equal(dubAfter503[dubAfter503.length - 1].name, `gemini:${DEFAULT_GEMINI_LARGE_MODEL}`);
});

test("describeActiveTranslateProviders summarizes active setup and key counts without exposing keys", () => {
  const descBoth = describeActiveTranslateProviders(FULL_ENV);
  assert.match(descBoth, /Groq \+ Google Gemini \(luân phiên 50\/50\)/);
  assert.match(descBoth, /OpenAI/);
  assert.equal(descBoth.includes("gsk_test"), false);
  assert.equal(descBoth.includes("AIza_test"), false);
  assert.equal(descBoth.includes("sk_test"), false);

  const descMulti = describeActiveTranslateProviders({
    TRANSCRIBE_API_KEY: "gsk_1",
    GEMINI_API_KEY: "AIza_1",
    GEMINI_API_KEY_1: "AIza_2",
  });
  assert.equal(descMulti, "Đang bật: Groq + Google Gemini (2 key) (luân phiên 50/50)");

  assert.equal(describeActiveTranslateProviders({ GEMINI_API_KEY: "AIza_only" }), "Đang bật: Google Gemini");
  assert.equal(
    describeActiveTranslateProviders({}),
    "Groq · Google AI Studio (Gemini) · Cloudflare Workers AI · OpenAI",
  );
});

test("3-vendor round-robin distributes 1/3 each across Groq, Gemini, and Cloudflare", () => {
  resetProviderStateForTests();
  const triEnv = {
    ...FULL_ENV,
    CLOUDFLARE_ACCOUNT_ID: "acc_123",
    CLOUDFLARE_AI_TOKEN: "cf_tok_123",
  };

  const c1 = nextTranslateProviders(triEnv);
  const c2 = nextTranslateProviders(triEnv);
  const c3 = nextTranslateProviders(triEnv);
  const c4 = nextTranslateProviders(triEnv);

  assert.deepEqual(
    c1.slice(0, 3).map((p) => p.vendor),
    ["groq", "gemini", "cloudflare"],
  );
  assert.deepEqual(
    c2.slice(0, 3).map((p) => p.vendor),
    ["gemini", "cloudflare", "groq"],
  );
  assert.deepEqual(
    c3.slice(0, 3).map((p) => p.vendor),
    ["cloudflare", "groq", "gemini"],
  );
  assert.equal(c4[0].vendor, "groq");

  // Cloudflare provider uses account chat/completions URL and omits reasoning_effort
  const cfSmall = c3[0];
  assert.equal(cfSmall.name, `cloudflare:${DEFAULT_CLOUDFLARE_SMALL_MODEL}`);
  assert.equal(cfSmall.url, cloudflareChatUrl("acc_123"));
  assert.equal("reasoning_effort" in (cfSmall.extra ?? {}), false);

  // Punctuate & Dub also rotate 3 ways
  resetProviderStateForTests();
  const p1 = nextPunctuateProviders(triEnv);
  const p2 = nextPunctuateProviders(triEnv);
  const p3 = nextPunctuateProviders(triEnv);
  assert.deepEqual(
    [p1[0].vendor, p2[0].vendor, p3[0].vendor],
    ["groq", "gemini", "cloudflare"],
  );

  resetProviderStateForTests();
  const d1 = nextDubProviders(triEnv);
  const d2 = nextDubProviders(triEnv);
  const d3 = nextDubProviders(triEnv);
  assert.deepEqual(
    [d1[0].vendor, d2[0].vendor, d3[0].vendor],
    ["groq", "gemini", "cloudflare"],
  );
  assert.equal(d3[0].name, `cloudflare:${DEFAULT_CLOUDFLARE_LARGE_MODEL}`);
  assert.equal(d3[d3.length - 1].name, "openai");

  const status = describeActiveTranslateProviders(triEnv);
  assert.equal(
    status,
    "Đang bật: Groq + Google Gemini + Cloudflare Workers AI (luân phiên đều 3 nguồn) · dự phòng OpenAI",
  );
  assert.equal(status.includes("acc_123"), false);
  assert.equal(status.includes("cf_tok_123"), false);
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

test("nextWhisperProviders rotates Groq v3 <-> turbo, falls over to Cloudflare, and excludes paid OpenAI by default", () => {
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
    ["groq:whisper-large-v3", "groq:whisper-large-v3-turbo", `cloudflare:${DEFAULT_CLOUDFLARE_WHISPER_MODEL}`],
  );
  assert.deepEqual(
    w2.map((p) => p.name),
    ["groq:whisper-large-v3-turbo", "groq:whisper-large-v3", `cloudflare:${DEFAULT_CLOUDFLARE_WHISPER_MODEL}`],
  );
  assert.equal(w1[2].protocol, "cloudflare-json");
  assert.equal(w1[2].url, cloudflareRunUrl("acc_123", DEFAULT_CLOUDFLARE_WHISPER_MODEL));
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
  assert.equal(afterV3Cap[1].name, `cloudflare:${DEFAULT_CLOUDFLARE_WHISPER_MODEL}`);

  // When BOTH Groq Whisper models hit 429 (e.g. RPD / hourly audio limit), Cloudflare becomes #1
  markProviderFailure(w1[1], 429, null, now, "Rate limit reached: requests per day (RPD) limit 100");
  assert.equal(isProviderCoolingDown(w1[1], now + 20 * 60_000), true);
  const afterBothGroqCap = nextWhisperProviders(env, now + 1_000);
  assert.equal(afterBothGroqCap[0].name, `cloudflare:${DEFAULT_CLOUDFLARE_WHISPER_MODEL}`);

  const summary = describeActiveWhisperProviders(env);
  assert.equal(summary, "Đang bật: Groq (v3 ↔ v3-turbo) · dự phòng Cloudflare Whisper");
  assert.equal(summary.includes("gsk_test"), false);
  assert.equal(summary.includes("acc_123"), false);
});
