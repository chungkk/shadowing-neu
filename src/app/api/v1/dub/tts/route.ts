import { getCurrentUser } from "@/lib/auth";
import {
  EDGE_TTS_MAX_CHARS,
  hasEdgeDubSpeechAsync,
  isEdgeVoice,
  normalizeEdgeSpeed,
  synthesizeEdgeDub,
} from "@/lib/edge-tts";
import { PiperBusyError, hasPiperDubSpeechAsync, isServerPiperVoice, promotePiperDub, synthesizePiperDub } from "@/lib/piper-tts";
import { toForeignLang } from "@/lib/kokoro-vi/frontend";
import { allow, clientIp } from "@/lib/rate-limit";

const WINDOW_MS = 10 * 60_000;

const STATIC_ALLOWED_ORIGINS = new Set([
  "https://hallovn.de",
  "https://www.hallovn.de",
  "https://ckk.pro",
  "https://www.ckk.pro",
  "https://www.youtube.com",
  "https://m.youtube.com",
]);

function resolveCorsOrigin(req: Request): string | null {
  const origin = req.headers.get("origin")?.trim();
  if (!origin) return null;
  if (STATIC_ALLOWED_ORIGINS.has(origin)) return origin;

  const extId = process.env.CHROME_EXTENSION_ID?.trim();
  if (extId && origin === `chrome-extension://${extId}`) return origin;

  const extra = process.env.DUB_ALLOWED_ORIGINS;
  if (extra) {
    for (const item of extra.split(",")) {
      if (item.trim() === origin) return origin;
    }
  }

  if (process.env.NODE_ENV !== "production" && /^http:\/\/(localhost|127\.0\.0\.1):\d{1,5}$/.test(origin)) {
    return origin;
  }
  return null;
}

function ttsCorsHeaders(req: Request): Record<string, string> {
  const allowed = resolveCorsOrigin(req);
  if (!allowed) return { Vary: "Origin" };
  return {
    "Access-Control-Allow-Origin": allowed,
    "Access-Control-Expose-Headers": "X-TTS-Cache, Retry-After",
    Vary: "Origin",
  };
}

function ttsFail(req: Request, error: string, status = 400, extraHeaders?: Record<string, string>) {
  return Response.json(
    { error },
    {
      status,
      headers: {
        ...ttsCorsHeaders(req),
        ...extraHeaders,
      },
    },
  );
}

export async function OPTIONS(req: Request) {
  return new Response(null, {
    status: 204,
    headers: {
      ...ttsCorsHeaders(req),
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Max-Age": "86400",
    },
  });
}

/**
 * GET /api/v1/dub/tts?v=edge:vi-VN-NamMinhNeural|piper:adam_bua&s=1.15&l=de&t=...
 * Đọc từng câu thuyết minh tiếng Việt (Edge Neural TTS hoặc Piper ONNX Adam/Lạc Phi, có cache đĩa + HTTP cache).
 * `l` = ngôn ngữ gốc của video (de|en): Piper đọc tên riêng / từ nước ngoài trong câu theo kiểu Đức hay Anh.
 */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const voice = (searchParams.get("v") ?? "").trim();
  const text = (searchParams.get("t") ?? "").replace(/\s+/g, " ").trim();
  const speed = normalizeEdgeSpeed(Number(searchParams.get("s") ?? "1.15"));
  const priority = searchParams.get("p") === "1" ? "urgent" : "normal";
  const lang = toForeignLang(searchParams.get("l"));

  const edgeVoice = isEdgeVoice(voice) ? voice : null;
  const piperVoice = !edgeVoice && isServerPiperVoice(voice) ? voice : null;
  if (!edgeVoice && !piperVoice) return ttsFail(req, "Giọng đọc không hợp lệ.");
  if (!text) return ttsFail(req, "Thiếu câu cần đọc.");
  if (text.length > EDGE_TTS_MAX_CHARS) return ttsFail(req, "Câu quá dài.", 413);

  if (searchParams.get("promote") === "1") {
    if (piperVoice) promotePiperDub(piperVoice, speed, text, lang);
    return new Response(null, {
      status: 204,
      headers: {
        ...ttsCorsHeaders(req),
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    // Cache hit trên đĩa → trả ngay, không tính hạn mức (kiểm tra bất đồng bộ để không chặn Event Loop)
    const cachedOnDisk = edgeVoice
      ? await hasEdgeDubSpeechAsync(edgeVoice, speed, text)
      : await hasPiperDubSpeechAsync(piperVoice!, speed, text, lang);
    if (!cachedOnDisk) {
      const user = await getCurrentUser();
      if (user?.role !== "admin") {
        const key = user ? `u:${user.id}` : `ip:${await clientIp()}`;
        if (!allow(`dubtts:${key}`, user ? 900 : 400, WINDOW_MS)) {
          return ttsFail(req, "Bạn tạo giọng đọc quá nhanh trong thời gian ngắn, thử lại sau ít phút nhé.", 429);
        }
      }
    }

    const audio = edgeVoice
      ? await synthesizeEdgeDub(text, edgeVoice, speed)
      : await synthesizePiperDub(text, piperVoice!, speed, { priority, signal: req.signal, lang });
    return new Response(new Uint8Array(audio), {
      headers: {
        "Content-Type": edgeVoice ? "audio/mpeg" : "audio/wav",
        "Content-Length": String(audio.byteLength),
        "Cache-Control": "public, max-age=604800, immutable",
        ...ttsCorsHeaders(req),
        "X-TTS-Cache": cachedOnDisk ? "HIT" : "MISS",
      },
    });
  } catch (e) {
    if (e instanceof PiperBusyError) {
      return ttsFail(req, e.message, 503, { "Retry-After": "2" });
    }
    console.error("[dub/tts]", e);
    return ttsFail(req, (e as Error).message || "Không tạo được giọng đọc.", 502);
  }
}
