import "server-only";
import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import WebSocket from "ws";
import { DUB_TTS_DIR, noteDubTtsCacheWrite, touchDubTtsFile } from "./dub-tts-cache";

export const EDGE_VI_VOICES = {
  "edge:vi-VN-NamMinhNeural": "vi-VN-NamMinhNeural",
  "edge:vi-VN-HoaiMyNeural": "vi-VN-HoaiMyNeural",
} as const;

export type EdgeVoiceId = keyof typeof EDGE_VI_VOICES;

export function isEdgeVoice(v: string): v is EdgeVoiceId {
  return v in EDGE_VI_VOICES;
}

export const EDGE_TTS_MAX_CHARS = 600;

const TRUSTED_CLIENT_TOKEN = "6A5AA1D4EAFF4E9FB37E23D68491D6F4";
const WSS_URL = "wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1";
const SEC_MS_GEC_VERSION = "2-143.0.3650.96";
const EDGE_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0";
const EDGE_ORIGIN = "chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold";
const OUTPUT_FORMAT = "audio-24khz-48kbitrate-mono-mp3";
const AUDIO_DELIM = Buffer.from("Path:audio\r\n");

// Sec-MS-GEC v2 (CS64 checksum + SHA-256)
const EDGE_COPYRIGHT = "Copyright (C) Microsoft Corporation. All rights reserved.";
const SWAP_FIRST = { swappedWord: 0xef0569fb, swappedSum: 0x76f50f34, swappedProduct: 0xc3efea97 };
const SWAP_SECOND = { swappedWord: 0xc31713db, swappedSum: 0x1881ce3c, swappedProduct: 0x35bd1ec9 };
const MIX_FIRST = [0xcf98b111, 0x87085b9f, 0x12ceb96d, 0x257e1d83];
const MIX_SECOND = [0xa27416f5, 0xd38396ff, 0x7c932b89, 0xbfa49f69];

let clockOffsetMs = 0;

function swapHalves(v: number): number {
  return ((v << 16) | (v >>> 16)) >>> 0;
}

function swapTerm(word: number, key: number, m: { swappedWord: number; swappedSum: number; swappedProduct: number }): number {
  const sum = Math.imul(word, key) + Math.imul(swapHalves(word), m.swappedWord);
  const prod = Math.imul(swapHalves(sum), m.swappedSum) >>> 0;
  return (Math.imul(swapHalves(prod), m.swappedProduct) + prod) >>> 0;
}

function swapAndMultiply(value: number, mults: number[]): number {
  let v = value;
  for (const m of mults) v = Math.imul(swapHalves(v), m) >>> 0;
  return v;
}

function cs64(message: Uint8Array, digest: Buffer): Uint8Array {
  const firstKey = (digest.readUInt32LE(0) | 1) >>> 0;
  const secondKey = (digest.readUInt32LE(4) | 1) >>> 0;
  const padded = new Uint8Array(Math.ceil(message.length / 8) * 8);
  padded.set(message);
  const words = new DataView(padded.buffer);
  let swapSum = 0;
  let lastSwap = 0;
  let mix = 0;
  let mixSum = 0;
  for (let offset = 0; offset < padded.length; offset += 8) {
    const firstWord = words.getUint32(offset, true);
    const secondWord = words.getUint32(offset + 4, true);
    const firstSwap = swapTerm(firstWord, firstKey, SWAP_FIRST);
    lastSwap = swapTerm(secondWord, secondKey, SWAP_SECOND);
    swapSum = (swapSum + firstSwap + lastSwap) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + firstWord, firstKey), MIX_FIRST);
    mixSum = (mixSum + mix) >>> 0;
    mix = swapAndMultiply(Math.imul(mix + secondWord, secondKey), MIX_SECOND);
    mixSum = (mixSum + mix) >>> 0;
  }
  const out = new Uint8Array(8);
  const view = new DataView(out.buffer);
  view.setUint32(0, lastSwap ^ mix, true);
  view.setUint32(4, swapSum ^ mixSum, true);
  return out;
}

function generateSecMsGec(): string {
  const ticks = Math.floor((Date.now() + clockOffsetMs) / 1000) + 11644473600;
  const rounded = ticks - (ticks % 300);
  const windowsTicks = rounded * 10000000;
  const msg = Buffer.from(`${EDGE_COPYRIGHT}${windowsTicks}${TRUSTED_CLIENT_TOKEN}`, "utf8");
  const digest = createHash("sha256").update(msg).digest();
  const csum = Buffer.from(cs64(msg, digest)).toString("hex").toUpperCase();
  return `${csum}-${digest.toString("hex").toUpperCase()}`;
}

