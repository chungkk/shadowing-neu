import "server-only";
import { healthTargets, isDailyQuota, isKeyDisabled, markProviderFailure, noteQuota, rateLimitWaitMs, type LlmProvider, type WhisperProvider } from "./ai-providers";
import { getCached, setCached } from "./db";
import { dubEnabled, dubJson, type DubHealth } from "./dub";
import { summarize, type HealthGroup, type HealthProbe, type HealthReport, type ProbeState } from "./health-report";
import { alignEnabled, alignHealthy } from "./lesson-align";
import { getElevenLabsKeys, getElevenLabsTtsConfig, getOpenAiTtsConfig, getOpenAiTtsKeys, markTtsFailure } from "./tts-providers";

/**
 * Sức khoẻ AI (trang admin trên web và app): gọi thử thật từng key / dịch vụ bằng yêu cầu nhỏ nhất, rồi quy ra từng chức năng.
 * Chỉ chạy khi admin bấm nút — mỗi lần tốn 1 lượt của từng key. Không bao giờ trả key hay nguyên văn lỗi của nhà cung cấp ra ngoài.
 */
const KEY = "health:ai";
const TIMEOUT_MS = 15_000;
const MIN_INTERVAL_MS = 60_000;
const MIN_TTS_CHARS = 200; // ít hơn: chỉ còn đọc được vài câu

type Outcome = { state: ProbeState; note: string };

export function explain(status: number, body: string, retryAfter: string | null = null): Outcome {
  if (/detected_unusual_activity|account_suspended/i.test(body)) return { state: "bad", note: "Tài khoản bị nhà cung cấp khoá" };
  if (/quota_exceeded|exceeds your quota/i.test(body)) return { state: "limited", note: "Hết hạn mức tháng" };
  if (/insufficient_quota|credits are depleted/i.test(body) || status === 402) return { state: "bad", note: "Hết tiền trong tài khoản" };
  if (isKeyDisabled(status, body)) return { state: "bad", note: "Key sai hoặc bị khoá" };
  if (status === 429) {
    if (isDailyQuota(body)) return { state: "limited", note: "Hết lượt hôm nay, tự hồi trong 24 giờ" };
    const wait = rateLimitWaitMs(retryAfter, body);
    return { state: "limited", note: wait ? `Tạm hết lượt, chờ khoảng ${Math.max(1, Math.ceil(wait / 60_000))} phút` : "Tạm hết lượt, thử lại sau ít phút" };
  }
  if (status === 403) return { state: "bad", note: "Bị từ chối quyền truy cập (403)" };
  if (status === 404) return { state: "bad", note: "Model không còn (404)" };
  if (status >= 500) return { state: "bad", note: `Nhà cung cấp đang lỗi hoặc quá tải (${status})` };
  return { state: "bad", note: `Lỗi ${status}` };
}

async function probe(n: number, run: () => Promise<Outcome>): Promise<HealthProbe> {
  const t = Date.now();
  let r: Outcome;
  try {
    r = await run();
  } catch (e) {
    const name = (e as Error).name;
    r = { state: "bad", note: name === "TimeoutError" || name === "AbortError" ? `Không trả lời sau ${TIMEOUT_MS / 1000} giây` : "Không kết nối được" };
  }
  return { n, ...r, ms: Date.now() - t };
}

