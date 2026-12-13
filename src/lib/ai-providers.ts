import "server-only";

/**
 * Điều phối nhà cung cấp LLM tương thích OpenAI (Groq, Google AI Studio / Gemini, Cloudflare Workers AI, OpenAI):
 * - Mặc định chia tải luân phiên đều (round-robin: 50/50 với 2 nguồn, 1/3 đều với 3 nguồn) giữa các nhà cung cấp
 *   miễn phí đang bật, kèm tự động dự phòng (failover) khi 1 bên gặp lỗi / chạm giới hạn 429 / 503.
 * - Hỗ trợ nhiều key cách nhau dấu phẩy (vd. GEMINI_API_KEYS=AIza...,AIza...) hoặc nhiều tài khoản Cloudflare
 *   (CLOUDFLARE_AI_ACCOUNTS=acc1:tok1,acc2:tok2 hoặc CLOUDFLARE_ACCOUNT_ID_1 + CLOUDFLARE_AI_TOKEN_1).
 * - Dùng chung trạng thái tạm nghỉ (cooldown) trong bộ nhớ giữa dịch câu, từ điển, thuyết minh
 *   và thêm dấu câu để tránh gửi tiếp vào nhà cung cấp vừa báo 429 / 503 / hết hạn mức ngày.
 */

export const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
export const GEMINI_CHAT_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
export const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
export const GROQ_WHISPER_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
export const OPENAI_WHISPER_URL = "https://api.openai.com/v1/audio/transcriptions";
export const cloudflareChatUrl = (accountId: string) =>
  `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/v1/chat/completions`;
export const cloudflareRunUrl = (accountId: string, model: string) =>
  `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`;

export const DEFAULT_GROQ_SMALL_MODEL = "openai/gpt-oss-20b";
export const DEFAULT_GROQ_LARGE_MODEL = "openai/gpt-oss-120b";
export const DEFAULT_GROQ_WHISPER_MODELS = ["whisper-large-v3", "whisper-large-v3-turbo"] as const;
export const DEFAULT_GEMINI_SMALL_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_GEMINI_LARGE_MODEL = "gemini-3.8-flash";
export const DEFAULT_CLOUDFLARE_SMALL_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const DEFAULT_CLOUDFLARE_LARGE_MODEL = "@cf/aisingapore/gemma-sea-lion-v4-27b-it";
export const DEFAULT_CLOUDFLARE_WHISPER_MODEL = "@cf/openai/whisper-large-v3-turbo";
export const CLOUDFLARE_WHISPER_MAX_BYTES = 12 * 1024 * 1024;
export const DEFAULT_OPENAI_MODEL = "gpt-5-mini";

export type ProviderVendor = "groq" | "gemini" | "cloudflare" | "openai";

export type LlmProvider = {
  /** Tên lưu vào cột `translations.provider` và hiển thị ở `/admin/system` */
  name: string;
  vendor: ProviderVendor;
  tier: "small" | "large";
  url: string;
  key: string;
  model: string;
  extra?: Record<string, unknown>;
};

export type WhisperProvider = {
  name: string;
  vendor: ProviderVendor | "custom";
  protocol: "openai-multipart" | "cloudflare-json";
  url: string;
  key: string;
  model: string;
  maxBytes?: number;
};

type EnvLike = Record<string, string | undefined>;

export function parseKeyList(raw?: string): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function collectNumberedKeys(env: EnvLike, prefix: string): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 9; i++) {
    out.push(...parseKeyList(env[`${prefix}_${i}`]));
  }
  return out;
}

function dedupeKeys(parts: (string | undefined)[]): string[] {
  return [...new Set(parts.flatMap((r) => parseKeyList(r)))];
}

function groqTranslateConfig(env: EnvLike): { url: string; keys: string[] } | null {
  const keys = dedupeKeys([
    env.TRANSLATE_API_KEYS,
    env.TRANSLATE_API_KEY,
    env.GROQ_API_KEYS,
    env.GROQ_API_KEY,
    ...collectNumberedKeys(env, "GROQ_API_KEY"),
    env.TRANSCRIBE_API_KEY,
  ]);
  if (!keys.length) return null;
  const url =
    env.TRANSLATE_API_URL ??
    env.TRANSCRIBE_API_URL?.replace(/\/audio\/transcriptions$/, "/chat/completions") ??
    GROQ_CHAT_URL;
  if (
    url.includes("api.openai.com") ||
    url.includes("generativelanguage.googleapis.com") ||
    url.includes("api.cloudflare.com")
  ) {
    return null;
  }
  return { url, keys };
}

function groqPunctuateConfig(env: EnvLike): { url: string; keys: string[] } | null {
  const keys = dedupeKeys([
    env.PUNCTUATE_API_KEYS,
    env.PUNCTUATE_API_KEY,
    env.GROQ_API_KEYS,
    env.GROQ_API_KEY,
    ...collectNumberedKeys(env, "GROQ_API_KEY"),
    env.TRANSCRIBE_API_KEY,
  ]);
  if (!keys.length) return null;
  const url =
    env.PUNCTUATE_API_URL ??
    env.TRANSCRIBE_API_URL?.replace(/\/audio\/transcriptions$/, "/chat/completions") ??
    GROQ_CHAT_URL;
  const explicitOverride = Boolean(env.PUNCTUATE_API_URL || env.PUNCTUATE_API_KEY || env.PUNCTUATE_API_KEYS);
  if (
    !explicitOverride &&
    (url.includes("api.openai.com") ||
      url.includes("generativelanguage.googleapis.com") ||
      url.includes("api.cloudflare.com"))
  ) {
    return null;
  }
  return { url, keys };
}