function escapeXml(s: string): string {
  return s
    // Loại bỏ ký tự điều khiển bất hợp lệ trong XML 1.0 (tránh Edge TTS từ chối SSML)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, " ")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

const pending = new Map<string, Promise<Buffer>>();

/** Làm tròn tốc độ về bội 0.05 trong [0.85, 1.45] để tăng tỷ lệ trùng cache */
export function normalizeEdgeSpeed(speed: number): number {
  const clamped = Math.min(1.45, Math.max(0.85, Number.isFinite(speed) ? speed : 1.15));
  return Math.round(clamped * 20) / 20;
}

function toRateStr(speed: number): string {
  const pct = Math.round((speed - 1) * 100);
  return `${pct >= 0 ? "+" : ""}${pct}%`;
}

function cacheFileFor(voiceId: EdgeVoiceId, speed: number, text: string): string {
  const key = createHash("sha1").update(`edge|${voiceId}|${speed.toFixed(2)}|${text}`).digest("hex");
  return path.join(DUB_TTS_DIR, `${key}.mp3`);
}

const MAX_MEM_EDGE = 64;
const eg = globalThis as unknown as {
  __edgeMemCache?: Map<string, Buffer>;
  __edgeWarmingCount?: number;
};
const memCache = (eg.__edgeMemCache ??= new Map());

function putEdgeMemCache(key: string, buf: Buffer) {
  if (memCache.has(key)) memCache.delete(key);
  memCache.set(key, buf);
  while (memCache.size > MAX_MEM_EDGE) {
    const oldest = memCache.keys().next().value;
    if (oldest !== undefined) memCache.delete(oldest);
    else break;
  }
}

export function hasEdgeDubSpeech(voiceId: EdgeVoiceId, speed: number, text: string): boolean {
  const file = cacheFileFor(voiceId, normalizeEdgeSpeed(speed), text.replace(/\s+/g, " ").trim());
  return memCache.has(file) || fs.existsSync(file);
}

export async function hasEdgeDubSpeechAsync(voiceId: EdgeVoiceId, speed: number, text: string): Promise<boolean> {
  const file = cacheFileFor(voiceId, normalizeEdgeSpeed(speed), text.replace(/\s+/g, " ").trim());
  if (memCache.has(file)) return true;
  try {
    await fs.promises.access(file);
    return true;
  } catch {
    return false;
  }
}

export function isEdgeDubPending(voiceId: EdgeVoiceId, speed: number, text: string): boolean {
  const file = cacheFileFor(voiceId, normalizeEdgeSpeed(speed), text.replace(/\s+/g, " ").trim());
  return pending.has(file);
}

type PooledConn = {
  ws: WebSocket;
  turns: number;
  idleTimer: ReturnType<typeof setTimeout> | null;
};

const MAX_POOL = 6;
const IDLE_TTL_MS = 60_000;
const MAX_TURNS = 30;
const HANDSHAKE_TIMEOUT_MS = 5_500;
const TURN_TIMEOUT_MS = 6_500;

const ge = globalThis as unknown as { __edgeTtsPool?: PooledConn[] };
const idlePool = (ge.__edgeTtsPool ??= []);

function closeConn(conn: PooledConn) {
  if (conn.idleTimer) {
    clearTimeout(conn.idleTimer);
    conn.idleTimer = null;
  }
  try {
    if (conn.ws.readyState === WebSocket.OPEN) conn.ws.close();
    else conn.ws.terminate();
  } catch {}
}

function removeFromPool(conn: PooledConn) {
  const i = idlePool.indexOf(conn);
  if (i !== -1) idlePool.splice(i, 1);
  if (conn.idleTimer) {
    clearTimeout(conn.idleTimer);
    conn.idleTimer = null;
  }
}

function openEdgeSocket(allowClockRetry = true): Promise<PooledConn> {
  const connId = randomBytes(16).toString("hex");
  const url = `${WSS_URL}?TrustedClientToken=${TRUSTED_CLIENT_TOKEN}&Sec-MS-GEC=${generateSecMsGec()}&Sec-MS-GEC-Version=${SEC_MS_GEC_VERSION}&ConnectionId=${connId}`;

  return new Promise<PooledConn>((resolve, reject) => {
    let settled = false;
    const ws = new WebSocket(url, {
      headers: {
        "User-Agent": EDGE_UA,
        Origin: EDGE_ORIGIN,
      },
      handshakeTimeout: HANDSHAKE_TIMEOUT_MS,
    });

    const timer = setTimeout(() => {
      done(new Error("Edge TTS kết nối quá lâu."));
    }, HANDSHAKE_TIMEOUT_MS + 500);

    const done = (err: Error | null, conn?: PooledConn) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (err) {
        try {
          ws.terminate();
        } catch {}
        reject(err);
      } else {
        resolve(conn!);
      }
    };

    ws.once("unexpected-response", (req, res) => {
      const status = res.statusCode ?? 0;
      const serverDate = typeof res.headers.date === "string" ? Date.parse(res.headers.date) : NaN;
      req.destroy();
      res.destroy();
      if (allowClockRetry && status === 403 && Number.isFinite(serverDate)) {
        clockOffsetMs = serverDate - Date.now();
        settled = true;
        clearTimeout(timer);
        openEdgeSocket(false).then(resolve, reject);
        return;
      }
      done(new Error(`Edge TTS từ chối kết nối (HTTP ${status}).`));
    });

    ws.once("open", () => {
      const configMsg =
        `Content-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
        JSON.stringify({
          context: {
            synthesis: {
              audio: {
                metadataoptions: { sentenceBoundaryEnabled: "false", wordBoundaryEnabled: "false" },
                outputFormat: OUTPUT_FORMAT,
              },
            },
          },
        });
      try {
        ws.send(configMsg);
        done(null, { ws, turns: 0, idleTimer: null });
      } catch (e) {
        done(e instanceof Error ? e : new Error("Edge TTS lỗi gửi cấu hình."));
      }
    });

    ws.once("error", (err) => {
      done(new Error(`Edge TTS lỗi kết nối: ${err.message}`));
    });

    ws.once("close", () => {
      done(new Error("Edge TTS đóng kết nối trước khi sẵn sàng."));
    });
  });
}

async function acquireEdgeSocket(): Promise<{ conn: PooledConn; reused: boolean }> {
  while (idlePool.length) {
    const conn = idlePool.pop()!;
    if (conn.idleTimer) {
      clearTimeout(conn.idleTimer);
      conn.idleTimer = null;
    }
    conn.ws.removeAllListeners("close");
    conn.ws.removeAllListeners("error");
    if (conn.ws.readyState === WebSocket.OPEN && conn.turns < MAX_TURNS) {
      return { conn, reused: true };
    }
    closeConn(conn);
  }
  return { conn: await openEdgeSocket(), reused: false };
}

function releaseEdgeSocket(conn: PooledConn) {
  conn.ws.removeAllListeners("message");
  conn.ws.removeAllListeners("close");
  conn.ws.removeAllListeners("error");
  if (conn.ws.readyState !== WebSocket.OPEN || conn.turns >= MAX_TURNS || idlePool.length >= MAX_POOL) {
    closeConn(conn);
    return;
  }
  conn.idleTimer = setTimeout(() => {
    removeFromPool(conn);
    closeConn(conn);
  }, IDLE_TTL_MS);
  conn.ws.once("close", () => removeFromPool(conn));
  conn.ws.once("error", () => {
    removeFromPool(conn);
    closeConn(conn);
  });
  idlePool.push(conn);
}

function synthesizeOnSocket(conn: PooledConn, voiceName: string, rate: string, text: string): Promise<Buffer> {
  const reqId = randomBytes(16).toString("hex");
  const { ws } = conn;
  return new Promise<Buffer>((resolve, reject) => {
    let settled = false;
    const chunks: Buffer[] = [];

    const cleanup = () => {
      ws.removeListener("message", onMessage);
      ws.removeListener("error", onError);
      ws.removeListener("close", onClose);
      clearTimeout(timer);
    };

    const finish = (err: Error | null, data?: Buffer) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (err) {
        closeConn(conn);
        reject(err);
      } else {
        conn.turns += 1;
        releaseEdgeSocket(conn);
        resolve(data!);
      }
    };

    const timer = setTimeout(() => {
      finish(new Error("Edge TTS hết thời gian chờ."));
    }, TURN_TIMEOUT_MS);

    const onMessage = (raw: WebSocket.RawData, isBinary: boolean) => {
      if (isBinary) {
        const buf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw as ArrayBuffer);
        const idx = buf.indexOf(AUDIO_DELIM);
        if (idx !== -1) {
          const payload = buf.subarray(idx + AUDIO_DELIM.length);
          if (payload.length) chunks.push(payload);
        }
      } else {
        const msg = raw.toString();
        if (msg.includes("Path:turn.end")) {
          const out = Buffer.concat(chunks);
          if (!out.length) finish(new Error("Edge TTS trả về âm thanh rỗng."));
          else finish(null, out);
        }
      }
    };

    const onError = (err: Error) => {
      finish(new Error(`Edge TTS lỗi kết nối: ${err.message}`));
    };

    const onClose = () => {
      const out = Buffer.concat(chunks);
      if (out.length) {
        if (!settled) {
          settled = true;
          cleanup();
          closeConn(conn);
          resolve(out);
        }
      } else {
        finish(new Error("Edge TTS đóng kết nối trước khi hoàn tất."));
      }
    };

    ws.on("message", onMessage);
    ws.on("error", onError);
    ws.on("close", onClose);

    const ssml =
      `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="vi-VN">` +
      `<voice name="${voiceName}"><prosody pitch="+0Hz" rate="${rate}" volume="+0%">${escapeXml(text)}</prosody></voice>` +
      `</speak>`;
    const ssmlMsg = `X-RequestId:${reqId}\r\nContent-Type:application/ssml+xml\r\nPath:ssml\r\n\r\n${ssml}`;
    try {
      ws.send(ssmlMsg);
    } catch (e) {
      finish(e instanceof Error ? e : new Error("Edge TTS lỗi gửi yêu cầu."));
    }
  });
}

async function runEdgeOnce(voiceName: string, rate: string, text: string): Promise<Buffer> {
  const { conn, reused } = await acquireEdgeSocket();
  try {
    return await synthesizeOnSocket(conn, voiceName, rate, text);
  } catch (e) {
    if (!reused) throw e;
    const fresh = await openEdgeSocket();
    return synthesizeOnSocket(fresh, voiceName, rate, text);
  }
}

/** Mở sẵn kết nối WebSocket Edge TTS khi bắt đầu chuẩn bị phụ đề để giảm ~200–400ms TLS handshake ở câu đầu tiên. */
export function warmEdgeSocket(targetCount = 2): void {
  const current = idlePool.length + (eg.__edgeWarmingCount ?? 0);
  const needed = Math.min(MAX_POOL, Math.max(0, targetCount - current));
  for (let i = 0; i < needed; i++) {
    eg.__edgeWarmingCount = (eg.__edgeWarmingCount ?? 0) + 1;
    void openEdgeSocket()
      .then((conn) => releaseEdgeSocket(conn))
      .catch(() => {})
      .finally(() => {
        eg.__edgeWarmingCount = Math.max(0, (eg.__edgeWarmingCount ?? 1) - 1);
      });
  }
}

async function writeEdgeDiskCacheAsync(file: string, audio: Buffer): Promise<void> {
  try {
    await fs.promises.mkdir(DUB_TTS_DIR, { recursive: true });
    // Ghi file tạm rồi rename (atomic) để tránh lưu file MP3 cụt/hỏng vào cache nếu lỗi giữa chừng
    const tmp = `${file}.${process.pid}.${randomBytes(4).toString("hex")}.tmp`;
    try {
      await fs.promises.writeFile(tmp, audio);
      await fs.promises.rename(tmp, file);
      noteDubTtsCacheWrite(audio.byteLength);
    } catch {
      await fs.promises.rm(tmp, { force: true }).catch(() => {});
    }
  } catch {}
}

/** Tạo (hoặc lấy từ cache RAM / đĩa) MP3 tiếng Việt bằng Microsoft Edge Neural TTS (miễn phí, 0đ). */
export async function synthesizeEdgeDub(text: string, voiceId: EdgeVoiceId, speed = 1.15): Promise<Buffer> {
  const clean = text.replace(/\s+/g, " ").trim();
  const spd = normalizeEdgeSpeed(speed);
  const file = cacheFileFor(voiceId, spd, clean);

  const memHit = memCache.get(file);
  if (memHit) {
    putEdgeMemCache(file, memHit);
    return memHit;
  }

  try {
    const data = await fs.promises.readFile(file);
    putEdgeMemCache(file, data);
    touchDubTtsFile(file);
    return data;
  } catch {}

  let job = pending.get(file);
  if (!job) {
    const voiceName = EDGE_VI_VOICES[voiceId];
    const rate = toRateStr(spd);
    job = (async () => {
      let lastErr: unknown;
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const audio = await runEdgeOnce(voiceName, rate, clean);
          putEdgeMemCache(file, audio);
          void writeEdgeDiskCacheAsync(file, audio);
          return audio;
        } catch (e) {
          lastErr = e;
        }
      }
      throw lastErr instanceof Error ? lastErr : new Error("Không tạo được giọng đọc Edge TTS.");
    })().finally(() => pending.delete(file));
    pending.set(file, job);
  }
  return job;
}
