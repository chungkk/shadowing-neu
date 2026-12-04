"use client";

import { Fragment, useMemo, useState, useSyncExternalStore } from "react";
import { AlertTriangle, Check, Copy, Eye, Mail, Printer, RotateCcw, ShieldCheck } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/Button";
import {
  buildDin5008PrintHtml,
  formatEmailBodyOnly,
  formatRenderedAsPlainText,
  renderLetterBySlug,
  todayGermanDate,
  type Din5008Document,
  type LetterTemplateMeta,
  type PersistKey,
  type TemplateField,
} from "@/lib/mau-thu";

const SENDER_STORAGE_KEY = "hallovn:letter-sender";
const SENDER_EVENT = "hallovn:letter-sender-change";

type SavedSender = Partial<Record<PersistKey, string>>;

const emptySubscribe = () => () => {};

function subscribeSenderStorage(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(SENDER_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(SENDER_EVENT, cb);
  };
}

function readSavedSenderRaw(): string | null {
  try {
    return localStorage.getItem(SENDER_STORAGE_KEY);
  } catch {
    return null;
  }
}

function parseSavedSender(raw: string | null): SavedSender | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === "object" ? (parsed as SavedSender) : null;
  } catch {
    return null;
  }
}

function writeSavedSender(data: SavedSender | null) {
  try {
    if (data === null) localStorage.removeItem(SENDER_STORAGE_KEY);
    else localStorage.setItem(SENDER_STORAGE_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event(SENDER_EVENT));
  } catch {}
}

/** Tô màu nhẹ mọi cụm chỗ trống [Label] trong bản xem trước để người dùng dễ thấy ô chưa điền */
function HighlightBlanks({ text }: { text: string }) {
  const parts = text.split(/(\[[^\]]+\])/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("[") && part.endsWith("]") ? (
          <span key={i} className="mau-thu-blank">
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function MultilineHighlight({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <>
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && <br />}
          <HighlightBlanks text={line} />
        </Fragment>
      ))}
    </>
  );
}