function geminiConfig(env: EnvLike): { url: string; keys: string[] } | null {
  const keys = dedupeKeys([env.GEMINI_API_KEYS, env.GEMINI_API_KEY, ...collectNumberedKeys(env, "GEMINI_API_KEY")]);
  if (!keys.length) return null;
  return { url: env.GEMINI_API_URL ?? GEMINI_CHAT_URL, keys };
}

function cloudflareConfig(env: EnvLike): { endpoints: { url: string; key: string }[] } | null {
  const endpoints: { url: string; key: string }[] = [];
  const seen = new Set<string>();
  const add = (url: string, key: string) => {
    const u = url.trim();
    const k = key.trim();
    if (!u || !k) return;
    const id = `${u}|${k}`;
    if (seen.has(id)) return;
    seen.add(id);
    endpoints.push({ url: u, key: k });
  };

  // 1. Nhiều tài khoản dạng CLOUDFLARE_AI_ACCOUNTS=acc1:tok1,acc2:tok2
  for (const pair of parseKeyList(env.CLOUDFLARE_AI_ACCOUNTS)) {
    const colon = pair.indexOf(":");
    if (colon <= 0) continue;
    const accId = pair.slice(0, colon).trim();
    const tok = pair.slice(colon + 1).trim();
    if (accId && tok) add(cloudflareChatUrl(accId), tok);
  }

  // 2. Tài khoản chính (CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_AI_TOKEN / CLOUDFLARE_API_TOKEN) hoặc URL tuỳ chỉnh (AI Gateway)
  const customUrl = env.CLOUDFLARE_AI_URL?.trim();
  const mainAccount = env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const mainTokens = dedupeKeys([env.CLOUDFLARE_AI_TOKENS, env.CLOUDFLARE_AI_TOKEN, env.CLOUDFLARE_API_TOKEN]);
  if (mainTokens.length && (customUrl || mainAccount)) {
    const targetUrl = customUrl || cloudflareChatUrl(mainAccount!);
    for (const tok of mainTokens) add(targetUrl, tok);
  }

  // 3. Nhiều tài khoản đánh số CLOUDFLARE_ACCOUNT_ID_1..9 + CLOUDFLARE_AI_TOKEN_1..9
  for (let i = 1; i <= 9; i++) {
    const accId = env[`CLOUDFLARE_ACCOUNT_ID_${i}`]?.trim();
    const tok = (env[`CLOUDFLARE_AI_TOKEN_${i}`] ?? env[`CLOUDFLARE_API_TOKEN_${i}`])?.trim();
    if (accId && tok) add(cloudflareChatUrl(accId), tok);
  }

  return endpoints.length ? { endpoints } : null;
}

function openaiConfig(env: EnvLike): { url: string; keys: string[] } | null {
  const keys = parseKeyList(env.OPENAI_API_KEY);
  if (!keys.length) return null;
  return { url: OPENAI_CHAT_URL, keys };
}

// ---- Trạng thái cooldown dùng chung giữa translate.ts và punctuate.ts ----

// Trên globalThis: Next nạp module thành nhiều bản (mỗi route / API một bản) — cooldown phải dùng chung, không thì
// route khác vẫn gọi tiếp nhà cung cấp vừa báo 429
const cooldownUntil = ((globalThis as unknown as { __aiCooldown?: Map<string, number> }).__aiCooldown ??= new Map());

/** Thời gian chờ nhà cung cấp gợi ý khi báo 429: header retry-after (giây) hoặc chữ "try again in 1m51.5s" của Groq. Không có → null */
export function rateLimitWaitMs(retryAfterHeader: string | null | undefined, errorBody?: string): number | null {
  const sec = Number(retryAfterHeader);
  if (retryAfterHeader && Number.isFinite(sec) && sec > 0) return sec * 1000;
  const ms = errorBody?.match(/try again in\s+([\d.]+)ms\b/i);
  if (ms) return Number(ms[1]);
  const m = errorBody?.match(/try again in\s+(?:(\d+)h)?\s*(?:(\d+)m(?!s))?\s*(?:([\d.]+)s)?/i);
  if (!m || !(m[1] || m[2] || m[3])) return null;
  return ((Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0)) * 1000;
}

/** Key không dùng được (tổ chức bị khoá / key sai) — khác lỗi tạm thời: thử key khác, không đáng chờ */
export const isKeyDisabled = (status: number, errorBody?: string) =>
  status === 401 || (status === 400 && !!errorBody && /organization has been restricted|invalid api key/i.test(errorBody));

/** Hạn mức ngày của Cloudflare (10.000 Neurons) đặt lại lúc 00:00 UTC */
export const isCloudflareDailyExhausted = (errorBody?: string) => !!errorBody && /10,?000\s*neurons|daily free allocation|\b(3036|4006)\b/i.test(errorBody);
const nextUtcMidnight = (now: number) => {
  const d = new Date(now);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
};

type CooldownTarget = {
  vendor: ProviderVendor | "custom";
  key: string;
  model: string;
  url?: string;
};

