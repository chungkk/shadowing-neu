"use client";

import { AlertTriangle, Building2, CalendarClock, CheckCircle2, ClipboardCheck, ExternalLink, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/Button";
import type { FormGuideData } from "@/lib/mau-thu";
import { MAU_THU_UI, setMauThuLang, useMauThuLang, type MauThuUiLang } from "@/lib/mau-thu/ui-lang";

const LANGS: { id: MauThuUiLang; label: string }[] = [
  { id: "vi", label: "VI" },
  { id: "en", label: "EN" },
  { id: "de", label: "DE" },
];

export default function FormGuideView({ guide }: { guide: FormGuideData }) {
  const lang = useMauThuLang();
  const ui = MAU_THU_UI[lang];
  const officialLabel =
    lang === "en"
      ? (guide.officialLink?.labelEn ?? guide.officialLink?.label)
      : lang === "de"
        ? (guide.officialLink?.labelDe ?? guide.officialLink?.label)
        : guide.officialLink?.label;

  return (
    <div className="flex flex-col gap-6">
      {/* Thanh chuyển ngôn ngữ nhãn VI / EN / DE */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {guide.lastChecked && (
          <span className="text-xs font-medium text-muted">
            {ui.fgLastChecked}: <span className="font-mono text-foreground">{guide.lastChecked}</span>
          </span>
        )}
        <div role="group" aria-label={ui.langLabel} className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line bg-sidebar p-1">
          {LANGS.map((l) => (
            <button
              key={l.id}
              type="button"
              aria-pressed={lang === l.id}
              onClick={() => setMauThuLang(l.id)}
              className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                lang === l.id ? "bg-card text-foreground shadow-xs" : "text-muted hover:text-foreground"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3 thẻ tóm tắt nhanh: Nộp ở đâu · Khi nào · Ai nộp + nút link chính thức */}
      <section className="card flex flex-col gap-4 p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="surface flex flex-col gap-1.5 p-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-accent-text uppercase">
              <Building2 className="size-4" aria-hidden /> {ui.fgAuthority}
            </span>
            <p className="text-sm leading-relaxed text-foreground">{guide.authority}</p>
          </div>
          <div className="surface flex flex-col gap-1.5 p-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-accent-text uppercase">
              <CalendarClock className="size-4" aria-hidden /> {ui.fgWhen}
            </span>
            <p className="text-sm leading-relaxed text-foreground">{guide.whenToSubmit}</p>
          </div>
          <div className="surface flex flex-col gap-1.5 p-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-wide text-accent-text uppercase">
              <Users className="size-4" aria-hidden /> {ui.fgWho}
            </span>
            <p className="text-sm leading-relaxed text-foreground">{guide.whoSubmits}</p>
          </div>
        </div>
        {guide.officialLink && (
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href={guide.officialLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              <span>{officialLabel}</span>
              <ExternalLink className="size-3.5" aria-hidden />
            </a>
          </div>
        )}
      </section>

      {/* Hồ sơ cần chuẩn bị */}
      <section className="card flex flex-col gap-3 p-5 sm:p-6">
        <h2 className="section-title flex items-center gap-2 text-lg">
          <ClipboardCheck className="size-5 text-accent-text" aria-hidden />
          {ui.fgDocs}
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {guide.requiredDocs.map((doc) => (
            <li key={doc} className="surface flex items-start gap-2.5 p-3 text-sm leading-snug text-foreground">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-ok-text" aria-hidden />
              <span>{doc}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Giải thích chi tiết từng mục & từng ô tiếng Đức (đánh số thứ tự) */}
      <div className="flex flex-col gap-5">
        {guide.sections.map((sec) => (
          <section key={sec.title} className="card overflow-hidden p-0">
            <div className="flex items-center justify-between gap-2 border-b border-line bg-card-2 px-4 py-3 sm:px-5">
              <h2 className="text-base font-bold text-foreground">{sec.title}</h2>
              <span className="badge badge-muted font-mono text-[11px] tabular-nums">{sec.fields.length}</span>
            </div>
            <ol className="divide-y divide-line">
              {sec.fields.map((f, idx) => (
                <li key={f.germanTerm} className="mau-thu-form-row">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border border-line bg-sidebar font-mono text-[11px] font-bold text-muted">
                      {idx + 1}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <span lang="de" className="text-sm font-bold text-foreground">
                        {f.germanTerm}
                      </span>
                      <span className="text-xs font-semibold text-accent-text">{f.viMeaning}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 text-sm leading-relaxed text-muted">
                    <p>{f.instruction}</p>
                    {f.sample && (
                      <p className="text-xs">
                        <span className="font-semibold text-foreground">{ui.fgExample} </span>
                        <code lang="de" className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-foreground">
                          {f.sample}
                        </code>
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      {/* Lỗi thường gặp cần tránh */}
      {guide.commonMistakes.length > 0 && (
        <section className="alert alert-warn flex flex-col items-start gap-2.5 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-foreground sm:text-base">
            <AlertTriangle className="size-4 text-amber" aria-hidden />
            {ui.fgMistakes}
          </h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-foreground">
            {guide.commonMistakes.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-xs leading-relaxed text-muted">{ui.fgDisclaimer}</p>
    </div>
  );
}
