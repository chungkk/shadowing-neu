"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, X } from "lucide-react";
import { Button, IconButton, buttonVariants } from "@/components/ui/Button";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { clientApi } from "@/lib/client-api";

type Practice = { prompt: string; words: number; sentences: number };

// Câu lệnh dài tới hơn 12.000 ký tự nên không nhét vào địa chỉ được → chép sẵn, người học tự dán
const AIS = [
  { name: "Gemini", url: "https://gemini.google.com/app" },
  { name: "ChatGPT", url: "https://chatgpt.com/" },
  { name: "Claude", url: "https://claude.ai/new" },
];

/** "Prompt AI" (chỉ người đã đăng nhập): câu lệnh luyện nói do server ghép (luật + từ / câu đã lưu trong bài + phụ đề) → chép và mở Gemini / ChatGPT / Claude */
export default function PromptAiDialog({ lessonId, onClose }: { lessonId: number; onClose: () => void }) {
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

  // Chép ngay trong lúc bấm: tab mới mở ra là trang này mất focus, clipboard.writeText có thể bị từ chối
  const copyBeforeOpen = () => {
    area.current?.select();
    if (document.execCommand("copy")) {
      setCopied(true);
      setError("");
    } else void copy();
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
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="prompt-ai-title" data-sec="de" className="dialog gap-3 outline-none">
        <div className="dialog-head">
          <h2 id="prompt-ai-title" className="dialog-title">
            Luyện nói với AI
          </h2>
          <IconButton className="-mt-1 -mr-1 text-muted hover:text-foreground" onClick={onClose} title="Đóng (Esc)" aria-label="Đóng">
            <X className="size-5" />
          </IconButton>
        </div>
        <div className="dialog-body">
          <p className="text-sm text-muted">Chọn AI bạn dùng: câu lệnh được chép sẵn, bạn chỉ cần dán vào ô chat rồi gửi. Khi AI báo sẵn sàng, bật chế độ nói rồi nói “bắt đầu”.</p>
          <p className="text-sm font-semibold" aria-live="polite">
            {failed ? null : !data ? (
              <span className="flex items-center gap-2 text-muted">
                <Loader2 className="size-4 animate-spin" /> Đang tạo câu lệnh…
              </span>
            ) : data.words + data.sentences > 0 ? (
              `Bài này có ${data.words} từ và ${data.sentences} câu đã lưu`
            ) : (
              "Bạn chưa lưu từ hay câu nào trong bài này, AI sẽ tự chọn từ trong bài."
            )}
          </p>
          <textarea ref={area} readOnly rows={9} value={prompt} aria-label="Câu lệnh để dán vào AI" className="input w-full resize-none text-base md:text-sm" />
          {error && (
            <p role="alert" className="alert alert-err">
              {error}
            </p>
          )}
          {failed ? (
            <Button size="lg" variant="primary" onClick={retry}>
              Thử lại
            </Button>
          ) : (
            <>
              <div role="group" aria-label="Chép câu lệnh và mở với" className="grid gap-2 sm:grid-cols-3">
                {AIS.map((ai) =>
                  data ? (
                    <a key={ai.name} href={ai.url} target="_blank" rel="noopener noreferrer" title={`Chép câu lệnh và mở ${ai.name}`} onClick={copyBeforeOpen} className={buttonVariants({ size: "lg", variant: "primary", className: "px-3" })}>
                      {ai.name} <ExternalLink className="size-4 shrink-0" />
                    </a>
                  ) : (
                    <Button key={ai.name} size="lg" variant="primary" disabled>
                      {ai.name} <ExternalLink className="size-4 shrink-0" />
                    </Button>
                  ),
                )}
              </div>
              <Button size="lg" disabled={!data} onClick={copy}>
                {copied ? <Check className="size-5" /> : <Copy className="size-5" />} {copied ? "Đã chép" : "Chỉ chép câu lệnh"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