const keyCooldownId = (p: Pick<CooldownTarget, "vendor" | "url" | "key">) => `key:${p.vendor}|${p.url ?? ""}|${p.key}`;
const modelCooldownId = (p: CooldownTarget) => `model:${p.vendor}|${p.url ?? ""}|${p.key}|${p.model}`;
const vendorModelCooldownId = (p: Pick<CooldownTarget, "vendor" | "model">) => `overload:${p.vendor}|${p.model}`;

export function markProviderFailure(
  p: CooldownTarget,
  status: number,
  retryAfterHeader?: string | null,
  now = Date.now(),
  errorBody?: string,
): void {
  if (status === 429) {
    // Cloudflare hết hạn mức 10.000 Neurons/ngày → nghỉ tài khoản đó tới lúc đặt lại (00:00 UTC), không gọi lại vô ích mỗi 30 phút
    if (isCloudflareDailyExhausted(errorBody)) {
      cooldownUntil.set(keyCooldownId(p), nextUtcMidnight(now));
      return;
    }
    const waitMs = rateLimitWaitMs(retryAfterHeader, errorBody);
    if (waitMs) {
      // Tôn trọng thời gian chờ thực tế (header retry-after hoặc "try again in 1m51s" của Groq), tối đa 60 phút
      cooldownUntil.set(modelCooldownId(p), now + Math.min(Math.max(waitMs, 10_000), 3_600_000));
      return;
    }
    if (
      errorBody &&
      /requests per day|\bRPD\b|tokens per day|\bTPD\b|audio seconds per|\bASPD\b|\bASPH\b|per day|per hour/i.test(
        errorBody,
      )
    ) {
      cooldownUntil.set(modelCooldownId(p), now + 30 * 60_000);
      return;
    }
    cooldownUntil.set(modelCooldownId(p), now + 25_000);
  } else if (isKeyDisabled(status, errorBody)) {
    // Groq: tổ chức của key bị khoá ("Organization has been restricted", HTTP 400) → bỏ qua key đó 6 giờ
    cooldownUntil.set(keyCooldownId(p), now + 6 * 60 * 60_000);
  } else if (status === 503 || status === 529) {
    // 503/529 là quá tải ở cấp model của nhà cung cấp (không phụ thuộc key) → tạm bỏ qua model này 60s trên mọi key
    cooldownUntil.set(vendorModelCooldownId(p), now + 60_000);
  } else if (status === 401 || status === 402 || status === 403) {
    // Cloudflare mã 5035 / model yêu cầu Workers Paid → chỉ tạm bỏ qua model đó, giữ nguyên các model miễn phí khác
    if (p.vendor === "cloudflare" && errorBody && /Workers Paid|\b5035\b/i.test(errorBody)) {
      cooldownUntil.set(vendorModelCooldownId(p), now + 60 * 60_000);
      return;
    }
    cooldownUntil.set(keyCooldownId(p), now + 10 * 60_000);
  }
}

export function isProviderCoolingDown(p: CooldownTarget, now = Date.now()): boolean {
  return (
    (cooldownUntil.get(keyCooldownId(p)) ?? 0) > now ||
    (cooldownUntil.get(modelCooldownId(p)) ?? 0) > now ||
    (cooldownUntil.get(vendorModelCooldownId(p)) ?? 0) > now
  );
}

export function demoteCoolingDown(list: LlmProvider[], now = Date.now()): LlmProvider[] {
  const healthy: LlmProvider[] = [];
  const cooling: LlmProvider[] = [];
  for (const p of list) {
    if (isProviderCoolingDown(p, now)) cooling.push(p);
    else healthy.push(p);
  }
  return [...healthy, ...cooling];
}

// ---- Bộ đếm luân phiên đều giữa các nhà cung cấp miễn phí (tách riêng theo nhóm tác vụ) ----

// Trên globalThis như cooldown: mỗi route / API một bản module thì bộ đếm riêng nào cũng bắt đầu từ 0 → key / nhà cung cấp đầu
// danh sách bị dùng nhiều hơn hẳn. Dùng chung 1 bộ đếm → xoay vòng đều trên cả app.
type RrCounters = { translate: number; chatJson: number; dub: number; punctuate: number; whisper: number };
const rr = ((globalThis as unknown as { __aiRoundRobin?: RrCounters }).__aiRoundRobin ??= {
  translate: 0,
  chatJson: 0,
  dub: 0,
  punctuate: 0,
  whisper: 0,
});

export function resetProviderStateForTests(): void {
  cooldownUntil.clear();
  rr.translate = 0;
  rr.chatJson = 0;
  rr.dub = 0;
  rr.punctuate = 0;
  rr.whisper = 0;
}

function rotateItems<T>(items: T[], step: number): T[] {
  if (items.length <= 1) return items;
  const offset = ((step % items.length) + items.length) % items.length;
  return offset === 0 ? items : [...items.slice(offset), ...items.slice(0, offset)];
}

function roundRobinVendors(
  groups: { vendor: ProviderVendor; items: LlmProvider[] }[],
  counter: number,
  preferVendor?: string,
): LlmProvider[] {
  const active = groups.filter((g) => g.items.length > 0);
  if (!active.length) return [];

  const keyStep = Math.floor(counter / active.length);
  const rotated = active.map((g) => ({ vendor: g.vendor, items: rotateItems(g.items, keyStep) }));

  if (preferVendor) {
    const preferredIdx = rotated.findIndex((g) => g.vendor === preferVendor);
    if (preferredIdx !== -1) {
      const preferred = rotated[preferredIdx];
      const rest = rotated.filter((_, idx) => idx !== preferredIdx);
      const restRotated = rest.length > 1 ? rotateItems(rest, counter) : rest;
      return [preferred, ...restRotated].flatMap((g) => g.items);
    }
  }

  return rotateItems(rotated, counter).flatMap((g) => g.items);
}

