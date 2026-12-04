"use client";

import { useState } from "react";
import { Flag, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";

/**
 * Nút "Báo lỗi trong bài này": gửi qua POST /api/v1/feedback (kind = content), kèm đường dẫn bài.
 * Khách chưa đăng nhập vẫn gửi được; email để trả lời là tuỳ chọn.
 */
export default function ReportIssue({ path, title }: { path: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/v1/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "content",
          message: `[Cẩm nang] ${title}\n${path}\n\n${message.trim()}`,
          email,
          device: typeof navigator !== "undefined" ? navigator.userAgent : "",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Không gửi được, thử lại sau.");
      setState("sent");
      setMessage("");
    } catch (err) {
      setError((err as Error).message);
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <p role="status" className="alert alert-info text-sm">
        Cảm ơn bạn! Chúng tôi sẽ kiểm tra lại bài này theo văn bản luật và nguồn chính thức.
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 text-xs font-bold text-link hover:underline"
      >
        <Flag className="size-3.5" aria-hidden /> Báo lỗi trong bài này
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="surface flex flex-col gap-3 p-4" aria-label="Báo lỗi trong bài này">
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
        Thông tin nào sai hoặc đã cũ?
        <textarea
          required
          minLength={5}
          maxLength={4000}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ví dụ: Mức lệ phí ở mục 3 đã đổi từ tháng…, nguồn: …"
          className="input min-h-24 resize-y font-normal"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
        Email để chúng tôi trả lời (không bắt buộc)
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className="input font-normal"
        />
      </label>
      {state === "error" && (
        <p role="alert" className="text-sm font-semibold text-red-dark">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={state === "sending" || message.trim().length < 5}>
          <Send className="size-4" aria-hidden /> {state === "sending" ? "Đang gửi…" : "Gửi báo lỗi"}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Huỷ
        </Button>
      </div>
    </form>
  );
}