function Din5008Preview({ doc }: { doc: Din5008Document }) {
  return (
    <div lang="de" className="mau-thu-paper-body flex flex-col gap-4">
      <span className="mau-thu-fold-mark top-[34%]" aria-hidden />
      <span className="mau-thu-fold-mark top-[68%]" aria-hidden />

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div>
          <div className="mau-thu-return-line">
            <HighlightBlanks text={doc.returnAddressLine} />
          </div>
          <div className="flex flex-col text-[13px] leading-snug">
            {doc.recipientLines.map((line, idx) => (
              <div key={idx}>
                <HighlightBlanks text={line} />
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 text-xs leading-snug text-muted sm:text-right">
          <div>
            {doc.senderLines.map((line, idx) => (
              <div key={idx}>
                <HighlightBlanks text={line} />
              </div>
            ))}
          </div>
          {doc.metaLines.length > 0 && (
            <div className="border-t border-line pt-2">
              {doc.metaLines.map((m) => (
                <div key={m.label}>
                  <span className="font-semibold text-foreground">{m.label}:</span>{" "}
                  <HighlightBlanks text={m.value} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="text-right text-xs text-muted">
        <HighlightBlanks text={doc.cityDateLine} />
      </div>

      <h3 className="text-[15px] leading-snug font-bold text-foreground">
        <HighlightBlanks text={doc.subject} />
      </h3>

      <p className="text-sm text-foreground">
        <MultilineHighlight text={doc.salutation} />
      </p>

      <div className="flex flex-col gap-3 text-sm leading-relaxed text-foreground">
        {doc.bodyParagraphs.map((p, idx) => (
          <p key={idx}>
            <MultilineHighlight text={p} />
          </p>
        ))}
      </div>

      <div className="mt-2 flex flex-col">
        <p className="text-sm text-foreground">{doc.closing}</p>
        <div className="mau-thu-sig-line" aria-hidden />
        <p className="text-sm font-medium text-foreground">
          <HighlightBlanks text={doc.signatureName} />
        </p>
      </div>

      {doc.attachments && doc.attachments.length > 0 && (
        <div className="border-t border-line pt-3 text-xs text-muted">
          <p className="font-semibold text-foreground">Anlagen:</p>
          <ul className="mt-1 list-disc pl-4">
            {doc.attachments.map((a, idx) => (
              <li key={idx}>
                <HighlightBlanks text={a} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

const SECTION_LABELS: Record<TemplateField["section"], string> = {
  sender: "1. Thông tin người gửi",
  recipient: "2. Thông tin người nhận",
  details: "3. Nội dung chi tiết của thư",
};

function buildInitialValues(fields: TemplateField[]): Record<string, string> {
  const init: Record<string, string> = {};
  for (const f of fields) {
    init[f.id] = f.defaultValue ?? "";
  }
  return init;
}

export default function LetterWorkspace({ template }: { template: LetterTemplateMeta }) {
  const fields = useMemo(() => template.fields ?? [], [template.fields]);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [copiedMode, setCopiedMode] = useState<"full" | "subject" | null>(null);

  const todayDe = useSyncExternalStore(emptySubscribe, todayGermanDate, () => "04.12.2026");
  const savedRaw = useSyncExternalStore(subscribeSenderStorage, readSavedSenderRaw, () => null);
  const savedSender = useMemo(() => parseSavedSender(savedRaw), [savedRaw]);
  const rememberSender = savedSender !== null;

  const values = useMemo(() => {
    const merged = buildInitialValues(fields);
    if (savedSender) {
      for (const f of fields) {
        if (f.persistKey && savedSender[f.persistKey] && !merged[f.id]) {
          merged[f.id] = savedSender[f.persistKey]!;
        }
      }
    }
    for (const [k, v] of Object.entries(overrides)) {
      merged[k] = v;
    }
    return merged;
  }, [fields, savedSender, overrides]);

  const updateField = (field: TemplateField, nextVal: string) => {
    setOverrides((prev) => ({ ...prev, [field.id]: nextVal }));
    if (rememberSender && field.persistKey) {
      const existing = parseSavedSender(readSavedSenderRaw()) ?? {};
      existing[field.persistKey] = nextVal;
      writeSavedSender(existing);
    }
  };

  const toggleRemember = (checked: boolean) => {
    if (!checked) {
      writeSavedSender(null);
    } else {
      const snapshot: SavedSender = parseSavedSender(readSavedSenderRaw()) ?? {};
      for (const f of fields) {
        if (f.persistKey && values[f.id]) snapshot[f.persistKey] = values[f.id];
      }
      writeSavedSender(snapshot);
    }
  };

  const handleReset = () => {
    setOverrides({});
    if (rememberSender) writeSavedSender(null);
  };

  const rendered = useMemo(
    () => renderLetterBySlug(template.id, values, todayDe),
    [template.id, values, todayDe],
  );

  const groupedFields = useMemo(() => {
    const order: TemplateField["section"][] = ["sender", "recipient", "details"];
    return order
      .map((sec) => ({
        section: sec,
        title: SECTION_LABELS[sec],
        items: fields.filter((f) => f.section === sec),
      }))
      .filter((g) => g.items.length > 0);
  }, [fields]);

  if (!rendered) return null;

  const plainText = formatRenderedAsPlainText(rendered);
  const emailParts = formatEmailBodyOnly(rendered);

  const handleCopyFull = async () => {
    try {
      await navigator.clipboard.writeText(plainText);
      setCopiedMode("full");
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {}
  };

  const handleCopySubject = async () => {
    try {
      await navigator.clipboard.writeText(emailParts.subject);
      setCopiedMode("subject");
      setTimeout(() => setCopiedMode(null), 1800);
    } catch {}
  };

  const handlePrintPdf = () => {
    const html = buildDin5008PrintHtml(rendered, `HalloVN-${template.id}`);
    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const win = iframe.contentWindow;
    const doc = win?.document;
    if (!win || !doc) {
      iframe.remove();
      window.print();
      return;
    }
    doc.open();
    doc.write(html);
    doc.close();

    const cleanup = () => {
      setTimeout(() => iframe.remove(), 1000);
    };
    win.addEventListener("afterprint", cleanup, { once: true });
    setTimeout(() => {
      win.focus();
      win.print();
    }, 150);
  };

  const mailtoHref = `mailto:${encodeURIComponent(emailParts.to ?? "")}?subject=${encodeURIComponent(
    emailParts.subject,
  )}&body=${encodeURIComponent(emailParts.body)}`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:gap-7">
      {/* Cột trái: Form nhập liệu cục bộ */}
      <div className="mau-thu-no-print flex min-w-0 flex-col gap-4">
        <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
          <label className="check text-xs font-medium text-foreground sm:text-sm">
            <input
              type="checkbox"
              checked={rememberSender}
              onChange={(e) => toggleRemember(e.target.checked)}
            />
            <span>Nhớ thông tin người gửi trên máy này</span>
          </label>
          <div className="flex items-center gap-2">
            <a
              href="#xem-truoc-thu"
              className="inline-flex items-center gap-1 text-xs font-semibold text-link hover:underline lg:hidden"
            >
              <Eye className="size-3.5" aria-hidden /> Xem trước
            </a>
            <Button variant="ghost" size="sm" onClick={handleReset}>
              <RotateCcw className="size-3.5" aria-hidden /> Đặt lại
            </Button>
          </div>
        </div>

        {groupedFields.map((group) => (
          <section key={group.section} className="card flex flex-col gap-3.5 p-4 sm:p-5">
            <h2 className="text-sm font-bold text-foreground">{group.title}</h2>
            <div className="grid gap-3.5 sm:grid-cols-2">
              {group.items.map((field) => {
                const isWide = field.type === "textarea" || field.id === "apartmentDesc" || field.id === "positionTitle" || field.id === "senderAddress" || field.id === "oldAddress";
                return (
                  <label key={field.id} className={`field ${isWide ? "sm:col-span-2" : ""}`}>
                    <span className="flex items-baseline justify-between gap-2 text-xs font-semibold sm:text-sm">
                      <span>
                        {field.label}
                        {field.required && <span className="ml-0.5 text-red-400" aria-hidden>*</span>}
                      </span>
                    </span>
                    {field.germanHint && (
                      <span lang="de" className="field-hint -mt-1">
                        {field.germanHint}
                      </span>
                    )}
                    {field.type === "textarea" ? (
                      <textarea
                        rows={3}
                        value={values[field.id] ?? ""}
                        onChange={(e) => updateField(field, e.target.value)}
                        placeholder={field.placeholder}
                        className="input min-h-22 w-full resize-y"
                      />
                    ) : field.type === "select" ? (
                      <select
                        value={values[field.id] ?? ""}
                        onChange={(e) => updateField(field, e.target.value)}
                        className="w-full"
                      >
                        {(field.options ?? []).map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={field.type}
                        value={values[field.id] ?? ""}
                        onChange={(e) => updateField(field, e.target.value)}
                        placeholder={field.placeholder}
                        className="input w-full"
                      />
                    )}
                  </label>
                );
              })}
            </div>
          </section>
        ))}

        <div className="alert alert-info text-xs leading-relaxed">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
          <span>
            <b>Bảo mật tuyệt đối:</b> Mọi thông tin bạn nhập (họ tên, địa chỉ, ngày sinh, IBAN, mã hồ sơ…) chỉ được ghép thư trực tiếp ngay trên trình duyệt của bạn — <b>không gửi lên máy chủ</b> và không lưu vào cơ sở dữ liệu HalloVN.
          </span>
        </div>
      </div>

      {/* Cột phải dính: Nút hành động + Bản xem trước DIN 5008 / Email */}
      <div id="xem-truoc-thu" className="flex min-w-0 scroll-mt-20 flex-col gap-4 lg:sticky lg:top-20">
        {template.requiresWetSignature && template.wetSignatureNote && (
          <div className="alert alert-warn mau-thu-no-print text-xs leading-relaxed sm:text-sm">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden />
            <span>
              <b>Bắt buộc bản giấy &amp; chữ ký tay:</b> {template.wetSignatureNote}
            </span>
          </div>
        )}

        <div className="mau-thu-no-print flex flex-wrap items-center gap-2">
          <Button variant="primary" size="sm" onClick={handleCopyFull}>
            {copiedMode === "full" ? (
              <>
                <Check className="size-4" aria-hidden /> Đã sao chép
              </>
            ) : (
              <>
                <Copy className="size-4" aria-hidden /> Sao chép thư
              </>
            )}
          </Button>
          <Button variant="default" size="sm" onClick={handlePrintPdf}>
            <Printer className="size-4" aria-hidden /> In / Lưu PDF (DIN 5008)
          </Button>
          {rendered.kind === "email" && (
            <Button variant="default" size="sm" onClick={handleCopySubject}>
              {copiedMode === "subject" ? (
                <>
                  <Check className="size-4" aria-hidden /> Đã chép tiêu đề
                </>
              ) : (
                <>
                  <Copy className="size-4" aria-hidden /> Chép tiêu đề
                </>
              )}
            </Button>
          )}
          <a
            href={mailtoHref}
            className={buttonVariants({ size: "sm" })}
            title="Mở ứng dụng email trên máy với tiêu đề và nội dung đã điền sẵn"
          >
            <Mail className="size-4" aria-hidden /> Mở Email
          </a>
        </div>

        {/* Khung xem trước tờ thư */}
        <div className="mau-thu-paper">
          <div className="mau-thu-paper-head">
            <span className="font-mono text-xs font-bold tracking-wide text-foreground uppercase">
              {rendered.kind === "email"
                ? "E-MAIL · TIẾNG ĐỨC CHUẨN"
                : rendered.kind === "bewerbung"
                  ? "DIN 5008 · ANSCHREIBEN & LEBENSLAUF"
                  : "BRIEF · DIN 5008"}
            </span>
            <span className="text-[11px] text-muted">Ô màu vàng là chỗ cần điền</span>
          </div>

          {rendered.kind === "din5008" && <Din5008Preview doc={rendered} />}

          {rendered.kind === "email" && (
            <div lang="de" className="mau-thu-paper-body flex flex-col gap-3.5">
              <div className="flex flex-col gap-1 border-b border-line pb-3 text-xs">
                {rendered.toEmail && (
                  <div>
                    <span className="font-semibold text-muted">An:</span>{" "}
                    <span className="font-mono text-foreground">{rendered.toEmail}</span>
                  </div>
                )}
                <div>
                  <span className="font-semibold text-muted">Betreff:</span>{" "}
                  <span className="font-bold text-foreground">
                    <HighlightBlanks text={rendered.subject} />
                  </span>
                </div>
              </div>
              <p className="text-sm text-foreground">
                <MultilineHighlight text={rendered.salutation} />
              </p>
              <div className="flex flex-col gap-3 text-sm leading-relaxed text-foreground">
                {rendered.bodyParagraphs.map((p, idx) => (
                  <p key={idx}>
                    <MultilineHighlight text={p} />
                  </p>
                ))}
              </div>
              <div className="mt-1 flex flex-col gap-1 text-sm text-foreground">
                <p>{rendered.closing}</p>
                <div className="mt-1 font-medium">
                  {rendered.signatureLines.map((line, idx) => (
                    <div key={idx}>
                      <HighlightBlanks text={line} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {rendered.kind === "bewerbung" && (
            <div className="flex flex-col divide-y divide-line">
              <Din5008Preview doc={rendered.anschreiben} />
              <div lang="de" className="mau-thu-paper-body flex flex-col gap-5">
                <h3 className="border-b-2 border-foreground pb-1.5 text-lg font-extrabold tracking-tight text-foreground">
                  Lebenslauf
                </h3>
                {rendered.lebenslauf.map((sec) => (
                  <div key={sec.heading} className="flex flex-col gap-2">
                    <h4 className="text-xs font-bold tracking-wider text-accent-text uppercase">{sec.heading}</h4>
                    <dl className="flex flex-col gap-1.5 text-sm">
                      {sec.rows.map((r, idx) => (
                        <div key={idx} className="grid gap-1 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-3">
                          <dt className="font-semibold text-muted">{r.label}</dt>
                          <dd className="text-foreground">
                            <MultilineHighlight text={r.value} />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