function buildGroqProviders(
  cfg: { url: string; keys: string[] } | null,
  model: string,
  tier: "small" | "large",
  extra?: Record<string, unknown>,
): LlmProvider[] {
  if (!cfg) return [];
  return cfg.keys.map((key) => ({
    name: `groq:${model}`,
    vendor: "groq",
    tier,
    url: cfg.url,
    key,
    model,
    extra,
  }));
}

function buildGeminiProviders(
  cfg: { url: string; keys: string[] } | null,
  model: string,
  tier: "small" | "large",
  extra?: Record<string, unknown>,
): LlmProvider[] {
  if (!cfg) return [];
  return cfg.keys.map((key) => ({
    name: `gemini:${model}`,
    vendor: "gemini",
    tier,
    url: cfg.url,
    key,
    model,
    extra,
  }));
}

function cloudflareExtra(model: string, temperature: number): Record<string, unknown> {
  // Tắt thinking trên các model có reasoning mặc định (vd. Gemma 4, GLM 4.7, Qwen3) để giảm độ trễ ~9× và tiết kiệm Neurons
  const hasThinking = /gemma-4|glm-4\.7|qwen3/i.test(model);
  return hasThinking ? { temperature, chat_template_kwargs: { enable_thinking: false } } : { temperature };
}

function buildCloudflareProviders(
  cfg: { endpoints: { url: string; key: string }[] } | null,
  model: string,
  tier: "small" | "large",
  extra?: Record<string, unknown>,
): LlmProvider[] {
  if (!cfg) return [];
  return cfg.endpoints.map(({ url, key }) => ({
    name: `cloudflare:${model}`,
    vendor: "cloudflare",
    tier,
    url,
    key,
    model,
    extra,
  }));
}

function buildOpenAIProviders(
  cfg: { url: string; keys: string[] } | null,
  model: string,
  extra?: Record<string, unknown>,
): LlmProvider[] {
  if (!cfg) return [];
  return cfg.keys.map((key) => ({
    name: "openai",
    vendor: "openai",
    tier: "large",
    url: cfg.url,
    key,
    model,
    extra,
  }));
}

/** Kiểm tra thuần túy (KHÔNG tăng bộ đếm round-robin) xem server đã cấu hình ít nhất 1 AI dịch chưa. */
export function hasAnyTranslateProvider(env: EnvLike = process.env): boolean {
  return Boolean(groqTranslateConfig(env) || geminiConfig(env) || cloudflareConfig(env) || openaiConfig(env));
}

/** Chuỗi mô tả trạng thái dịch vụ AI cho `/admin/system` (tuyệt đối không lộ API key hay account ID). */
export function describeActiveTranslateProviders(env: EnvLike = process.env): string {
  const groq = groqTranslateConfig(env);
  const gemini = geminiConfig(env);
  const cf = cloudflareConfig(env);
  const openai = openaiConfig(env);

  const groqLabel = groq ? (groq.keys.length > 1 ? `Groq (${groq.keys.length} key)` : "Groq") : "";
  const geminiLabel = gemini ? (gemini.keys.length > 1 ? `Google Gemini (${gemini.keys.length} key)` : "Google Gemini") : "";
  const cfLabel = cf
    ? cf.endpoints.length > 1
      ? `Cloudflare Workers AI (${cf.endpoints.length} key)`
      : "Cloudflare Workers AI"
    : "";

  const freeLabels = [groqLabel, geminiLabel, cfLabel].filter(Boolean);
  if (freeLabels.length >= 2) {
    const prefer = env.TRANSLATE_PREFER?.toLowerCase();
    const mode =
      prefer === "groq"
        ? "ưu tiên Groq"
        : prefer === "gemini"
          ? "ưu tiên Gemini"
          : prefer === "cloudflare"
            ? "ưu tiên Cloudflare"
            : freeLabels.length === 2
              ? "luân phiên 50/50"
              : `luân phiên đều ${freeLabels.length} nguồn`;
    return `Đang bật: ${freeLabels.join(" + ")} (${mode})${openai ? " · dự phòng OpenAI" : ""}`;
  }
  const active = [...freeLabels, openai && "OpenAI"].filter(Boolean) as string[];
  return active.length
    ? `Đang bật: ${active.join(" + ")}`
    : "Groq · Google AI Studio (Gemini) · Cloudflare Workers AI · OpenAI";
}

/**
 * Danh sách nhà cung cấp cho 1 lô dịch câu phụ đề (`translateBatch`):
 * - Tầng nhỏ luân phiên đều (Groq 20b ↔ Gemini Flash-Lite ↔ Cloudflare Gemma 4)
 * - Tầng lớn luân phiên đều (Groq 120b ↔ Gemini 3.8 Flash ↔ Cloudflare Gemma Sea-Lion v4 27B) để dịch lại câu khó / dự phòng
 * - OpenAI (nếu có) ở cuối cùng.
 */