/** Chạy tối đa `limit` việc cùng lúc, giữ thứ tự */
async function pool<T>(items: T[], limit: number, fn: (item: T, i: number) => Promise<HealthProbe>): Promise<HealthProbe[]> {
  const out: HealthProbe[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

async function failed(res: Response, mark: (status: number, retryAfter: string | null, body: string) => void): Promise<Outcome> {
  const body = (await res.text().catch(() => "")).slice(0, 1000);
  const retryAfter = res.headers.get("retry-after");
  mark(res.status, retryAfter, body);
  return explain(res.status, body, retryAfter);
}

const probeChat = (p: LlmProvider, i: number) =>
  probe(i + 1, async () => {
    const res = await fetch(p.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${p.key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: p.model, messages: [{ role: "user", content: "Antworte nur mit: ok" }], max_completion_tokens: 300, ...p.extra }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    noteQuota(p, res.headers);
    if (!res.ok) return failed(res, (s, r, b) => markProviderFailure(p, s, r, Date.now(), b));
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    if (!data.choices?.[0]?.message?.content?.trim()) return { state: "bad", note: "Trả lời rỗng" };
    const [left, limit] = ["remaining", "limit"].map((k) => res.headers.get(`x-ratelimit-${k}-requests`));
    return { state: "ok", note: left && limit ? `Còn ${left}/${limit} lượt hôm nay` : "" };
  });

/** 1 giây WAV 16 kHz mono (tiếng bíp nhỏ) — đủ để biết Whisper có nhận việc không */
function testWav(): Blob {
  const n = 16_000;
  const b = Buffer.alloc(44 + n * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(n, 24);
  b.writeUInt32LE(n * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(3000 * Math.sin((2 * Math.PI * 440 * i) / n)), 44 + i * 2);
  return new Blob([new Uint8Array(b)], { type: "audio/wav" });
}

const probeWhisper = (p: WhisperProvider, i: number) =>
  probe(i + 1, async () => {
    const body = new FormData();
    body.append("file", testWav(), "test.wav");
    body.append("model", p.model);
    body.append("language", "de");
    const res = await fetch(p.url, { method: "POST", headers: p.key ? { Authorization: `Bearer ${p.key}` } : {}, body, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!res.ok) return failed(res, (s, r, b) => markProviderFailure(p, s, r, Date.now(), b));
    return { state: "ok", note: "" };
  });

const heard = async (res: Response): Promise<Outcome> => ((await res.arrayBuffer()).byteLength > 500 ? { state: "ok", note: "" } : { state: "bad", note: "Không tạo ra tiếng" });

const probeElevenLabs = (key: string, i: number) => {
  const { model, voice } = getElevenLabsTtsConfig();
  return probe(i + 1, async () => {
    const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text: "Ja.", model_id: model }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return failed(res, (s, r, b) => markTtsFailure({ vendor: "elevenlabs", key, model }, s, r, Date.now(), b));
    const r = await heard(res);
    if (r.state !== "ok") return r;
    // Số ký tự còn lại trong tháng (key không có quyền xem thì bỏ qua)
    const sub = (await fetch("https://api.elevenlabs.io/v1/user/subscription", { headers: { "xi-api-key": key }, signal: AbortSignal.timeout(5_000) })
      .then((x) => (x.ok ? x.json() : null))
      .catch(() => null)) as { character_count?: number; character_limit?: number } | null;
    if (!sub?.character_limit) return r;
    const left = Math.max(0, sub.character_limit - (sub.character_count ?? 0));
    const note = `Còn ${left.toLocaleString("vi-VN")} ký tự tháng này`;
    return left < MIN_TTS_CHARS ? { state: "limited", note: `Gần hết: ${note.toLowerCase()}` } : { state: "ok", note };
  });
};

const probeOpenAiTts = (key: string, i: number) => {
  const { model, voice } = getOpenAiTtsConfig();
  return probe(i + 1, async () => {
    const res = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, voice, input: "Ja.", response_format: "mp3" }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.ok ? heard(res) : failed(res, (s, r, b) => markTtsFailure({ vendor: "openai", key, model }, s, r, Date.now(), b));
  });
};

async function check(): Promise<HealthReport> {
  const at = Date.now();
  const t = healthTargets();
  const el = getElevenLabsKeys();
  const oa = getOpenAiTtsKeys();
  const group = async (id: string, name: string, model: string, probes: Promise<HealthProbe[]>): Promise<HealthGroup> => ({ id, name, model, probes: await probes });
  const whisperModels = [...new Set(t.whisper.map((p) => p.model))];
  const groups = await Promise.all([
    group("groqSmall", "Groq nhỏ", t.groqSmall[0]?.model ?? "", pool(t.groqSmall, 6, probeChat)),
    group("groqLarge", "Groq lớn", t.groqLarge[0]?.model ?? "", pool(t.groqLarge, 6, probeChat)),
    group("gemini", "Gemini", t.gemini[0]?.model ?? "", pool(t.gemini, 4, probeChat)),
    group("geminiBackup", "Gemini phụ", t.geminiBackup[0]?.model ?? "", pool(t.geminiBackup, 4, probeChat)),
    ...whisperModels.map((m) => group(`whisper:${m}`, m.includes("turbo") ? "Whisper turbo" : "Whisper", m, pool(t.whisper.filter((p) => p.model === m), 6, probeWhisper))),
    // Nhiều tài khoản chung 1 IP: gọi từ từ
    group("elevenlabs", "ElevenLabs", getElevenLabsTtsConfig().model, pool(el, 4, probeElevenLabs)),
    group("openaiTts", "OpenAI giọng đọc", getOpenAiTtsConfig().model, pool(oa, 2, probeOpenAiTts)),
    group("openai", "OpenAI", t.openai[0]?.model ?? "", pool(t.openai, 2, probeChat)),
    group(
      "align",
      "Dịch vụ canh chữ",
      "Trên VPS",
      pool(alignEnabled() ? [0] : [], 1, () => probe(1, async () => {
          const r = await alignHealthy();
          return { state: r.ok ? "ok" : "bad", note: r.note };
        })),
    ),
    group(
      "dub",
      "Dịch vụ thuyết minh",
      "Trên VPS",
      pool(dubEnabled() ? [0] : [], 1, () =>
        probe(1, async () => {
          const h = await dubJson<DubHealth>("/health", { timeoutMs: 8_000 });
          return h.ok && h.model_ready ? { state: "ok", note: "" } : { state: "bad", note: "Giọng đọc chưa sẵn sàng" };
        }),
      ),
    ),
  ]);
  return { at, tookMs: Date.now() - at, features: summarize(groups), groups: groups.filter((g) => g.probes.length) };
}

export const lastHealthReport = () => getCached<HealthReport>(KEY);

const g = globalThis as unknown as { __healthRunning?: Promise<HealthReport> };

/** Kiểm tra ngay. Đang chạy → dùng chung lượt đó; vừa kiểm tra xong chưa đầy 1 phút → trả kết quả đó */
export function runHealthCheck(): Promise<HealthReport> {
  const last = lastHealthReport();
  if (!g.__healthRunning && last && Date.now() - last.at < MIN_INTERVAL_MS) return Promise.resolve(last);
  return (g.__healthRunning ??= check()
    .then((r) => {
      setCached(KEY, r, null);
      return r;
    })
    .finally(() => {
      g.__healthRunning = undefined;
    }));
}
