import "server-only";
import { envAdminEmail } from "./auth";
import { mailConfigured, sendMail } from "./mail";

const HOUR = 60 * 60 * 1000;
const MAX_PER_HOUR = 10;

const g = globalThis as unknown as { __errSeen?: Map<string, number>; __errSent?: number[] };
const seen = (g.__errSeen ??= new Map());

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Gửi email báo lỗi server cho admin (có chống spam). Không bao giờ ném lỗi. */
export async function reportServerError(
  err: unknown,
  request: { path: string; method: string; headers: Record<string, string | string[] | undefined> },
  context: { routePath: string; routeType: string },
) {
  try {
    const to = envAdminEmail();
    if (!to || !mailConfigured()) return;

    const message = err instanceof Error ? err.message : String(err);
    const digest = typeof err === "object" && err && "digest" in err ? String(err.digest) : "";
    // Lỗi điều hướng nội bộ của Next (redirect/notFound) không phải lỗi thật
    if (/^NEXT_(REDIRECT|HTTP_ERROR_FALLBACK|NOT_FOUND)/.test(digest) || /^NEXT_(REDIRECT|NOT_FOUND)/.test(message)) return;

    const now = Date.now();
    const key = `${context.routePath}|${message.slice(0, 200)}`;
    if ((seen.get(key) ?? 0) > now - HOUR) return;
    const sent = (g.__errSent = (g.__errSent ?? []).filter((t) => t > now - HOUR));
    if (sent.length >= MAX_PER_HOUR) return;
    seen.set(key, now);
    sent.push(now);
    if (seen.size > 500) for (const [k, t] of seen) if (t <= now - HOUR) seen.delete(k);

    const ua = request.headers["user-agent"];
    const stack = err instanceof Error && err.stack ? err.stack.split("\n").slice(0, 12).join("\n") : "";
    const text = [
      `Lỗi server trên HalloVN lúc ${new Date(now).toISOString()}`,
      "",
      `${request.method} ${request.path}`,
      `Route: ${context.routePath} (${context.routeType})`,
      digest ? `Digest: ${digest}` : null,
      ua ? `User-Agent: ${Array.isArray(ua) ? ua[0] : ua}` : null,
      "",
      message,
      "",
      stack,
    ]
      .filter((l) => l !== null)
      .join("\n");

    await sendMail({
      to,
      subject: `[HalloVN lỗi] ${context.routePath}: ${message.slice(0, 80)}`,
      text,
      html: `<pre style="font:13px/1.5 ui-monospace,monospace;white-space:pre-wrap">${esc(text)}</pre>`,
    });
  } catch (e) {
    console.error("[error-report] gửi email báo lỗi thất bại:", e);
  }
}