export function nextTranslateProviders(env: EnvLike = process.env, now = Date.now()): LlmProvider[] {
  const seq = rr.translate++;
  const preferVendor = env.TRANSLATE_PREFER?.toLowerCase();
  const groq = groqTranslateConfig(env);
  const gemini = geminiConfig(env);
  const cf = cloudflareConfig(env);
  const openai = openaiConfig(env);

  const groqSmallModel = env.TRANSLATE_MODEL ?? DEFAULT_GROQ_SMALL_MODEL;
  const groqLargeModel = env.TRANSLATE_RETRY_MODEL ?? DEFAULT_GROQ_LARGE_MODEL;
  const geminiSmallModel = env.GEMINI_TRANSLATE_MODEL ?? DEFAULT_GEMINI_SMALL_MODEL;
  const geminiLargeModel = env.GEMINI_RETRY_MODEL ?? DEFAULT_GEMINI_LARGE_MODEL;
  const cfSmallModel = env.CLOUDFLARE_TRANSLATE_MODEL ?? DEFAULT_CLOUDFLARE_SMALL_MODEL;
  const cfLargeModel = env.CLOUDFLARE_RETRY_MODEL ?? DEFAULT_CLOUDFLARE_LARGE_MODEL;
  const openaiModel = env.OPENAI_TRANSLATE_MODEL ?? DEFAULT_OPENAI_MODEL;

  const extra = { reasoning_effort: "low", temperature: 0.2 };

  const smallTier = roundRobinVendors(
    [
      { vendor: "groq", items: buildGroqProviders(groq, groqSmallModel, "small", extra) },
      { vendor: "gemini", items: buildGeminiProviders(gemini, geminiSmallModel, "small", extra) },
      { vendor: "cloudflare", items: buildCloudflareProviders(cf, cfSmallModel, "small", cloudflareExtra(cfSmallModel, 0.2)) },
    ],
    seq,
    preferVendor,
  );
  const largeTier = roundRobinVendors(
    [
      {
        vendor: "groq",
        items: groqLargeModel !== groqSmallModel ? buildGroqProviders(groq, groqLargeModel, "large", extra) : [],
      },
      {
        vendor: "gemini",
        items: geminiLargeModel !== geminiSmallModel ? buildGeminiProviders(gemini, geminiLargeModel, "large", extra) : [],
      },
      {
        vendor: "cloudflare",
        items:
          cfLargeModel !== cfSmallModel
            ? buildCloudflareProviders(cf, cfLargeModel, "large", cloudflareExtra(cfLargeModel, 0.2))
            : [],
      },
    ],
    seq,
    preferVendor,
  );
  const openaiList = buildOpenAIProviders(
    openai,
    openaiModel,
    /^(gpt-5|o\d)/.test(openaiModel) ? { reasoning_effort: "low" } : undefined,
  );

  return demoteCoolingDown([...smallTier, ...largeTier, ...openaiList], now);
}

/**
 * Danh sách nhà cung cấp cho `chatJson` (từ điển, chi tiết từ, danh từ, cụm từ cố định):
 * - prefer "groq":   chỉ Groq: 120b luân phiên đều các key → 20b dự phòng (tra từ — Gemini Flash-Lite hay viết sai chính tả tiếng Việt)
 * - prefer "groq-gemini": chỉ Groq ↔ Gemini: Groq 120b ↔ Gemini Flash-Lite luân phiên đều → Groq 20b (ưu tiên nhanh)
 * - prefer "large":  tầng lớn luân phiên đều → OpenAI → tầng nhỏ luân phiên đều
 * - mặc định:        tầng nhỏ luân phiên đều → tầng lớn luân phiên đều → OpenAI
 */
export function nextChatJsonProviders(
  prefer?: "groq" | "groq-gemini" | "large",
  env: EnvLike = process.env,
  now = Date.now(),
): LlmProvider[] {
  const seq = rr.chatJson++;
  const preferVendor = env.TRANSLATE_PREFER?.toLowerCase();
  const groq = groqTranslateConfig(env);
  // Bỏ nguồn không dùng trước khi luân phiên để các nguồn / key còn lại chia đều
  const only = prefer === "groq" || prefer === "groq-gemini";
  const gemini = prefer === "groq" ? null : geminiConfig(env);
  const cf = only ? null : cloudflareConfig(env);
  const openai = only ? null : openaiConfig(env);

  const groqSmallModel = env.TRANSLATE_MODEL ?? DEFAULT_GROQ_SMALL_MODEL;
  const groqLargeModel = env.TRANSLATE_RETRY_MODEL ?? DEFAULT_GROQ_LARGE_MODEL;
  const geminiSmallModel = env.GEMINI_TRANSLATE_MODEL ?? DEFAULT_GEMINI_SMALL_MODEL;
  // Cần nhanh: Gemini dùng Flash-Lite ngay ở lượt đầu (Flash lớn hay nghẽn / treo)
  const geminiLargeModel = only ? geminiSmallModel : (env.GEMINI_RETRY_MODEL ?? DEFAULT_GEMINI_LARGE_MODEL);
  const cfSmallModel = env.CLOUDFLARE_TRANSLATE_MODEL ?? DEFAULT_CLOUDFLARE_SMALL_MODEL;
  const cfLargeModel = env.CLOUDFLARE_RETRY_MODEL ?? DEFAULT_CLOUDFLARE_LARGE_MODEL;
  const openaiModel = env.OPENAI_TRANSLATE_MODEL ?? DEFAULT_OPENAI_MODEL;

  const extra = { reasoning_effort: "low", temperature: 0.2 };

  const largeTier = roundRobinVendors(
    [
      { vendor: "groq", items: buildGroqProviders(groq, groqLargeModel, "large", extra) },
      { vendor: "gemini", items: buildGeminiProviders(gemini, geminiLargeModel, "large", extra) },
      { vendor: "cloudflare", items: buildCloudflareProviders(cf, cfLargeModel, "large", cloudflareExtra(cfLargeModel, 0.2)) },
    ],
    seq,
    preferVendor,
  );
  const smallTier = roundRobinVendors(
    [
      {
        vendor: "groq",
        items: groqSmallModel !== groqLargeModel ? buildGroqProviders(groq, groqSmallModel, "small", extra) : [],
      },
      {
        vendor: "gemini",
        items: geminiSmallModel !== geminiLargeModel ? buildGeminiProviders(gemini, geminiSmallModel, "small", extra) : [],
      },
      {
        vendor: "cloudflare",
        items:
          cfSmallModel !== cfLargeModel
            ? buildCloudflareProviders(cf, cfSmallModel, "small", cloudflareExtra(cfSmallModel, 0.2))
            : [],
      },
    ],
    seq,
    preferVendor,
  );
  const openaiList = buildOpenAIProviders(
    openai,
    openaiModel,
    /^(gpt-5|o\d)/.test(openaiModel) ? { reasoning_effort: "low" } : undefined,
  );

  const ordered =
    only || prefer === "large"
      ? [...largeTier, ...openaiList, ...smallTier]
      : [...smallTier, ...largeTier, ...openaiList];

  return demoteCoolingDown(ordered, now);
}

