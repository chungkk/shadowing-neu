import "server-only";
import { hkdfSync, scrypt, type ScryptOptions } from "node:crypto";
import { isIP } from "node:net";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (
  pw: string,
  salt: Buffer,
  len: number,
  options: ScryptOptions,
) => Promise<Buffer>;

/**
 * Chuẩn hoá địa chỉ IP cho rate-limit:
 * - Gỡ tiền tố ::ffff: của IPv4-mapped IPv6
 * - IPv4 giữ nguyên
 * - IPv6 gom về dải mạng /64 (4 hextet đầu) để 1 máy chủ IPv6 không thể xoay hàng tỷ địa chỉ miễn phí
 */
export function normalizeIp(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "unknown";
  if (trimmed === "local" || trimmed === "unknown") return trimmed;

  const noZone = trimmed.includes("%") ? trimmed.slice(0, trimmed.indexOf("%")) : trimmed;
  if (/^::ffff:/i.test(noZone)) {
    const v4 = noZone.slice(7);
    if (isIP(v4) === 4) return v4;
  }

  const ver = isIP(noZone);
  if (ver === 4) return noZone;
  if (ver !== 6) return noZone.slice(0, 64);

  const lower = noZone.toLowerCase();
  const [leftRaw, rightRaw] = lower.split("::");
  const parseParts = (part: string): string[] => {
    if (!part) return [];
    const tokens = part.split(":");
    const out: string[] = [];
    for (const tok of tokens) {
      if (tok.includes(".")) {
        const octets = tok.split(".").map((n) => Number(n));
        if (octets.length === 4 && octets.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
          out.push(((octets[0] << 8) | octets[1]).toString(16));
          out.push(((octets[2] << 8) | octets[3]).toString(16));
        }
      } else if (tok) {
        out.push(Number.parseInt(tok, 16).toString(16));
      }
    }
    return out;
  };

  const left = parseParts(leftRaw ?? "");
  const right = rightRaw !== undefined ? parseParts(rightRaw) : [];
  const missing = rightRaw !== undefined ? Math.max(0, 8 - left.length - right.length) : 0;
  const full = [...left, ...Array<string>(missing).fill("0"), ...right];
  if (full.length < 4) return lower.slice(0, 64);
  return `${full[0]}:${full[1]}:${full[2]}:${full[3]}::/64`;
}

/**
 * Lấy IP thật từ cuối danh sách X-Forwarded-For theo TRUSTED_PROXY_HOPS (chống giả mạo phần đầu)
 * rồi chuẩn hoá (gom IPv6 /64).
 */
export function extractClientIp(
  forwardedFor: string | null | undefined,
  realIp?: string | null,
  fallback = "local",
  trustedHops = Number(process.env.TRUSTED_PROXY_HOPS) || 1,
): string {
  const ips = forwardedFor
    ? forwardedFor
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  const hops = Math.max(1, Math.floor(Number.isFinite(trustedHops) ? trustedHops : 1));
  const picked = ips[Math.max(0, ips.length - hops)] || realIp?.trim() || fallback;
  if (picked === "local" || picked === "unknown") return picked;
  return normalizeIp(picked);
}

/**
 * Dọn Map có giới hạn cứng (tránh phình RAM / O(N²) khi bị bắn hàng vạn khóa mới chưa hết hạn).
 * - Chỉ quét xoá mục hết hạn tối đa 1 lần mỗi `pruneIntervalMs` khi Map vượt nửa trần.
 * - Nếu vẫn chạm trần `maxEntries`, đuổi các mục cũ nhất ở đầu Map theo O(1).
 */
