import "server-only";

/**
 * Điều phối giọng đọc tiếng Đức (TTS) bằng ElevenLabs (API OpenAI đã bỏ 2027-01-01):
 * - Nhiều API key xoay vòng đều, tự dự phòng (failover) sang key khác khi gặp lỗi / 429 / hết hạn mức (quota_exceeded).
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

export const DEFAULT_ELEVENLABS_TTS_MODEL = "eleven_flash_v2_5";
// Alice - Clear, Engaging Educator (giọng premade có sẵn trên mọi tài khoản ElevenLabs, đọc đa ngôn ngữ tốt với language_code: "de")
export const DEFAULT_ELEVENLABS_VOICE_ID = "Xb7hH8MSUJpSbSDYk0k2";

export type TtsProvider = {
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

export function getElevenLabsTtsConfig(env: EnvLike = process.env): { model: string; voice: string } {
  return {
    model: env.ELEVENLABS_TTS_MODEL?.trim() || DEFAULT_ELEVENLABS_TTS_MODEL,
    voice: env.ELEVENLABS_VOICE_ID?.trim() || DEFAULT_ELEVENLABS_VOICE_ID,
  };
}

/**
 * Từ đơn / cụm ngắn (tối đa 3 từ): ElevenLabs dù có language_code "de" vẫn hay đọc kiểu tiếng Anh ("Winter", "Boot", "Student"…)
 * → server không tạo giọng mới, app / web đọc bằng giọng Đức có sẵn của máy.
 */
export const isShortText = (text: string) => text.trim().split(/\s+/).length <= 3;

// ---- Trạng thái cooldown & round-robin dùng chung trên globalThis ----

const ttsCooldown = ((globalThis as unknown as { __ttsCooldown?: Map<string, number> }).__ttsCooldown ??= new Map());

const ttsRr = ((globalThis as unknown as { __ttsRoundRobin?: { elevenlabs: number } }).__ttsRoundRobin ??= { elevenlabs: 0 });

export function resetTtsProviderStateForTests(): void {
  ttsCooldown.clear();
  ttsRr.elevenlabs = 0;
}

const keyCooldownId = (p: Pick<TtsProvider, "key">) => `key:${p.key}`;
const vendorCooldownId = (p: Pick<TtsProvider, "model">) => `overload:${p.model}`;

export const isTtsKeyExhaustedOrInvalid = (status: number, errorBody?: string) =>
  status === 401 ||
  status === 402 ||
  (!!errorBody &&
    /quota_exceeded|exceeds your quota|invalid_api_key|invalid api key|detected_unusual_activity|account_suspended|insufficient_quota|billing/i.test(
      errorBody,
    ));

export function markTtsFailure(
  p: Pick<TtsProvider, "key" | "model">,
  status: number,
  retryAfterHeader?: string | null,
  now = Date.now(),
  errorBody?: string,
): void {
  if (isTtsKeyExhaustedOrInvalid(status, errorBody)) {
    // Key sai, bị khoá hoặc hết hạn mức tháng (ElevenLabs free 10k credits) → nghỉ key này 6 giờ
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

export function isTtsCoolingDown(p: Pick<TtsProvider, "key" | "model">, now = Date.now()): boolean {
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

/** Kiểm tra thuần túy (KHÔNG tăng bộ đếm round-robin) xem server đã cấu hình giọng đọc chưa. */
export const hasAnyTtsProvider = (env: EnvLike = process.env): boolean => getElevenLabsKeys(env).length > 0;

/** Chuỗi mô tả trạng thái TTS cho `/admin/system` (tuyệt đối không lộ API key). */
export function describeActiveTtsProviders(env: EnvLike = process.env): string {
  const n = getElevenLabsKeys(env).length;
  if (!n) return "Chưa cấu hình (ElevenLabs)";
  return `Đang bật: ElevenLabs${n > 1 ? ` (${n} key)` : ""}`;
}

/** Các key ElevenLabs cho 1 lần tạo giọng đọc mới: xoay vòng đều 1..N, key đang cooldown bị đẩy xuống cuối. */
export function nextTtsProviders(env: EnvLike = process.env, now = Date.now()): TtsProvider[] {
  const all: TtsProvider[] = getElevenLabsKeys(env).map((key) => ({ key, ...getElevenLabsTtsConfig(env) }));
  if (!all.length) return [];
  const rotated = rotateItems(all, ttsRr.elevenlabs++);
  return [...rotated.filter((p) => !isTtsCoolingDown(p, now)), ...rotated.filter((p) => isTtsCoolingDown(p, now))];
}