/**
 * Danh sách nhà cung cấp cho dịch thuyết minh thông minh & Style Bible (`dubProviders`):
 * ưu tiên tầng lớn luân phiên đều (Groq 120b ↔ Gemini 3.8 Flash ↔ Cloudflare Gemma Sea-Lion v4 27B, temperature 0.45)
 * → tầng dự phòng miễn phí (Gemini Flash-Lite ↔ Cloudflare Gemma 4) → OpenAI.
 */
export function nextDubProviders(env: EnvLike = process.env, now = Date.now()): LlmProvider[] {
  const seq = rr.dub++;
  const dubPrefer = (env.DUB_TRANSLATE_PREFER ?? env.TRANSLATE_PREFER)?.toLowerCase();
  const groq = groqTranslateConfig(env);
  const gemini = geminiConfig(env);
  const cf = cloudflareConfig(env);
  const openai = openaiConfig(env);

  const groqDubModel = env.DUB_TRANSLATE_MODEL ?? env.TRANSLATE_RETRY_MODEL ?? DEFAULT_GROQ_LARGE_MODEL;
  const geminiDubModel = env.GEMINI_DUB_MODEL ?? env.GEMINI_RETRY_MODEL ?? DEFAULT_GEMINI_LARGE_MODEL;
  const geminiSmallModel = env.GEMINI_TRANSLATE_MODEL ?? DEFAULT_GEMINI_SMALL_MODEL;
  const cfDubModel = env.CLOUDFLARE_DUB_MODEL ?? env.CLOUDFLARE_RETRY_MODEL ?? DEFAULT_CLOUDFLARE_LARGE_MODEL;
  const cfSmallModel = env.CLOUDFLARE_TRANSLATE_MODEL ?? DEFAULT_CLOUDFLARE_SMALL_MODEL;
  const openaiModel = env.OPENAI_TRANSLATE_MODEL ?? DEFAULT_OPENAI_MODEL;

  const groqDub = buildGroqProviders(groq, groqDubModel, "large", { reasoning_effort: "low", temperature: 0.45 });
  const geminiDub = buildGeminiProviders(gemini, geminiDubModel, "large", { reasoning_effort: "low", temperature: 0.45 });
  const cfDub = buildCloudflareProviders(cf, cfDubModel, "large", cloudflareExtra(cfDubModel, 0.45));

  const freePrimary = roundRobinVendors(
    [
      { vendor: "groq", items: groqDub },
      { vendor: "gemini", items: geminiDub },
      { vendor: "cloudflare", items: cfDub },
    ],
    seq,
    dubPrefer === "openai" ? undefined : dubPrefer,
  );
  const freeFallback = roundRobinVendors(
    [
      {
        vendor: "gemini",
        items:
          geminiSmallModel !== geminiDubModel
            ? buildGeminiProviders(gemini, geminiSmallModel, "small", { reasoning_effort: "low", temperature: 0.45 })
            : [],
      },
      {
        vendor: "cloudflare",
        items:
          cfSmallModel !== cfDubModel
            ? buildCloudflareProviders(cf, cfSmallModel, "small", cloudflareExtra(cfSmallModel, 0.45))
            : [],
      },
    ],
    seq,
    dubPrefer === "openai" ? undefined : dubPrefer,
  );
  const openaiList = buildOpenAIProviders(
    openai,
    openaiModel,
    /^(gpt-5|o\d)/.test(openaiModel) ? { reasoning_effort: "low" } : { temperature: 0.45 },
  );

  const ordered =
    dubPrefer === "openai"
      ? [...openaiList, ...freePrimary, ...freeFallback]
      : [...freePrimary, ...freeFallback, ...openaiList];

  return demoteCoolingDown(ordered, now);
}

/** Kiểm tra thuần túy (KHÔNG tăng bộ đếm round-robin) xem có bật thêm dấu câu tự động không. */
export function hasAnyPunctuateProvider(env: EnvLike = process.env): boolean {
  if (env.PUNCTUATE_MODEL === "off") return false;
  const hasGroq = Boolean(groqPunctuateConfig(env));
  const hasGemini = env.GEMINI_PUNCTUATE_MODEL !== "off" && Boolean(geminiConfig(env));
  const hasCf = env.CLOUDFLARE_PUNCTUATE_MODEL !== "off" && Boolean(cloudflareConfig(env));
  return hasGroq || hasGemini || hasCf;
}

