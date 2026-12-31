import "server-only";

/**
 * Điều phối nhà cung cấp LLM tương thích OpenAI (Groq, Google Gemini, OpenAI — Cloudflare Workers AI đã bỏ 2026-12-22):
 * - Groq luân phiên đều các key (GROQ_API_KEYS=gsk_...,gsk_...), tự dự phòng (failover) khi lỗi / 429 / 503
 *   sang key khác → Gemini (chỉ nội dung bài học) → OpenAI (chỉ khi OPENAI_TEXT_FALLBACK=1).
 * - Dùng chung trạng thái tạm nghỉ (cooldown) trong bộ nhớ giữa dịch câu, từ điển, thuyết minh
 *   và thêm dấu câu để tránh gửi tiếp vào nhà cung cấp vừa báo 429 / 503 / hết hạn mức ngày.
 */

export const GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions";
export const OPENAI_CHAT_URL = "https://api.openai.com/v1/chat/completions";
export const GEMINI_CHAT_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
export const GROQ_WHISPER_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
export const OPENAI_WHISPER_URL = "https://api.openai.com/v1/audio/transcriptions";

export const DEFAULT_GROQ_SMALL_MODEL = "openai/gpt-oss-20b";
export const DEFAULT_GROQ_LARGE_MODEL = "openai/gpt-oss-120b";
export const DEFAULT_GROQ_WHISPER_MODELS = ["whisper-large-v3", "whisper-large-v3-turbo"] as const;
export const DEFAULT_OPENAI_MODEL = "gpt-5.4-mini"; // gpt-5-mini đã bị OpenAI gỡ (404)
// Gói miễn phí AI Studio: flash-lite tắt suy nghĩ trả lời ~1 s; gemini-3.5-flash hay quá tải (503) hoặc chậm 30 s+
// Chỉ cho chữ của bài học (dịch phụ đề, dấu câu, thuyết minh; tra từ chỉ khi Groq cạn — flash-lite từng dịch sai chính tả)
// — KHÔNG cho luyện câu: dữ liệu người dùng, gói miễn phí Google có thể dùng để huấn luyện
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
// Google tính 500 lượt / ngày riêng cho TỪNG model → cùng các key đó có thêm lượt ở model này khi model chính cạn.
// Đo 2026-12-31: dịch đúng ý nhưng kém tự nhiên hơn 3.5 một chút, nghe audio tốt
export const DEFAULT_GEMINI_BACKUP_MODEL = "gemini-3.1-flash-lite";

export type ProviderVendor = "groq" | "gemini" | "openai";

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
  protocol: "openai-multipart";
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
  if (url.includes("api.openai.com")) return null;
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
    url.includes("api.openai.com")
  ) {
    return null;
  }
  return { url, keys };
}

function geminiConfig(env: EnvLike): { url: string; keys: string[] } | null {
  const keys = dedupeKeys([env.GEMINI_API_KEYS, env.GEMINI_API_KEY]);
  return keys.length ? { url: GEMINI_CHAT_URL, keys } : null;
}

function openaiConfig(env: EnvLike): { url: string; keys: string[] } | null {
  const keys = parseKeyList(env.OPENAI_API_KEY);
  if (!keys.length) return null;
  return { url: OPENAI_CHAT_URL, keys };
}

/**
 * OpenAI cho việc chữ (dịch, thuyết minh, từ điển…) — trả phí nên mặc định TẮT (đã có Groq, Gemini);
 * OPENAI_API_KEY vẫn dùng cho giọng đọc (tts.ts).
 * Bật lại bằng OPENAI_TEXT_FALLBACK=1.
 */
function openaiTextConfig(env: EnvLike): { url: string; keys: string[] } | null {
  const on = env.OPENAI_TEXT_FALLBACK === "1" || env.OPENAI_TEXT_FALLBACK === "true";
  return on ? openaiConfig(env) : null;
}

// ---- Trạng thái cooldown dùng chung giữa translate.ts và punctuate.ts ----

// Trên globalThis: Next nạp module thành nhiều bản (mỗi route / API một bản) — cooldown phải dùng chung, không thì
// route khác vẫn gọi tiếp nhà cung cấp vừa báo 429
const cooldownUntil = ((globalThis as unknown as { __aiCooldown?: Map<string, number> }).__aiCooldown ??= new Map());

