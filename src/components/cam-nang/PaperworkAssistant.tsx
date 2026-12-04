"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, FileSearch, Loader2, MessageCircleQuestion, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";

type Related = { id: string; title: string };
type LetterResult = {
  sender: string;
  docType: string;
  summary: string;
  deadline: string;
  urgency: "cao" | "trung bình" | "thấp";
  actions: string[];
  terms: { de: string; vi: string }[];
};
type AskResult = { answer: string; points: string[]; unsure: boolean };
type AssistantResponse =
  | { mode: "letter"; result: LetterResult; related: Related[] }
  | { mode: "ask"; result: AskResult; related: Related[] };

const URGENCY_CLS: Record<LetterResult["urgency"], string> = {
  cao: "border-red bg-red-soft text-red-dark",
  "trung bình": "border-amber bg-amber/10 text-amber-dark",
  thấp: "border-line bg-sidebar text-foreground",
};

export default function PaperworkAssistant() {
  const [mode, setMode] = useState<"letter" | "ask">("letter");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ msg: string; login?: boolean } | null>(null);
  const [res, setRes] = useState<AssistantResponse | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setRes(null);
    try {
      const r = await fetch("/api/v1/tro-ly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, text }),
      });
      const data = (await r.json().catch(() => ({}))) as AssistantResponse & { error?: string };
      if (r.status === 401) {
        setError({ msg: "Bạn cần đăng nhập (miễn phí) để dùng Trợ lý AI.", login: true });
        return;
      }
      if (!r.ok) throw new Error(data.error || "Có lỗi, thử lại sau.");
      setRes(data);
    } catch (err) {
      setError({ msg: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Chọn việc" className="tabs w-fit">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "letter"}
          className="tab"
          onClick={() => {
            setMode("letter");
            setRes(null);
          }}
        >
          <FileSearch className="size-4" aria-hidden /> Giải thích thư
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "ask"}
          className="tab"
          onClick={() => {
            setMode("ask");
            setRes(null);
          }}
        >
          <MessageCircleQuestion className="size-4" aria-hidden /> Hỏi về thủ tục
        </button>
      </div>

      <form onSubmit={submit} className="card flex flex-col gap-3 p-5 sm:p-6">
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          {mode === "letter" ? "Dán nội dung thư (tiếng Đức)" : "Câu hỏi của bạn"}
          <textarea
            required
            rows={mode === "letter" ? 10 : 4}
            maxLength={12000}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={
              mode === "letter"
                ? "Sehr geehrte Frau …, Ihr Antrag auf Verlängerung … Bitte reichen Sie bis zum … folgende Unterlagen ein …"
                : "Ví dụ: Thẻ cư trú của tôi hết hạn tháng sau mà chưa có lịch hẹn thì phải làm sao?"
            }
            className="input min-h-28 resize-y font-normal"
            lang={mode === "letter" ? "de" : "vi"}
          />
        </label>
        {mode === "letter" && (
          <p className="alert alert-warn text-xs leading-relaxed">
            <span>
              <b>Bảo vệ dữ liệu:</b> trước khi dán, hãy xoá hoặc thay họ tên, địa chỉ, ngày sinh, số hồ sơ (Aktenzeichen), IBAN. Nội dung được gửi tới nhà cung cấp AI để xử lý và HalloVN không lưu lại.
            </span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" disabled={loading || text.trim().length < 8}>
            {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
            {loading ? "Đang đọc…" : mode === "letter" ? "Giải thích thư" : "Hỏi Trợ lý"}
          </Button>
          <span className="text-xs text-muted">{text.length.toLocaleString("vi-VN")}/12.000 ký tự</span>
        </div>
      </form>

      {error && (
        <p role="alert" className="alert alert-err text-sm">
          <span>
            {error.msg}{" "}
            {error.login && (
              <Link href="/login?next=/cam-nang/tro-ly" className="font-bold underline">
                Đăng nhập
              </Link>
            )}
          </span>
        </p>
      )}

      {res?.mode === "letter" && (
        <section aria-label="Giải thích thư" className="card flex flex-col gap-4 p-5 sm:p-6" aria-live="polite">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`badge border font-bold ${URGENCY_CLS[res.result.urgency]}`}>Mức gấp: {res.result.urgency}</span>
            <span className="badge border border-line bg-sidebar font-semibold">{res.result.docType}</span>
            <span className="text-xs text-muted">Từ: {res.result.sender}</span>
          </div>
          <div className="surface flex items-start gap-2 p-3.5 text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-dark" aria-hidden />
            <span>
              <b>Hạn:</b> {res.result.deadline}
            </span>
          </div>
          <p className="text-[0.9375rem] leading-relaxed text-foreground/90">{res.result.summary}</p>
          {res.result.actions.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-bold text-foreground">Bạn cần làm</h3>
              <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-relaxed marker:font-semibold marker:text-accent-text">
                {res.result.actions.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ol>
            </div>
          )}
          {res.result.terms.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-bold text-foreground">Từ khó trong thư</h3>
              <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[auto_1fr]">
                {res.result.terms.map((t) => (
                  <div key={t.de} className="contents">
                    <dt lang="de" className="font-semibold text-foreground">
                      {t.de}
                    </dt>
                    <dd className="text-muted">{t.vi}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          <RelatedLinks related={res.related} />
          <Disclaimer />
        </section>
      )}

      {res?.mode === "ask" && (
        <section aria-label="Trả lời" className="card flex flex-col gap-4 p-5 sm:p-6" aria-live="polite">
          {res.result.unsure && (
            <p className="alert alert-warn text-sm">
              <span>Cẩm nang HalloVN chưa có đủ thông tin để trả lời chắc chắn câu này. Hãy hỏi thêm cơ quan phụ trách hoặc Migrationsberatung.</span>
            </p>
          )}
          <p className="text-[0.9375rem] leading-relaxed text-foreground/90">{res.result.answer}</p>
          {res.result.points.length > 0 && (
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed marker:text-accent-text">
              {res.result.points.map((p, i) => (
                <li key={i}>{p}</li>
              ))}
            </ul>
          )}
          <RelatedLinks related={res.related} />
          <Disclaimer />
        </section>
      )}
    </div>
  );
}

function RelatedLinks({ related }: { related: Related[] }) {
  if (related.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <h3 className="text-xs font-bold tracking-wide text-muted uppercase">Dựa trên bài cẩm nang</h3>
      <ul className="flex flex-col gap-1">
        {related.map((r) => (
          <li key={r.id}>
            <Link href={`/cam-nang/${r.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline">
              {r.title} <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Disclaimer() {
  return (
    <p className="text-xs leading-relaxed text-muted">
      Nội dung do AI tạo ra và có thể sai. Hãy đối chiếu với thư gốc, bài cẩm nang và nguồn chính thức; đây không phải tư vấn pháp lý.
    </p>
  );
}
