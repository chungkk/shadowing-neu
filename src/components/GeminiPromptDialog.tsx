"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, X } from "lucide-react";
import { Button, IconButton, buttonVariants } from "@/components/ui/Button";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { clientApi } from "@/lib/client-api";

type Practice = { prompt: string; words: number; sentences: number };

/** "Luyện nói với Gemini" (chỉ người đã đăng nhập): câu lệnh do server ghép (luật + từ / câu đã lưu trong bài + phụ đề) → chép rồi dán vào Gemini */
export default function GeminiPromptDialog({ lessonId, onClose }: { lessonId: number; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useDialogFocus(panel, true);
  const [data, setData] = useState<Practice | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Tải lại mỗi lần mở để có cả từ / câu vừa lưu
  useEffect(() => {
    let alive = true;
    clientApi<Practice>(`/lessons/${lessonId}/practice-prompt`)
      .then((r) => alive && setData(r))
      .catch((e) => {
        if (!alive) return;
        setError(`Chưa tạo được câu lệnh: ${(e as Error).message}`);
        setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [lessonId, tries]);
  const retry = () => {
    setFailed(false);
    setError("");
    setTries((n) => n + 1);
  };
  const prompt = data?.prompt ?? "";

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setError("");
    } catch {
      area.current?.select();
      setError("Trình duyệt không cho chép tự động. Chữ đã được bôi đen, bạn hãy tự chép.");
    }
  };

  return (
    <div
      className="dialog-backdrop"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
        if (e.key !== "Tab") e.stopPropagation(); // phím tắt của màn học không chạy khi đang mở bảng này
      }}
    >
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="gemini-title" data-sec="de" className="dialog gap-3 outline-none">
        <div className="dialog-head">
          <h2 id="gemini-title" className="dialog-title">
            Luyện nói với Gemini
          </h2>
          <IconButton className="-mt-1 -mr-1 text-muted hover:text-foreground" onClick={onClose} title="Đóng (Esc)" aria-label="Đóng">
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="dialog-body">
          <p className="text-sm text-muted">Chép câu lệnh, dán vào Gemini rồi gửi. Khi Gemini báo sẵn sàng, bật chế độ nói (Live) rồi nói “bắt đầu”.</p>
          <p className="text-sm font-semibold" aria-live="polite">
            {failed ? null : !data ? (
              <span className="flex items-center gap-2 text-muted">
                <Loader2 className="size-4 animate-spin" /> Đang tạo câu lệnh…
              </span>
            ) : data.words + data.sentences > 0 ? (
              `Bài này có ${data.words} từ và ${data.sentences} câu đã lưu`
            ) : (
              "Bạn chưa lưu từ hay câu nào trong bài này, Gemini sẽ tự chọn từ trong bài."
            )}
          </p>
          <textarea ref={area} readOnly rows={9} value={prompt} aria-label="Câu lệnh để dán vào Gemini" className="input w-full resize-none text-base md:text-sm" />
          {error && (
            <p role="alert" className="alert alert-err">
              {error}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {failed ? (
              <Button size="lg" variant="primary" onClick={retry}>
                Thử lại
              </Button>
            ) : (
              <Button size="lg" variant={copied ? undefined : "primary"} disabled={!data} onClick={copy}>
                {copied ? <Check className="size-5" /> : <Copy className="size-5" />} {copied ? "Đã chép" : "Chép câu lệnh"}
              </Button>
            )}
            <a href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg", variant: copied ? "primary" : undefined })}>
              Mở Gemini <ExternalLink className="size-5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