/** Thời gian chờ nhà cung cấp gợi ý khi báo 429: header retry-after (giây) hoặc chữ "try again in 1m51.5s" của Groq. Không có → null */
export function rateLimitWaitMs(retryAfterHeader: string | null | undefined, errorBody?: string): number | null {
  const sec = Number(retryAfterHeader);
  if (retryAfterHeader && Number.isFinite(sec) && sec > 0) return sec * 1000;
  const ms = errorBody?.match(/(?:try again|retry) in\s+([\d.]+)ms\b/i);
  if (ms) return Number(ms[1]);
  const m = errorBody?.match(/(?:try again|retry) in\s+(?:(\d+)h)?\s*(?:(\d+)m(?!s))?\s*(?:([\d.]+)s)?/i);
  if (!m || !(m[1] || m[2] || m[3])) return null;
  return ((Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0)) * 1000;
}

/** 429 do hết hạn mức NGÀY (Groq RPD/TPD, Gemini …PerDay…) — chờ vài giây không giúp gì, chuyển nhà cung cấp khác ngay */
export const isDailyQuota = (errorBody?: string) =>
  !!errorBody && /requests per day|tokens per day|\b(RPD|TPD)\b|PerDay/i.test(errorBody);

// ---- Hạn mức ngày còn lại (Groq trả trong header mỗi lần gọi) ----

type Quota = { left: number; limit: number; at: number };
const quotaLeft = ((globalThis as unknown as { __aiQuota?: Map<string, Quota> }).__aiQuota ??= new Map());

/** Ghi lại số request còn lại trong ngày của key + model (header x-ratelimit-*-requests của Groq) */
export function noteQuota(p: Pick<LlmProvider, "vendor" | "key" | "model">, headers: Headers, now = Date.now()): void {
  const [left, limit] = ["remaining", "limit"].map((k) => headers.get(`x-ratelimit-${k}-requests`));
  if (p.vendor !== "groq" || left === null || !Number(limit)) return;
  quotaLeft.set(`${p.model}|${p.key}`, { left: Number(left), limit: Number(limit), at: now });
}

/**
 * Phần hạn mức ngày còn lại (0–1) của model thêm dấu câu, tính trên mọi key Groq. Hạn mức trượt: hồi dần đều trong 24 giờ.
 * Key chưa gọi lần nào kể từ khi khởi động → coi như còn đủ. Việc chạy nền (kho câu) dùng để nhường lượt cho bài học.
 */
export function punctuateQuotaLeft(env: EnvLike = process.env, now = Date.now()): number {
  const keys = groqPunctuateConfig(env)?.keys ?? [];
  if (!keys.length) return 1;
  const model = env.PUNCTUATE_MODEL ?? DEFAULT_GROQ_SMALL_MODEL;
  const share = keys.map((k) => {
    const q = quotaLeft.get(`${model}|${k}`);
    return q ? Math.min(1, q.left / q.limit + (now - q.at) / 86_400_000) : 1;
  });
  return share.reduce((a, b) => a + b, 0) / keys.length;
}

/** Key không dùng được (tổ chức bị khoá / key sai) — khác lỗi tạm thời: thử key khác, không đáng chờ */
export const isKeyDisabled = (status: number, errorBody?: string) =>
  status === 401 ||
  (status === 400 && !!errorBody && /organization has been restricted|invalid api key|api key not valid/i.test(errorBody)) ||
  // Gemini: dự án trả trước hết tiền ("prepayment credits are depleted")
  (status === 402 && !!errorBody && /credits are depleted|billing/i.test(errorBody));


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
    // Gemini hết lượt NGÀY vẫn ghi "retry in 20s" → đừng tin, nghỉ 30 phút
    if (p.vendor === "gemini" && isDailyQuota(errorBody)) {
      cooldownUntil.set(modelCooldownId(p), now + 30 * 60_000);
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
    cooldownUntil.set(keyCooldownId(p), now + 10 * 60_000);
  }
}

/**
 * Gọi quá giờ / không kết nối được → cho model nghỉ 60 giây như lỗi 503 (trên mọi key) và trả true: nơi gọi bỏ qua luôn các key
 * khác của cùng model trong lượt này, không chờ quá giờ từng key một.
 */