/** Danh sách nhà cung cấp cho 1 khúc thêm dấu câu (`punctuate.ts`): luân phiên đều Groq ↔ Gemini ↔ Cloudflare. */
export function nextPunctuateProviders(env: EnvLike = process.env, now = Date.now()): LlmProvider[] {
  if (env.PUNCTUATE_MODEL === "off") return [];
  const seq = rr.punctuate++;
  const preferVendor = (env.PUNCTUATE_PREFER ?? env.TRANSLATE_PREFER)?.toLowerCase();
  const groq = groqPunctuateConfig(env);
  const gemini = env.GEMINI_PUNCTUATE_MODEL === "off" ? null : geminiConfig(env);
  const cf = env.CLOUDFLARE_PUNCTUATE_MODEL === "off" ? null : cloudflareConfig(env);

  const groqModel = env.PUNCTUATE_MODEL ?? DEFAULT_GROQ_SMALL_MODEL;
  const geminiModel = env.GEMINI_PUNCTUATE_MODEL ?? env.GEMINI_TRANSLATE_MODEL ?? DEFAULT_GEMINI_SMALL_MODEL;
  const cfModel = env.CLOUDFLARE_PUNCTUATE_MODEL ?? env.CLOUDFLARE_TRANSLATE_MODEL ?? DEFAULT_CLOUDFLARE_SMALL_MODEL;

  const ordered = roundRobinVendors(
    [
      { vendor: "groq", items: buildGroqProviders(groq, groqModel, "small", { reasoning_effort: "low", temperature: 0 }) },
      { vendor: "gemini", items: buildGeminiProviders(gemini, geminiModel, "small", { reasoning_effort: "low", temperature: 0 }) },
      { vendor: "cloudflare", items: buildCloudflareProviders(cf, cfModel, "small", cloudflareExtra(cfModel, 0)) },
    ],
    seq,
    preferVendor,
  );
  return demoteCoolingDown(ordered, now);
}

// ---- Whisper nhận dạng giọng nói (ưu tiên xoay vòng 2 model Groq → dự phòng Cloudflare Whisper) ----

function groqWhisperModels(env: EnvLike): string[] {
  if (env.TRANSCRIBE_MODELS) {
    const custom = parseKeyList(env.TRANSCRIBE_MODELS);
    if (custom.length) return custom;
  }
  if (env.WHISPER_GROQ_SINGLE_MODEL === "1" && env.TRANSCRIBE_MODEL?.trim()) {
    return [env.TRANSCRIBE_MODEL.trim()];
  }
  const configured = env.TRANSCRIBE_MODEL?.trim();
  return [
    ...new Set(
      [configured, ...DEFAULT_GROQ_WHISPER_MODELS].filter((m): m is string => Boolean(m && m !== "whisper-1")),
    ),
  ];
}

