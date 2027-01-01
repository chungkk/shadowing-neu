import "server-only";

/**
 * Điều phối nhà cung cấp giọng đọc tiếng Đức (TTS):
 * - Kết hợp ElevenLabs (hỗ trợ nhiều API key xoay vòng đều) chạy song song luân phiên 50/50 với OpenAI TTS.
 * - Tự động dự phòng (failover) sang key khác hoặc nhà cung cấp còn lại khi gặp lỗi / 429 / hết hạn mức (quota_exceeded).
 * - Dùng chung bộ đếm luân phiên & trạng thái tạm nghỉ (cooldown) trên globalThis giữa các route Next.js.
 */

function parseKeyList(raw?: string): string[] {
  return (raw ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

function rateLimitWaitMs(retryAfterHeader: string | null | undefined, errorBody?: string): number | null {
  const sec = Number(retryAfterHeader);
  if (retryAfterHeader && Number.isFinite(sec) && sec > 0) return sec * 1000;
  const ms = errorBody?.match(/try again in\s+([\d.]+)ms\b/i);
  if (ms) return Number(ms[1]);
  const m = errorBody?.match(/try again in\s+(?:(\d+)h)?\s*(?:(\d+)m(?!s))?\s*(?:([\d.]+)s)?/i);
  if (!m || !(m[1] || m[2] || m[3])) return null;
  return ((Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0)) * 1000;
}

export const DEFAULT_OPENAI_TTS_MODEL = "gpt-4o-mini-tts";
export const DEFAULT_OPENAI_TTS_VOICE = "marin";
export const DEFAULT_ELEVENLABS_TTS_MODEL = "eleven_flash_v2_5";
// Alice - Clear, Engaging Educator (giọng premade có sẵn trên mọi tài khoản ElevenLabs, đọc đa ngôn ngữ tốt với language_code: "de")
export const DEFAULT_ELEVENLABS_VOICE_ID = "Xb7hH8MSUJpSbSDYk0k2";

export type TtsVendor = "elevenlabs" | "openai";

export type TtsProvider = {
  vendor: TtsVendor;
  key: string;
  model: string;
  voice: string;
};

type EnvLike = Record<string, string | undefined>;

function collectNumberedKeys(env: EnvLike, prefix: string): string[] {
  const re = new RegExp(`^${prefix}_(\\d+)$`);
  return Object.keys(env)
    .map((k) => {
      const m = k.match(re);
      return m ? { key: k, n: Number(m[1]) } : null;
    })
    .filter((x): x is { key: string; n: number } => x !== null)
    .sort((a, b) => a.n - b.n)
    .flatMap(({ key }) => parseKeyList(env[key]));
}

function dedupeKeys(parts: (string | undefined)[]): string[] {
  return [...new Set(parts.flatMap((r) => parseKeyList(r)))];
}

export function getElevenLabsKeys(env: EnvLike = process.env): string[] {
  return dedupeKeys([
    env.ELEVENLABS_API_KEYS,
    env.ELEVENLABS_API_KEY,
    ...collectNumberedKeys(env, "ELEVENLABS_API_KEY"),
  ]);
}

export function getOpenAiTtsKeys(env: EnvLike = process.env): string[] {
  return dedupeKeys([env.OPENAI_TTS_API_KEYS, env.OPENAI_API_KEYS, env.OPENAI_API_KEY]);
}

export function getOpenAiTtsConfig(env: EnvLike = process.env): { model: string; voice: string } {
  return {
    model: env.OPENAI_TTS_MODEL?.trim() || DEFAULT_OPENAI_TTS_MODEL,
    voice: env.TTS_VOICE?.trim() || DEFAULT_OPENAI_TTS_VOICE,
  };
}

export function getElevenLabsTtsConfig(env: EnvLike = process.env): { model: string; voice: string } {
  return {
    model: env.ELEVENLABS_TTS_MODEL?.trim() || DEFAULT_ELEVENLABS_TTS_MODEL,
    voice: env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_ELEVENLABS_VOICE_ID,
  };
}

/** Từ đơn / cụm ngắn (tối đa 3 từ): không đủ ngữ cảnh nên giọng AI dễ đọc kiểu tiếng Anh ("Winter", "Boot", "Student"…) */
export const isShortText = (text: string) => text.trim().split(/\s+/).length <= 3;

/**
 * Nguồn được phép đọc `text`. Từ ngắn chỉ dùng OpenAI (dặn được cách đọc): ElevenLabs dù có language_code "de" vẫn hay lai tiếng Anh.
 * OpenAI lỗi → báo lỗi để app / web lùi về giọng Đức của máy, không lưu bản đọc sai. Server chỉ có ElevenLabs thì vẫn dùng.
 */
export function providersForText(list: TtsProvider[], text: string): TtsProvider[] {
  if (!isShortText(text)) return list;
  const openai = list.filter((p) => p.vendor === "openai");
  return openai.length ? openai : list;
}

// ---- Trạng thái cooldown & round-robin dùng chung trên globalThis ----

const ttsCooldown = ((globalThis as unknown as { __ttsCooldown?: Map<string, number> }).__ttsCooldown ??= new Map());

type TtsRrCounters = { vendor: number; elevenlabs: number; openai: number };
const ttsRr = ((globalThis as unknown as { __ttsRoundRobin?: TtsRrCounters }).__ttsRoundRobin ??= {
  vendor: 0,
  elevenlabs: 0,
  openai: 0,
});

export function resetTtsProviderStateForTests(): void {
  ttsCooldown.clear();
  ttsRr.vendor = 0;
  ttsRr.elevenlabs = 0;
  ttsRr.openai = 0;
}

const keyCooldownId = (p: Pick<TtsProvider, "vendor" | "key">) => `key:${p.vendor}|${p.key}`;
const vendorCooldownId = (p: Pick<TtsProvider, "vendor" | "model">) => `overload:${p.vendor}|${p.model}`;

export const isTtsKeyExhaustedOrInvalid = (status: number, errorBody?: string) =>
  status === 401 ||
  status === 402 ||
  (!!errorBody &&
    /quota_exceeded|exceeds your quota|invalid_api_key|invalid api key|detected_unusual_activity|account_suspended|insufficient_quota|billing/i.test(
      errorBody,
    ));

export function markTtsFailure(
  p: Pick<TtsProvider, "vendor" | "key" | "model">,
  status: number,
  retryAfterHeader?: string | null,
  now = Date.now(),
  errorBody?: string,
): void {
  if (isTtsKeyExhaustedOrInvalid(status, errorBody)) {
    // Key sai, bị khoá hoặc hết hạn mức tháng (ElevenLabs free 10k credits / OpenAI hết tiền) → nghỉ key này 6 giờ
    ttsCooldown.set(keyCooldownId(p), now + 6 * 60 * 60_000);
    return;
  }
  if (status === 429) {
    const waitMs = rateLimitWaitMs(retryAfterHeader, errorBody);
    if (waitMs) {
      ttsCooldown.set(keyCooldownId(p), now + Math.min(Math.max(waitMs, 10_000), 3_600_000));
    } else {
      // Quá giới hạn request đồng thời / RPM → tạm nghỉ 25s để xoay sang key khác ngay
      ttsCooldown.set(keyCooldownId(p), now + 25_000);
    }
    return;
  }
  if (status === 503 || status === 529) {
    ttsCooldown.set(vendorCooldownId(p), now + 60_000);
    return;
  }
  if (status === 403) {
    ttsCooldown.set(keyCooldownId(p), now + 10 * 60_000);
  }
}

export function isTtsCoolingDown(p: Pick<TtsProvider, "vendor" | "key" | "model">, now = Date.now()): boolean {
  return (
    (ttsCooldown.get(keyCooldownId(p)) ?? 0) > now ||
    (ttsCooldown.get(vendorCooldownId(p)) ?? 0) > now
  );
}

function rotateItems<T>(items: T[], step: number): T[] {
  if (items.length <= 1) return items;
  const offset = ((step % items.length) + items.length) % items.length;
  return offset === 0 ? items : [...items.slice(offset), ...items.slice(0, offset)];
}

/** Kiểm tra thuần túy (KHÔNG tăng bộ đếm round-robin) xem server đã cấu hình ít nhất 1 nguồn TTS chưa. */
export function hasAnyTtsProvider(env: EnvLike = process.env): boolean {
  return getElevenLabsKeys(env).length > 0 || getOpenAiTtsKeys(env).length > 0;
}

/** Chuỗi mô tả trạng thái TTS cho `/admin/system` (tuyệt đối không lộ API key). */
export function describeActiveTtsProviders(env: EnvLike = process.env): string {
  const elCount = getElevenLabsKeys(env).length;
  const oaCount = getOpenAiTtsKeys(env).length;
  if (!elCount && !oaCount) return "Chưa cấu hình (OpenAI TTS / ElevenLabs)";

  const elLabel = elCount > 1 ? `ElevenLabs (${elCount} key)` : elCount === 1 ? "ElevenLabs" : "";
  const oaLabel = oaCount > 1 ? `OpenAI (${oaCount} key)` : oaCount === 1 ? "OpenAI" : "";

  if (elLabel && oaLabel) {
    const prefer = env.TTS_PREFER?.trim().toLowerCase();
    const mode =
      prefer === "elevenlabs"
        ? "ưu tiên ElevenLabs"
        : prefer === "openai"
          ? "ưu tiên OpenAI"
          : "luân phiên 50/50";
    return `Đang bật: ${elLabel} + ${oaLabel} (${mode})`;
  }
  return `Đang bật: ${elLabel || oaLabel}`;
}

/**
 * Trả về danh sách ứng viên TTS theo thứ tự ưu tiên cho 1 lần tạo giọng đọc mới:
 * - Khi có cả ElevenLabs và OpenAI: mặc định luân phiên 50/50 (hoặc theo TTS_PREFER=elevenlabs|openai).
 * - Các key ElevenLabs xoay vòng đều 1..N.
 * - Khi đến lượt ElevenLabs: thử tối đa 2 key khoẻ trước rồi xen OpenAI để nếu ElevenLabs sự cố chung thì dự phòng ngay.
 * - Các key/nguồn đang cooldown tự động bị đẩy xuống cuối danh sách.
 */
export function nextTtsProviders(env: EnvLike = process.env, now = Date.now()): TtsProvider[] {
  const elCfg = getElevenLabsTtsConfig(env);
  const oaCfg = getOpenAiTtsConfig(env);

  const elAll: TtsProvider[] = getElevenLabsKeys(env).map((key) => ({
    vendor: "elevenlabs",
    key,
    model: elCfg.model,
    voice: elCfg.voice,
  }));
  const oaAll: TtsProvider[] = getOpenAiTtsKeys(env).map((key) => ({
    vendor: "openai",
    key,
    model: oaCfg.model,
    voice: oaCfg.voice,
  }));

  if (!elAll.length && !oaAll.length) return [];

  const prefer = env.TTS_PREFER?.trim().toLowerCase();
  let primary: TtsVendor;
  if (elAll.length && oaAll.length) {
    if (prefer === "elevenlabs") primary = "elevenlabs";
    else if (prefer === "openai") primary = "openai";
    else primary = ttsRr.vendor++ % 2 === 0 ? "elevenlabs" : "openai";
  } else {
    primary = elAll.length ? "elevenlabs" : "openai";
  }

  const elRotated = rotateItems(elAll, ttsRr.elevenlabs);
  const oaRotated = rotateItems(oaAll, ttsRr.openai);

  const elHealthy = elRotated.filter((p) => !isTtsCoolingDown(p, now));
  const elCooling = elRotated.filter((p) => isTtsCoolingDown(p, now));
  const oaHealthy = oaRotated.filter((p) => !isTtsCoolingDown(p, now));
  const oaCooling = oaRotated.filter((p) => isTtsCoolingDown(p, now));

  const effectivePrimary: TtsVendor =
    primary === "elevenlabs"
      ? elHealthy.length > 0 || oaHealthy.length === 0
        ? "elevenlabs"
        : "openai"
      : oaHealthy.length > 0 || elHealthy.length === 0
        ? "openai"
        : "elevenlabs";

  if (effectivePrimary === "elevenlabs" && elAll.length) ttsRr.elevenlabs++;
  if (effectivePrimary === "openai" && oaAll.length) ttsRr.openai++;

  if (effectivePrimary === "elevenlabs") {
    return [
      ...elHealthy.slice(0, 2),
      ...oaHealthy,
      ...elHealthy.slice(2),
      ...elCooling,
      ...oaCooling,
    ];
  }
  return [...oaHealthy, ...elHealthy, ...oaCooling, ...elCooling];
}
