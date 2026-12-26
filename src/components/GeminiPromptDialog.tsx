"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, ExternalLink, Loader2, X } from "lucide-react";
import { Button, IconButton, buttonVariants } from "@/components/ui/Button";
import { useDialogFocus } from "@/hooks/useDialogFocus";
import { clientApi } from "@/lib/client-api";
import { buildGeminiPrompt, sentencesOfLesson, wordsOfLesson, type PromptWord } from "@/lib/gemini-prompt";
import { isSentence } from "@/lib/review";

type VocabRow = PromptWord & { sourceUrl: string | null; examples: { context: string; sourceUrl: string | null }[] };
type SavedItems = { words: PromptWord[]; sentences: string[] };
const NOTHING: SavedItems = { words: [], sentences: [] };

/** "Luyện nói với Gemini" (chỉ người đã đăng nhập): ghép câu lệnh + từ / câu đã lưu trong bài + phụ đề → chép rồi dán vào Gemini */
export default function GeminiPromptDialog({
  title,
  level,
  texts,
  sourceUrl,
  onClose,
}: {
  title: string;
  level?: string;
  texts: string[];
  sourceUrl: string | null;
  onClose: () => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  useDialogFocus(panel, true);
  const canLoad = !!sourceUrl;
  const [items, setItems] = useState<SavedItems | null>(canLoad ? null : NOTHING);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // Tải lại mỗi lần mở để có cả từ / câu vừa lưu
  useEffect(() => {
    if (!canLoad) return;
    let alive = true;
    Promise.all([clientApi<{ vocab: VocabRow[] }>("/vocab"), clientApi<{ stars: { text: string }[] }>("/stars")])
      .then(([{ vocab }, { stars }]) => {
        if (alive) setItems({ words: wordsOfLesson(vocab.filter((v) => !isSentence(v)), sourceUrl!), sentences: sentencesOfLesson(stars, texts) });
      })
      .catch((e) => {
        if (!alive) return;
        setError(`Chưa lấy được từ và câu đã lưu: ${(e as Error).message}. Câu lệnh bên dưới chỉ có nội dung bài.`);
        setItems(NOTHING);
      });
    return () => {
      alive = false;
    };
  }, [canLoad, sourceUrl, texts]);

  const prompt = useMemo(() => (items ? buildGeminiPrompt({ title, level, texts, ...items }) : ""), [items, title, level, texts]);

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
          <p className="text-sm text-muted">Chép câu lệnh, dán vào Gemini rồi gửi. Sau đó bật chế độ nói (Live) ngay trong cuộc trò chuyện đó.</p>
          <p className="text-sm font-semibold" aria-live="polite">
            {!items ? (
              <span className="flex items-center gap-2 text-muted">
                <Loader2 className="size-4 animate-spin" /> Đang lấy từ và câu đã lưu…
              </span>
            ) : items.words.length + items.sentences.length > 0 ? (
              `Bài này có ${items.words.length} từ và ${items.sentences.length} câu đã lưu`
            ) : error ? null : (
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
            <Button size="lg" variant={copied ? undefined : "primary"} disabled={!items} onClick={copy}>
              {copied ? <Check className="size-5" /> : <Copy className="size-5" />} {copied ? "Đã chép" : "Chép câu lệnh"}
            </Button>
            <a href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer" className={buttonVariants({ size: "lg", variant: copied ? "primary" : undefined })}>
              Mở Gemini <ExternalLink className="size-5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