function cloudflareWhisperEndpoints(env: EnvLike, cfModel: string): { url: string; key: string }[] {
  const cf = cloudflareConfig(env);
  if (!cf) return [];
  const customWhisperUrl = env.CLOUDFLARE_WHISPER_URL?.trim();
  return cf.endpoints.map(({ url, key }) => {
    if (customWhisperUrl) return { url: customWhisperUrl, key };
    const accMatch = url.match(/\/accounts\/([^/]+)\/ai\//);
    const runUrl = accMatch ? cloudflareRunUrl(accMatch[1], cfModel) : url.replace(/\/v1\/chat\/completions$/, `/run/${cfModel}`);
    return { url: runUrl, key };
  });
}

function buildWhisperCandidates(env: EnvLike, seq: number): WhisperProvider[] {
  const list: WhisperProvider[] = [];
  const rawUrl = env.TRANSCRIBE_API_URL?.trim();
  const isExplicitOpenAI = Boolean(rawUrl?.includes("api.openai.com"));
  const isCustomLocal = Boolean(rawUrl && !rawUrl.includes("api.groq.com") && !isExplicitOpenAI);

  // 1. Server Whisper tự host / local (không cần key)
  if (isCustomLocal && rawUrl) {
    const model = env.TRANSCRIBE_MODEL?.trim() || "whisper-1";
    list.push({
      name: `custom:${model}`,
      vendor: "custom",
      protocol: "openai-multipart",
      url: rawUrl,
      key: env.TRANSCRIBE_API_KEY?.trim() ?? "",
      model,
    });
  }

  // 2. Nếu người dùng chủ động đặt TRANSCRIBE_API_URL trỏ tới OpenAI
  if (isExplicitOpenAI && rawUrl) {
    const keys = dedupeKeys([env.TRANSCRIBE_API_KEYS, env.TRANSCRIBE_API_KEY, env.OPENAI_API_KEY]);
    const model = env.TRANSCRIBE_MODEL?.trim() || "whisper-1";
    for (const key of keys) {
      list.push({
        name: `openai:${model}`,
        vendor: "openai",
        protocol: "openai-multipart",
        url: rawUrl,
        key,
        model,
      });
    }
  }

  // 3. Groq Whisper: xoay vòng 50/50 giữa whisper-large-v3 ↔ whisper-large-v3-turbo (2 quỹ hạn mức độc lập)
  if (!rawUrl || rawUrl.includes("api.groq.com")) {
    const keys = dedupeKeys([
      env.TRANSCRIBE_API_KEYS,
      env.TRANSCRIBE_API_KEY,
      env.GROQ_API_KEYS,
      env.GROQ_API_KEY,
      ...collectNumberedKeys(env, "GROQ_API_KEY"),
    ]);
    if (keys.length) {
      const url = rawUrl || GROQ_WHISPER_URL;
      const models = rotateItems(groqWhisperModels(env), seq);
      const rotKeys = rotateItems(keys, Math.floor(seq / Math.max(1, models.length)));
      for (const model of models) {
        for (const key of rotKeys) {
          list.push({
            name: `groq:${model}`,
            vendor: "groq",
            protocol: "openai-multipart",
            url,
            key,
            model,
          });
        }
      }
    }
  }

  // 4. Cloudflare Workers AI Whisper: tự động dự phòng miễn phí khi Groq 429 / lỗi
  if (env.CLOUDFLARE_WHISPER_MODEL !== "off") {
    const cfModel = env.CLOUDFLARE_WHISPER_MODEL?.trim() || DEFAULT_CLOUDFLARE_WHISPER_MODEL;
    const cfEndpoints = rotateItems(cloudflareWhisperEndpoints(env, cfModel), seq);
    for (const { url, key } of cfEndpoints) {
      list.push({
        name: `cloudflare:${cfModel}`,
        vendor: "cloudflare",
        protocol: "cloudflare-json",
        url,
        key,
        model: cfModel,
        maxBytes: CLOUDFLARE_WHISPER_MAX_BYTES,
      });
    }
  }

  // 5. OpenAI Whisper trả phí: CHỈ bật khi đặt rõ WHISPER_OPENAI_FALLBACK=1 (tránh phát sinh chi phí ngoài ý muốn)
  const allowOpenAiFallback = env.WHISPER_OPENAI_FALLBACK === "1" || env.WHISPER_OPENAI_FALLBACK === "true";
  if (allowOpenAiFallback && !isExplicitOpenAI) {
    const oa = openaiConfig(env);
    if (oa) {
      for (const key of oa.keys) {
        list.push({
          name: "openai:whisper-1",
          vendor: "openai",
          protocol: "openai-multipart",
          url: OPENAI_WHISPER_URL,
          key,
          model: "whisper-1",
        });
      }
    }
  }

  return list;
}

/** Kiểm tra thuần túy (KHÔNG tăng bộ đếm round-robin) xem Whisper đã bật chưa. */
export function hasAnyWhisperProvider(env: EnvLike = process.env): boolean {
  return buildWhisperCandidates(env, 0).length > 0;
}

/** Chuỗi mô tả cấu hình Whisper cho `/admin/system` (tuyệt đối không lộ API key). */
export function describeActiveWhisperProviders(env: EnvLike = process.env): string {
  const list = buildWhisperCandidates(env, 0);
  if (!list.length) return "Chưa cấu hình (Groq Whisper / Cloudflare Whisper / Local)";

  const parts: string[] = [];
  if (list.some((p) => p.vendor === "custom")) parts.push("Whisper Local/Custom");

  const groqModels = [...new Set(list.filter((p) => p.vendor === "groq").map((p) => p.model))];
  if (groqModels.length >= 2) {
    parts.push(`Groq (${groqModels.map((m) => m.replace(/^whisper-large-/, "")).join(" ↔ ")})`);
  } else if (groqModels.length === 1) {
    parts.push(`Groq (${groqModels[0]})`);
  }

  const cfCount = list.filter((p) => p.vendor === "cloudflare").length;
  if (cfCount > 0) {
    parts.push(
      parts.length
        ? `dự phòng Cloudflare Whisper${cfCount > 1 ? ` (${cfCount} key)` : ""}`
        : `Cloudflare Whisper${cfCount > 1 ? ` (${cfCount} key)` : ""}`,
    );
  }

  if (list.some((p) => p.vendor === "openai")) {
    parts.push(parts.length ? "dự phòng OpenAI" : "OpenAI Whisper");
  }

  return `Đang bật: ${parts.join(" · ")}`;
}

/** Danh sách nhà cung cấp Whisper cho 1 lượt tạo phụ đề: ưu tiên xoay vòng 2 model Groq → Cloudflare dự phòng. */
/**
 * Kích thước file audio lớn nhất gửi được cho MỌI nhà cung cấp Whisper đang cấu hình (kể cả dự phòng) —
 * để file đã nén / cắt vẫn chuyển dự phòng được (vd Groq 24MB → Cloudflare 12MB) mà không phải nén lại.
 * Không đổi lượt xoay vòng của nextWhisperProviders().
 */
export function whisperSafeMaxBytes(defaultMax: number, env: EnvLike = process.env): number {
  const limits = buildWhisperCandidates(env, 0).map((p) => p.maxBytes ?? defaultMax);
  return Math.min(defaultMax, ...limits);
}

export function nextWhisperProviders(env: EnvLike = process.env, now = Date.now()): WhisperProvider[] {
  const seq = rr.whisper++;
  const candidates = buildWhisperCandidates(env, seq);
  const healthy: WhisperProvider[] = [];
  const cooling: WhisperProvider[] = [];
  for (const p of candidates) {
    if (isProviderCoolingDown(p, now)) cooling.push(p);
    else healthy.push(p);
  }
  return [...healthy, ...cooling];
}