export function noteHang(p: CooldownTarget, e: unknown): boolean {
  const name = (e as Error | null)?.name;
  if (name !== "TimeoutError" && name !== "AbortError" && !(e instanceof TypeError && /fetch|network/i.test(e.message))) return false;
  markProviderFailure(p, 503);
  return true;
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
  quotaLeft.clear();
  geminiSeq = 0;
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

let geminiSeq = 0; // luân phiên key Gemini, không dồn hết vào key đầu

function buildGeminiProviders(
  cfg: { url: string; keys: string[] } | null,
  models: string[],
  tier: "small" | "large",
  temperature: number,
): LlmProvider[] {
  if (!cfg) return [];
  const keys = rotateItems(cfg.keys, geminiSeq++);
  // Hết mọi key của model chính mới tới model phụ. reasoning_effort "none" tắt thinking: nhanh ~8× và không tốn hạn mức token cho phần suy nghĩ
  return models.flatMap((model) =>
    keys.map((key) => ({
      name: `gemini:${model}`,
      vendor: "gemini" as const,
      tier,
      url: cfg.url,
      key,
      model,
      extra: { reasoning_effort: "none", temperature },
    })),
  );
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
  return Boolean(groqTranslateConfig(env) || geminiConfig(env) || openaiTextConfig(env));
}

/** Chuỗi mô tả trạng thái dịch vụ AI cho `/admin/system` (tuyệt đối không lộ API key). */
export function describeActiveTranslateProviders(env: EnvLike = process.env): string {
  const groq = groqTranslateConfig(env);
  const gemini = geminiConfig(env);
  const openai = openaiTextConfig(env);
  const parts = [
    groq && (groq.keys.length > 1 ? `Groq (${groq.keys.length} key)` : "Groq"),
    gemini && `Gemini dịch phụ đề, dự phòng dấu câu / thuyết minh${gemini.keys.length > 1 ? ` (${gemini.keys.length} key)` : ""}`,
    openai && "OpenAI dự phòng cuối",
  ].filter(Boolean);
  return parts.length ? `Đang bật: ${parts.join(" · ")}` : "Groq · Gemini · OpenAI";
}

/** [model chính, model phụ]; GEMINI_BACKUP_MODEL=off để tắt model phụ */
function geminiModels(env: EnvLike): string[] {
  const backup = env.GEMINI_BACKUP_MODEL ?? DEFAULT_GEMINI_BACKUP_MODEL;
  return [...new Set([env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL, ...(backup && backup !== "off" ? [backup] : [])])];
}

const textModels = (env: EnvLike) => ({
  groqSmall: env.TRANSLATE_MODEL ?? DEFAULT_GROQ_SMALL_MODEL,
  groqLarge: env.TRANSLATE_RETRY_MODEL ?? DEFAULT_GROQ_LARGE_MODEL,
  openai: env.OPENAI_TRANSLATE_MODEL ?? DEFAULT_OPENAI_MODEL,
  gemini: geminiModels(env),
});

const openaiExtra = (model: string, fallback?: Record<string, unknown>) =>
  /^(gpt-5|o\d)/.test(model) ? { reasoning_effort: "low" } : fallback;

/**
 * Danh sách nhà cung cấp cho 1 lô dịch câu phụ đề (`translateBatch`):
 * - câu của bài học:        Gemini (tự nhiên nhất) → Groq 120b → OpenAI (nếu bật) → Groq 20b
 * - câu người dùng tự nhập: Groq 120b → OpenAI (nếu bật) → Groq 20b → Gemini (dữ liệu người dùng: chỉ khi Groq cạn)
 * Bài học để 20b cuối cùng: hay dịch từng chữ, gộp câu làm lệch dòng (đo 2026-12-24).
 */
export function nextTranslateProviders(lessonText: boolean, env: EnvLike = process.env, now = Date.now()): LlmProvider[] {
  const seq = rr.translate++;
  const groq = groqTranslateConfig(env);
  const m = textModels(env);
  const extra = { reasoning_effort: "low", temperature: 0.2 };

  const smallTier = rotateItems(buildGroqProviders(groq, m.groqSmall, "small", extra), seq);
  const largeTier =
    m.groqLarge !== m.groqSmall ? rotateItems(buildGroqProviders(groq, m.groqLarge, "large", extra), seq) : [];
  const geminiList = buildGeminiProviders(geminiConfig(env), m.gemini, "large", 0.2);
  const openaiList = buildOpenAIProviders(openaiTextConfig(env), m.openai, openaiExtra(m.openai));

  const ordered = lessonText
    ? [...geminiList, ...largeTier, ...openaiList, ...smallTier]
    : [...largeTier, ...openaiList, ...smallTier, ...geminiList];
  return demoteCoolingDown(ordered, now);
}

/**
 * Việc nền dịch + soát bài mới: chỉ model Gemini CHÍNH đang còn lượt (bản đã soát lưu lâu dài nên không dùng model phụ) ([] = chờ lượt sau), để dành Groq 120b cho tra từ của người học.
 * Chưa cấu hình Gemini → Groq 120b. Luôn cho suy nghĩ một chút: tắt đi thì flash-lite dịch từng chữ ("Tunnelblick" → "tầm nhìn đường hầm").
 * `review`: không ngẫu hứng.
 */
export function lessonBackgroundProviders(review = false, env: EnvLike = process.env, now = Date.now()): LlmProvider[] {
  const [main] = geminiModels(env);
  const gemini = geminiFallbackProviders(env).filter((p) => p.model === main);
  const list = gemini.length
    ? gemini.map((p) => ({ ...p, extra: { ...p.extra, reasoning_effort: "low", ...(review ? { temperature: 0 } : {}) } }))
    : nextTranslateProviders(true, env, now).filter((p) => p.tier === "large");
  return list.filter((p) => !isProviderCoolingDown(p, now));
}

/**
 * Danh sách nhà cung cấp cho `chatJson` (từ điển, chi tiết từ, cụm từ, luyện câu) — KHÔNG dùng Gemini:
 * - prefer "groq":   chỉ Groq: 120b → 20b (tra từ, luyện câu)
 * - prefer "large":  Groq 120b → OpenAI (nếu bật) → Groq 20b
 * - mặc định:        Groq 20b → Groq 120b → OpenAI (nếu bật)
 */
export function nextChatJsonProviders(
  prefer?: "groq" | "large",
  env: EnvLike = process.env,
  now = Date.now(),
): LlmProvider[] {
  const seq = rr.chatJson++;
  const groq = groqTranslateConfig(env);
  const m = textModels(env);
  const extra = { reasoning_effort: "low", temperature: 0.2 };

  const largeTier = rotateItems(buildGroqProviders(groq, m.groqLarge, "large", extra), seq);
  const smallTier =
    m.groqSmall !== m.groqLarge ? rotateItems(buildGroqProviders(groq, m.groqSmall, "small", extra), seq) : [];
  const openaiList =
    prefer === "groq" ? [] : buildOpenAIProviders(openaiTextConfig(env), m.openai, openaiExtra(m.openai));

  const ordered =
    prefer === "groq" || prefer === "large"
      ? [...largeTier, ...openaiList, ...smallTier]
      : [...smallTier, ...largeTier, ...openaiList];

  return demoteCoolingDown(ordered, now);
}

/**
 * Danh sách nhà cung cấp cho dịch thuyết minh thông minh & Style Bible (`dubProviders`):
 * Groq 120b (temperature 0.45, luân phiên đều các key) → Gemini → OpenAI (nếu bật; DUB_TRANSLATE_PREFER=openai đưa lên đầu).
 */
export function nextDubProviders(env: EnvLike = process.env, now = Date.now()): LlmProvider[] {
  const seq = rr.dub++;
  const dubPrefer = env.DUB_TRANSLATE_PREFER?.toLowerCase();
  const m = textModels(env);
  const groqDubModel = env.DUB_TRANSLATE_MODEL ?? m.groqLarge;

  const groqDub = rotateItems(
    buildGroqProviders(groqTranslateConfig(env), groqDubModel, "large", { reasoning_effort: "low", temperature: 0.45 }),
    seq,
  );
  const geminiList = buildGeminiProviders(geminiConfig(env), m.gemini, "large", 0.45);
  const openaiList = buildOpenAIProviders(openaiTextConfig(env), m.openai, openaiExtra(m.openai, { temperature: 0.45 }));

  const ordered =
    dubPrefer === "openai" ? [...openaiList, ...groqDub, ...geminiList] : [...groqDub, ...geminiList, ...openaiList];

  return demoteCoolingDown(ordered, now);
}

/**
 * Gemini làm dự phòng sau Groq cho tra từ (nghĩa, chi tiết từ, danh từ, cụm từ trong bài) — chỉ chữ của bài học,
 * không phải dữ liệu người dùng. Dùng qua `chatJson(..., { geminiFallback: true })`.
 */
export function geminiFallbackProviders(env: EnvLike = process.env): LlmProvider[] {
  return buildGeminiProviders(geminiConfig(env), geminiModels(env), "large", 0.2);
}

/** Mọi key + model đang cấu hình, để trang Sức khoẻ AI gọi thử từng cái (KHÔNG tăng bộ đếm round-robin của Groq / Whisper) */
export function healthTargets(env: EnvLike = process.env): Record<"groqSmall" | "groqLarge" | "gemini" | "geminiBackup" | "openai", LlmProvider[]> & { whisper: WhisperProvider[] } {
  const m = textModels(env);
  const groq = groqTranslateConfig(env);
  const gemini = geminiConfig(env);
  const extra = { reasoning_effort: "low" };
  const geminiOf = (model?: string): LlmProvider[] =>
    model && gemini
      ? gemini.keys.map((key) => ({ name: `gemini:${model}`, vendor: "gemini", tier: "large", url: gemini.url, key, model, extra: { reasoning_effort: "none" } }))
      : [];
  return {
    groqSmall: buildGroqProviders(groq, m.groqSmall, "small", extra),
    groqLarge: m.groqLarge === m.groqSmall ? [] : buildGroqProviders(groq, m.groqLarge, "large", extra),
    gemini: geminiOf(m.gemini[0]),
    geminiBackup: geminiOf(m.gemini[1]),
    openai: buildOpenAIProviders(openaiConfig(env), m.openai, openaiExtra(m.openai)),
    whisper: buildWhisperCandidates(env, 0),
  };
}

/** Kiểm tra thuần túy (KHÔNG tăng bộ đếm round-robin) xem có bật thêm dấu câu tự động không. */
export function hasAnyPunctuateProvider(env: EnvLike = process.env): boolean {
  if (env.PUNCTUATE_MODEL === "off") return false;
  return Boolean(groqPunctuateConfig(env) || geminiConfig(env));
}

/** Danh sách nhà cung cấp cho 1 khúc thêm dấu câu (`punctuate.ts`): Groq 20b (luân phiên đều các key) → Gemini → Groq 120b. */
export function nextPunctuateProviders(env: EnvLike = process.env, now = Date.now()): LlmProvider[] {
  if (env.PUNCTUATE_MODEL === "off") return [];
  const seq = rr.punctuate++;
  const groqModel = env.PUNCTUATE_MODEL ?? DEFAULT_GROQ_SMALL_MODEL;
  const groqList = rotateItems(
    buildGroqProviders(groqPunctuateConfig(env), groqModel, "small", { reasoning_effort: "low", temperature: 0 }),
    seq,
  );
  const gemini = buildGeminiProviders(geminiConfig(env), geminiModels(env), "small", 0);
  const large = env.TRANSLATE_RETRY_MODEL ?? DEFAULT_GROQ_LARGE_MODEL;
  const groqLarge =
    large === groqModel
      ? []
      : rotateItems(buildGroqProviders(groqPunctuateConfig(env), large, "large", { reasoning_effort: "low", temperature: 0 }), seq);
  return demoteCoolingDown([...groqList, ...gemini, ...groqLarge], now);
}

// ---- Whisper nhận dạng giọng nói (xoay vòng 2 model Groq; Cloudflare Whisper đã bỏ 2026-12-22) ----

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

  // 4. OpenAI Whisper trả phí: CHỈ bật khi đặt rõ WHISPER_OPENAI_FALLBACK=1 (tránh phát sinh chi phí ngoài ý muốn)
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
  if (!list.length) return "Chưa cấu hình (Groq Whisper / Local)";

  const parts: string[] = [];
  if (list.some((p) => p.vendor === "custom")) parts.push("Whisper Local/Custom");

  const groqModels = [...new Set(list.filter((p) => p.vendor === "groq").map((p) => p.model))];
  if (groqModels.length >= 2) {
    parts.push(`Groq (${groqModels.map((m) => m.replace(/^whisper-large-/, "")).join(" ↔ ")})`);
  } else if (groqModels.length === 1) {
    parts.push(`Groq (${groqModels[0]})`);
  }

  if (list.some((p) => p.vendor === "openai")) {
    parts.push(parts.length ? "dự phòng OpenAI" : "OpenAI Whisper");
  }

  return `Đang bật: ${parts.join(" · ")}`;
}

/**
 * Kích thước file audio lớn nhất gửi được cho MỌI nhà cung cấp Whisper đang cấu hình (kể cả dự phòng) —
 * để file đã nén / cắt vẫn chuyển dự phòng được mà không phải nén lại.
 * Không đổi lượt xoay vòng của nextWhisperProviders().
 */
export function whisperSafeMaxBytes(defaultMax: number, env: EnvLike = process.env): number {
  const limits = buildWhisperCandidates(env, 0).map((p) => p.maxBytes ?? defaultMax);
  return Math.min(defaultMax, ...limits);
}

/** Danh sách nhà cung cấp Whisper cho 1 lượt tạo phụ đề: xoay vòng 2 model Groq (+ OpenAI nếu bật rõ). */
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