export function evictBoundedMap<K, V>(
  map: Map<K, V>,
  maxEntries: number,
  isExpired: (value: V, now: number) => boolean,
  state: { lastPrune: number },
  pruneIntervalMs = 10_000,
  now = Date.now(),
): void {
  if (map.size >= Math.floor(maxEntries * 0.5) && now - state.lastPrune >= pruneIntervalMs) {
    state.lastPrune = now;
    for (const [k, v] of map) {
      if (isExpired(v, now)) map.delete(k);
    }
  }
  while (map.size >= maxEntries) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export type WindowHitResult = {
  allowed: boolean;
  count: number;
  remaining: number;
  resetAt: number;
};

/** Bộ đếm cửa sổ cố định có trần bộ nhớ cứng O(1) */
export class BoundedWindowCounter {
  private readonly map = new Map<string, { n: number; reset: number }>();
  private readonly pruneState = { lastPrune: 0 };
  private readonly maxEntries: number;
  private readonly pruneIntervalMs: number;

  constructor(maxEntries: number, pruneIntervalMs = 10_000) {
    this.maxEntries = Math.max(1, maxEntries);
    this.pruneIntervalMs = pruneIntervalMs;
  }

  get size(): number {
    return this.map.size;
  }

  clear(): void {
    this.map.clear();
    this.pruneState.lastPrune = 0;
  }

  hit(key: string, max: number, windowMs: number, now = Date.now()): WindowHitResult {
    const existing = this.map.get(key);
    if (existing && existing.reset > now) {
      existing.n += 1;
      return {
        allowed: existing.n <= max,
        count: existing.n,
        remaining: Math.max(0, max - existing.n),
        resetAt: existing.reset,
      };
    }

    if (existing) this.map.delete(key);
    evictBoundedMap(this.map, this.maxEntries, (v, t) => v.reset <= t, this.pruneState, this.pruneIntervalMs, now);
    const resetAt = now + windowMs;
    this.map.set(key, { n: 1, reset: resetAt });
    return {
      allowed: 1 <= max,
      count: 1,
      remaining: Math.max(0, max - 1),
      resetAt,
    };
  }

  allow(key: string, max: number, windowMs: number, now = Date.now()): boolean {
    return this.hit(key, max, windowMs, now).allowed;
  }
}

/** Lỗi quá tải hàng đợi băm mật khẩu (tránh nghẽn libuv threadpool / tràn RAM) */
export class AuthBusyError extends Error {
  constructor(message = "Máy chủ đang bận xử lý đăng nhập, vui lòng thử lại sau vài giây.") {
    super(message);
    this.name = "AuthBusyError";
  }
}

export type ScryptGate = {
  run: (pw: string, salt: Buffer, len: number, options: ScryptOptions) => Promise<Buffer>;
  stats: () => { active: number; queued: number; maxActive: number; maxQueue: number };
};

/** Hàng đợi giới hạn số lượt scrypt chạy song song toàn tiến trình */
export function createScryptGate(maxActive = 4, maxQueue = 32): ScryptGate {
  const capActive = Math.max(1, Math.floor(maxActive));
  const capQueue = Math.max(0, Math.floor(maxQueue));
  let active = 0;
  const queue: Array<() => void> = [];

  const release = () => {
    active = Math.max(0, active - 1);
    const next = queue.shift();
    if (next) next();
  };

  const acquire = (): Promise<void> => {
    if (active < capActive) {
      active += 1;
      return Promise.resolve();
    }
    if (queue.length >= capQueue) {
      return Promise.reject(new AuthBusyError());
    }
    return new Promise<void>((resolve) => {
      queue.push(() => {
        active += 1;
        resolve();
      });
    });
  };

  return {
    async run(pw, salt, len, options) {
      await acquire();
      try {
        return await scryptAsync(pw, salt, len, options);
      } finally {
        release();
      }
    },
    stats: () => ({ active, queued: queue.length, maxActive: capActive, maxQueue: capQueue }),
  };
}

/** Dẫn xuất khoá HMAC riêng 256-bit theo mục đích bằng HKDF-SHA256 */
export function derivePurposeKey(baseSecret: string, saltSecret: string, purpose: string): Buffer {
  return Buffer.from(hkdfSync("sha256", baseSecret, saltSecret, `hallovn:${purpose}:v1`, 32));
}

/**
 * Kiểm tra request dùng cookie phiên (không có Authorization: Bearer) có cùng nguồn gốc an toàn hay không:
 * - Có Origin: bắt buộc khớp đúng host hiện tại (chặn cross-site, subdomain khác, chrome-extension://, Origin: null).
 * - Không có Origin: cho phép same-origin / none / top-level GET navigation (Sec-Fetch-Mode: navigate);
 *   từ chối cross-site hoặc same-site fetch/subresource không có Origin khớp.
 */
export function isSameOriginCookieAllowed(info: {
  origin?: string | null;
  host?: string | null;
  forwardedHost?: string | null;
  secFetchSite?: string | null;
  secFetchMode?: string | null;
}): boolean {
  const effectiveHost = (info.forwardedHost ?? info.host ?? "").split(",")[0].trim().toLowerCase();
  const origin = info.origin?.trim();

  if (origin) {
    if (origin === "null" || !effectiveHost) return false;
    try {
      const parsed = new URL(origin);
      return parsed.host.toLowerCase() === effectiveHost;
    } catch {
      return false;
    }
  }

  const site = info.secFetchSite?.trim().toLowerCase();
  if (!site || site === "same-origin" || site === "none") return true;
  if (info.secFetchMode?.trim().toLowerCase() === "navigate") return true;
  return false;
}
