"use client";

import { Fragment, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BellPlus,
  Bookmark,
  Camera,
  Check,
  ClipboardPaste,
  Copy,
  FileSearch,
  FileText,
  FileUp,
  Loader2,
  Mail,
  MessageCircleQuestion,
  PenLine,
  Printer,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/Button";
import { addReminder } from "@/components/cam-nang/DeadlineReminders";
import {
  MAU_THU_COUNT,
  buildDin5008PrintHtml,
  buildSalutation,
  extractCity,
  formatEmailBodyOnly,
  formatRenderedAsPlainText,
  linesFromTextarea,
  maskPiiForAi,
  todayGermanDate,
  type Din5008Document,
} from "@/lib/mau-thu";
import { buildSampleScanData } from "@/lib/mau-thu/sample-scan";

type Link_ = { id: string; title: string };
type SuggestedReply = { subject: string; german: string; vietnamese: string; deliveryTip: string };
type LetterResult = {
  sender: string;
  docType: string;
  summary: string;
  deadline: string;
  deadlineDate: string;
  urgency: "cao" | "trung bình" | "thấp";
  actions: string[];
  documents: string[];
  consequence?: string;
  terms: { de: string; vi: string }[];
  suggestedReply?: SuggestedReply | null;
};
type AskResult = { answer: string; points: string[]; unsure: boolean };
type WriteVersion = {
  id: "sachlich" | "freundlich" | "kurz";
  label: string;
  subject: string;
  germanBody: string;
  vietnamese: string;
};
type WriteResult = {
  refused: boolean;
  reason: string;
  subject: string;
  german: string;
  vietnamese: string;
  notes: string[];
  versions?: WriteVersion[];
};
type Common = { related: Link_[]; templates: Link_[] };
type AssistantResponse =
  | ({ mode: "letter"; result: LetterResult; transcript?: string; isSample?: boolean } & Common)
  | ({ mode: "ask"; result: AskResult } & Common)
  | ({ mode: "write"; result: WriteResult } & Common);
type Mode = AssistantResponse["mode"];
type Attachment = { name: string; url: string; isPdf: boolean };
type SavedLetter = {
  id: string;
  savedAt: string;
  result: LetterResult;
  related: Link_[];
  templates: Link_[];
  checkedDocs?: number[];
};

type LocalHeaderData = {
  senderName: string;
  senderStreet: string;
  senderCity: string;
  senderPhone: string;
  senderEmail: string;
  recipientName: string;
  recipientAddr: string;
  refNo: string;
};

const URGENCY_CLS: Record<LetterResult["urgency"], string> = {
  cao: "border-red bg-red-soft text-red-dark",
  "trung bình": "border-amber bg-amber/10 text-amber-dark",
  thấp: "border-line bg-sidebar text-foreground",
};

const MODES: { id: Mode; label: string; icon: typeof FileSearch }[] = [
  { id: "letter", label: "Quét thư", icon: FileSearch },
  { id: "write", label: "Viết với AI", icon: PenLine },
  { id: "ask", label: "Hỏi về thủ tục", icon: MessageCircleQuestion },
];

const RECIPIENT_CHIPS = [
  "Cơ quan (Behörde)",
  "Chủ nhà (Vermieter)",
  "Chỗ làm (Arbeitgeber)",
  "Trường / Kita",
  "Krankenkasse",
  "Công ty (Firma)",
  "Khác",
] as const;

const MAX_PAGES = 4;
const MAX_PDF_BYTES = 6 * 1024 * 1024;
const SENDER_STORAGE_KEY = "hallovn:letter-sender";
const emptySubscribe = () => () => {};

/* ---------- thư đã lưu (chỉ trong trình duyệt) ---------- */
const SAVED_KEY = "camnang:letters";
const SAVED_EVENT = "camnang-letters-change";
function subscribeSaved(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(SAVED_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(SAVED_EVENT, cb);
  };
}
const readSavedRaw = () => {
  try {
    return localStorage.getItem(SAVED_KEY) ?? "";
  } catch {
    return "";
  }
};
function parseSaved(raw: string): SavedLetter[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw) as unknown;
    return Array.isArray(arr) ? arr.filter((x): x is SavedLetter => !!x && typeof x === "object" && "result" in x) : [];
  } catch {
    return [];
  }
}
function writeSaved(items: SavedLetter[]) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(items.slice(0, 30)));
    window.dispatchEvent(new Event(SAVED_EVENT));
  } catch {}
}

function readInitialSender(): LocalHeaderData {
  const base: LocalHeaderData = {
    senderName: "",
    senderStreet: "",
    senderCity: "",
    senderPhone: "",
    senderEmail: "",
    recipientName: "",
    recipientAddr: "",
    refNo: "",
  };
  try {
    const raw = localStorage.getItem(SENDER_STORAGE_KEY);
    if (!raw) return base;
    const p = JSON.parse(raw) as Record<string, string>;
    return {
      ...base,
      senderName: p.name ?? "",
      senderStreet: p.street ?? "",
      senderCity: p.city ?? "",
      senderPhone: p.phone ?? "",
      senderEmail: p.email ?? "",
    };
  } catch {
    return base;
  }
}

/* ---------- đọc ảnh: thu nhỏ còn cạnh dài 1800px, vẽ lại Canvas (xoá EXIF/GPS) ---------- */
function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Không đọc được tệp."));
    r.readAsDataURL(file);
  });
}
async function compressImage(file: File): Promise<string> {
  const src = await readAsDataUrl(file);
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Trình duyệt không mở được ảnh "${file.name}". Hãy chụp lại dạng JPG/PNG.`));
    img.src = src;
  });
  const scale = Math.min(1, 1800 / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

function daysUntil(isoDateStr?: string): number | null {
  if (!isoDateStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoDateStr)) return null;
  const [y, m, d] = isoDateStr.split("-").map(Number);
  const target = Date.UTC(y, m - 1, d);
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target - todayUtc) / (24 * 60 * 60 * 1000));
}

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

function printHtmlViaIframe(html: string) {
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
  win.addEventListener("afterprint", () => setTimeout(() => iframe.remove(), 1000), { once: true });
  setTimeout(() => {
    win.focus();
    win.print();
  }, 150);
}

function modeFromTabParam(t: string | null): Mode {
  if (t === "viet-thu" || t === "write") return "write";
  if (t === "hoi-dap" || t === "ask") return "ask";
  return "letter";
}

export default function PaperworkAssistant() {
  const searchParams = useSearchParams();
  const paramsKey = searchParams.toString();
  const [lastParamsKey, setLastParamsKey] = useState(paramsKey);
  const [mode, setMode] = useState<Mode>(() => modeFromTabParam(searchParams.get("tab")));
  const [text, setText] = useState(() => searchParams.get("q")?.trim() ?? "");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [recipientType, setRecipientType] = useState<string>(RECIPIENT_CHIPS[0]);
  const [localHeader, setLocalHeader] = useState<LocalHeaderData>(() => readInitialSender());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ msg: string; login?: boolean } | null>(null);
  const [res, setRes] = useState<AssistantResponse | null>(null);

  if (lastParamsKey !== paramsKey) {
    setLastParamsKey(paramsKey);
    const nextTab = searchParams.get("tab");
    const nextQ = searchParams.get("q")?.trim();
    if (nextTab) {
      setMode(modeFromTabParam(nextTab));
      setRes(null);
      setError(null);
    }
    if (nextQ) setText(nextQ);
  }

  const cameraInput = useRef<HTMLInputElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const savedRaw = useSyncExternalStore(subscribeSaved, readSavedRaw, () => "");
  const saved = parseSaved(savedRaw);
  const todayDe = useSyncExternalStore(emptySubscribe, todayGermanDate, () => "04.12.2026");

  const maxChars = mode === "write" ? 1500 : 12_000;
  const canSubmit =
    mode === "letter" ? files.length > 0 || text.trim().length >= 40 : mode === "write" ? text.trim().length >= 10 : text.trim().length >= 8;

  async function onPickFiles(list: FileList | null) {
    if (!list?.length) return;
    setError(null);
    try {
      const next = [...files];
      for (const f of Array.from(list)) {
        if (next.length >= MAX_PAGES) throw new Error(`Tối đa ${MAX_PAGES} trang mỗi lần.`);
        if (f.type === "application/pdf") {
          if (f.size > MAX_PDF_BYTES) throw new Error("PDF tối đa 6 MB.");
          next.push({ name: f.name, url: await readAsDataUrl(f), isPdf: true });
        } else if (f.type.startsWith("image/")) {
          next.push({ name: f.name, url: await compressImage(f), isPdf: false });
        } else {
          throw new Error("Chỉ nhận ảnh hoặc tệp PDF.");
        }
      }
      setFiles(next);
    } catch (err) {
      setError({ msg: (err as Error).message });
    } finally {
      if (fileInput.current) fileInput.current.value = "";
      if (cameraInput.current) cameraInput.current.value = "";
    }
  }

  function loadSampleScan() {
    const sample = buildSampleScanData();
    setError(null);
    setRes({
      mode: "letter",
      result: sample.result,
      transcript: sample.sampleLetterDe,
      related: sample.related,
      templates: sample.templates,
      isSample: true,
    });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setRes(null);
    try {
      const payloadText = mode === "write" ? maskPiiForAi(text) : text;
      const r = await fetch("/api/v1/tro-ly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          text: payloadText,
          files: mode === "letter" ? files.map((f) => f.url) : [],
          ...(mode === "write" ? { recipientType } : {}),
        }),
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

  const label =
    mode === "letter"
      ? "Hoặc dán nội dung thư (tiếng Đức)"
      : mode === "write"
        ? "Bạn muốn nói gì? (viết tiếng Việt hoặc ngôn ngữ khác)"
        : "Câu hỏi của bạn";
  const placeholder =
    mode === "letter"
      ? "Sehr geehrte Frau …, Ihr Antrag auf Verlängerung … Bitte reichen Sie bis zum … folgende Unterlagen ein …"
      : mode === "write"
        ? "Ví dụ: Tôi muốn xin lịch hẹn để nộp giấy tờ gia hạn thẻ cư trú. Tuần sau tôi rảnh buổi sáng."
        : "Ví dụ: Thẻ cư trú của tôi hết hạn tháng sau mà chưa có lịch hẹn thì phải làm sao?";

  return (
    <div className="flex flex-col gap-6">
      {/* Thanh chuyển tab thống nhất "Thư từ": Quét thư · Mẫu thư (38) · Viết với AI · Hỏi về thủ tục */}
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Chọn việc" className="tabs w-fit max-w-full overflow-x-auto">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={mode === m.id}
              className="tab"
              onClick={() => {
                setMode(m.id);
                setRes(null);
                setError(null);
              }}
            >
              <m.icon className="size-4" aria-hidden /> {m.label}
            </button>
          ))}
        </div>
        <Link href="/cam-nang/mau-thu" className="chip hit-44 text-xs">
          <FileText className="size-3.5 text-accent-text" aria-hidden />
          {MAU_THU_COUNT} Mẫu thư &amp; tờ khai
        </Link>
      </div>

      <form onSubmit={submit} className="card flex flex-col gap-4 p-5 sm:p-6">
        {mode === "letter" && (
          <div className="flex flex-col gap-3">
            <span className="text-sm font-semibold text-foreground">
              Chụp ảnh, chọn PDF, dán chữ hoặc xem thử bằng thư mẫu (tối đa {MAX_PAGES} trang)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="primary" size="sm" onClick={() => cameraInput.current?.click()} disabled={files.length >= MAX_PAGES}>
                <Camera className="size-4" aria-hidden /> Chụp ảnh thư
              </Button>
              <Button type="button" variant="default" size="sm" onClick={() => fileInput.current?.click()} disabled={files.length >= MAX_PAGES}>
                <FileUp className="size-4" aria-hidden /> Chọn ảnh hoặc PDF
              </Button>
              <Button type="button" variant="default" size="sm" onClick={() => textAreaRef.current?.focus()}>
                <ClipboardPaste className="size-4" aria-hidden /> Dán nội dung thư
              </Button>
              <Button type="button" variant="default" size="sm" onClick={loadSampleScan}>
                <Sparkles className="size-4 text-accent-text" aria-hidden /> Dùng thư mẫu
              </Button>

              <input
                ref={cameraInput}
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                aria-label="Chụp ảnh thư bằng camera"
                onChange={(e) => onPickFiles(e.target.files)}
              />
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                multiple
                className="sr-only"
                aria-label="Chọn ảnh hoặc PDF của thư"
                onChange={(e) => onPickFiles(e.target.files)}
              />
            </div>

            {files.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                {files.map((f, i) => (
                  <span key={i} className="badge border border-line bg-sidebar font-semibold text-foreground">
                    {f.isPdf ? <FileText className="size-3.5" aria-hidden /> : null}
                    {f.isPdf ? f.name : `Trang ${i + 1}`}
                    <button
                      type="button"
                      aria-label={`Bỏ ${f.isPdf ? f.name : `trang ${i + 1}`}`}
                      className="ml-0.5 rounded hover:text-red-dark"
                      onClick={() => setFiles(files.filter((_, j) => j !== i))}
                    >
                      <X className="size-3.5" aria-hidden />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {files.some((f) => !f.isPdf) && (
              <div className="flex flex-wrap gap-2">
                {files.map((f, i) =>
                  f.isPdf ? null : (
                    // eslint-disable-next-line @next/next/no-img-element -- ảnh xem trước dạng data URL
                    <img key={i} src={f.url} alt={`Trang ${i + 1}`} className="h-24 w-auto rounded-md border border-line object-cover" />
                  ),
                )}
              </div>
            )}
          </div>
        )}

        {mode === "write" && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold text-foreground">Gửi cho ai?</span>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn loại người nhận">
              {RECIPIENT_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  aria-pressed={recipientType === chip}
                  onClick={() => setRecipientType(chip)}
                  className="chip text-xs"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        )}

        <label className="flex flex-col gap-1.5 text-sm font-semibold text-foreground">
          {label}
          <textarea
            ref={textAreaRef}
            required={mode !== "letter"}
            rows={mode === "letter" ? 6 : 4}
            maxLength={maxChars}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={placeholder}
            className="input min-h-28 resize-y font-normal"
            lang={mode === "letter" ? "de" : "vi"}
          />
        </label>

        {mode === "letter" && (
          <div className="alert alert-info text-xs leading-relaxed">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
            <span>
              <b>Bảo vệ dữ liệu:</b> Ảnh được thu nhỏ và xoá thông tin vị trí (EXIF) ngay trên máy bạn trước khi gửi AI đọc. Hãy che IBAN, Steuer-ID, ngày sinh trước khi chụp/dán. HalloVN không lưu ảnh, PDF hay nội dung thư trên máy chủ.
            </span>
          </div>
        )}

        {mode === "write" && (
          <>
            <p className="alert alert-info text-xs leading-relaxed">
              <span>
                Đừng gõ tên, địa chỉ hay số hồ sơ vào ô trên — nhập vào khung bên dưới để ghép cục bộ chuẩn DIN 5008. Email, SĐT, IBAN và dãy số dài tự động được che trước khi gửi AI. AI <b>không</b> soạn thư phản đối quyết định (Widerspruch, Einspruch).
              </span>
            </p>

            {/* Khung Người gửi & Người nhận ghép cục bộ trên trình duyệt — không bao giờ gửi tới AI */}
            <details className="surface p-4" open>
              <summary className="cursor-pointer text-xs font-bold tracking-wide text-foreground uppercase">
                Người gửi &amp; Người nhận DIN 5008 (chỉ ghép trên máy này — KHÔNG gửi tới AI)
              </summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="field">
                  <span className="text-xs font-semibold">Họ tên của bạn</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={localHeader.senderName}
                    placeholder="Nguyễn Văn An"
                    onChange={(e) => setLocalHeader({ ...localHeader, senderName: e.target.value })}
                    className="input w-full"
                  />
                </label>
                <label className="field">
                  <span className="text-xs font-semibold">Số hồ sơ / mã khách hàng (tuỳ chọn)</span>
                  <input
                    type="text"
                    maxLength={100}
                    value={localHeader.refNo}
                    placeholder="Az. 12345/2026 / Kd.-Nr."
                    onChange={(e) => setLocalHeader({ ...localHeader, refNo: e.target.value })}
                    className="input w-full"
                  />
                </label>
                <label className="field">
                  <span className="text-xs font-semibold">Đường, số nhà</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={localHeader.senderStreet}
                    placeholder="Musterstraße 12"
                    onChange={(e) => setLocalHeader({ ...localHeader, senderStreet: e.target.value })}
                    className="input w-full"
                  />
                </label>
                <label className="field">
                  <span className="text-xs font-semibold">PLZ, thành phố</span>
                  <input
                    type="text"
                    maxLength={120}
                    value={localHeader.senderCity}
                    placeholder="10115 Berlin"
                    onChange={(e) => setLocalHeader({ ...localHeader, senderCity: e.target.value })}
                    className="input w-full"
                  />
                </label>
                <label className="field">
                  <span className="text-xs font-semibold">Tên người nhận / cán bộ (vd. Herr Becker, tuỳ chọn)</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={localHeader.recipientName}
                    placeholder="Ausländerbehörde / Frau Weber"
                    onChange={(e) => setLocalHeader({ ...localHeader, recipientName: e.target.value })}
                    className="input w-full"
                  />
                </label>
                <label className="field">
                  <span className="text-xs font-semibold">Địa chỉ người nhận (mỗi dòng 1 ý, tuỳ chọn)</span>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={localHeader.recipientAddr}
                    placeholder={"Amtshausplatz 1\n10115 Berlin"}
                    onChange={(e) => setLocalHeader({ ...localHeader, recipientAddr: e.target.value })}
                    className="input min-h-16 w-full resize-y"
                  />
                </label>
              </div>
            </details>
          </>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" disabled={loading || !canSubmit}>
            {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
            {loading
              ? mode === "letter" && files.length
                ? "Đang đọc ảnh…"
                : "Đang xử lý…"
              : mode === "letter"
                ? "Phân tích thư"
                : mode === "write"
                  ? "Viết 3 bản thư DIN 5008 bằng AI"
                  : "Hỏi Trợ lý"}
          </Button>
          <span className="text-xs text-muted">
            {text.length.toLocaleString("vi-VN")}/{maxChars.toLocaleString("vi-VN")} ký tự
            {mode === "write" ? " (ít nhất 10)" : ""}
          </span>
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
        <LetterView
          result={res.result}
          related={res.related}
          templates={res.templates}
          transcript={res.transcript}
          isSample={res.isSample}
          onSave={(checkedDocs) =>
            writeSaved([
              {
                id: Math.random().toString(36).slice(2, 10),
                savedAt: new Date().toISOString().slice(0, 10),
                result: res.result,
                related: res.related,
                templates: res.templates,
                checkedDocs,
              },
              ...saved,
            ])
          }
        />
      )}

      {res?.mode === "write" && (
        <WriteView
          result={res.result}
          templates={res.templates}
          related={res.related}
          header={localHeader}
          todayDe={todayDe}
        />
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
          <TemplateLinks templates={res.templates} />
          <RelatedLinks related={res.related} />
          <Disclaimer />
        </section>
      )}

      {saved.length > 0 && (
        <section aria-labelledby="saved-letters" className="flex flex-col gap-3">
          <h2 id="saved-letters" className="section-title flex items-center gap-2 text-base">
            <Bookmark className="size-5 text-accent-text" aria-hidden /> Thư đã quét &amp; lưu ({saved.length})
          </h2>
          <p className="text-xs text-muted">Chỉ lưu kết quả phân tích trên trình duyệt này, không có ảnh hay tệp gốc.</p>
          <ul className="flex flex-col gap-2">
            {saved.map((s) => (
              <li key={s.id}>
                <details className="card group p-4">
                  <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
                    <span className={`badge border font-bold ${URGENCY_CLS[s.result.urgency] ?? URGENCY_CLS["trung bình"]}`}>{s.result.urgency}</span>
                    <span className="font-semibold text-foreground">
                      {s.result.docType} · {s.result.sender}
                    </span>
                    <span className="text-xs text-muted">Hạn: {s.result.deadline}</span>
                    <span className="ml-auto text-xs text-muted">lưu {s.savedAt.split("-").reverse().join(".")}</span>
                  </summary>
                  <div className="mt-3 flex flex-col gap-3 border-t border-line pt-3">
                    <LetterBody
                      result={s.result}
                      checkedDocs={s.checkedDocs ?? []}
                      onToggleDoc={(idx) => {
                        const prev = s.checkedDocs ?? [];
                        const next = prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx];
                        writeSaved(saved.map((item) => (item.id === s.id ? { ...item, checkedDocs: next } : item)));
                      }}
                    />
                    <TemplateLinks templates={s.templates} />
                    <RelatedLinks related={s.related} />
                    <div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => writeSaved(saved.filter((x) => x.id !== s.id))}
                      >
                        <Trash2 className="size-4" aria-hidden /> Xoá thư này
                      </Button>
                    </div>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function LetterBody({
  result,
  checkedDocs,
  onToggleDoc,
}: {
  result: LetterResult;
  checkedDocs: number[];
  onToggleDoc: (idx: number) => void;
}) {
  const [replyCopied, setReplyCopied] = useState(false);
  const days = daysUntil(result.deadlineDate);

  return (
    <>
      <div className="surface flex flex-wrap items-center justify-between gap-2 p-3.5 text-sm">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-dark" aria-hidden />
          <span>
            <b>Hạn chót (Frist):</b> {result.deadline}
          </span>
        </div>
        {days !== null && (
          <span className={`badge font-mono text-xs font-bold ${days <= 7 ? "badge-coral" : "badge-accent"}`}>
            {days > 0 ? `Còn ${days} ngày` : days === 0 ? "Hết hạn hôm nay" : `Quá hạn ${Math.abs(days)} ngày`}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <h3 className="text-sm font-bold text-foreground">Họ muốn gì</h3>
        <p className="text-[0.9375rem] leading-relaxed text-foreground/90">{result.summary}</p>
      </div>

      {result.actions.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-bold text-foreground">Việc cần làm</h3>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm leading-relaxed marker:font-semibold marker:text-accent-text">
            {result.actions.map((a, i) => (
              <li key={i}>{a}</li>
            ))}
          </ol>
        </div>
      )}

      {result.documents?.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-bold text-foreground">
            Giấy tờ cần nộp ({checkedDocs.length}/{result.documents.length})
          </h3>
          <ul className="flex flex-col gap-2">
            {result.documents.map((d, i) => {
              const checked = checkedDocs.includes(i);
              return (
                <li key={i}>
                  <label className="surface flex cursor-pointer items-start gap-2.5 p-2.5 text-sm leading-snug">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleDoc(i)}
                      className="mt-0.5"
                    />
                    <span className={checked ? "text-muted line-through" : "text-foreground"}>{d}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {result.consequence && (
        <div className="alert alert-warn text-sm leading-relaxed">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber" aria-hidden />
          <span>
            <b>Nếu không làm kịp:</b> {result.consequence}
          </span>
        </div>
      )}

      {result.terms.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-bold text-foreground">Từ khó trong thư</h3>
          <dl className="grid gap-x-4 gap-y-1.5 text-sm sm:grid-cols-[auto_1fr]">
            {result.terms.map((t) => (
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

      {result.suggestedReply && (
        <div className="surface flex flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground">Thư thủ tục gợi ý (tiếng Đức)</h3>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={() => {
                const full = `${result.suggestedReply!.subject ? `Betreff: ${result.suggestedReply!.subject}\n\n` : ""}${result.suggestedReply!.german}`;
                navigator.clipboard?.writeText(full).then(() => {
                  setReplyCopied(true);
                  setTimeout(() => setReplyCopied(false), 1800);
                });
              }}
            >
              {replyCopied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {replyCopied ? "Đã sao chép" : "Sao chép"}
            </Button>
          </div>
          {result.suggestedReply.subject && (
            <div lang="de" className="text-xs font-bold text-foreground">
              Betreff: {result.suggestedReply.subject}
            </div>
          )}
          <pre lang="de" className="rounded-lg border border-line bg-card p-3 font-sans text-xs leading-relaxed whitespace-pre-wrap text-foreground">
            {result.suggestedReply.german}
          </pre>
          {result.suggestedReply.vietnamese && (
            <p className="text-xs text-muted">
              <b>Tóm tắt tiếng Việt:</b> {result.suggestedReply.vietnamese}
            </p>
          )}
          {result.suggestedReply.deliveryTip && (
            <p className="text-xs text-muted">
              <b>Cách gửi:</b> {result.suggestedReply.deliveryTip}
            </p>
          )}
          <p className="text-[11px] leading-relaxed text-muted">
            Không tự động soạn thư phản đối quyết định (Widerspruch, Einspruch). Với Bescheid có hạn khiếu nại, hãy dùng mẫu Widerspruch giữ hạn hoặc hỏi Migrationsberatung / Rechtsanwalt.
          </p>
        </div>
      )}
    </>
  );
}

function LetterView({
  result,
  related,
  templates,
  transcript,
  isSample,
  onSave,
}: {
  result: LetterResult;
  related: Link_[];
  templates: Link_[];
  transcript?: string;
  isSample?: boolean;
  onSave: (checkedDocs: number[]) => void;
}) {
  const [savedOk, setSavedOk] = useState(false);
  const [reminded, setReminded] = useState(false);
  const [checkedDocs, setCheckedDocs] = useState<number[]>([]);

  return (
    <section aria-label="Giải thích thư" className="card flex flex-col gap-4 p-5 sm:p-6" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        {isSample && <span className="badge badge-grape font-mono text-[11px]">THƯ MẪU · HƯ CẤU</span>}
        <span className={`badge border font-bold ${URGENCY_CLS[result.urgency]}`}>Mức gấp: {result.urgency}</span>
        <span className="badge border border-line bg-sidebar font-semibold">{result.docType}</span>
        <span className="text-xs text-muted">Từ: {result.sender}</span>
      </div>

      <LetterBody
        result={result}
        checkedDocs={checkedDocs}
        onToggleDoc={(idx) =>
          setCheckedDocs((prev) => (prev.includes(idx) ? prev.filter((x) => x !== idx) : [...prev, idx]))
        }
      />

      <div className="flex flex-wrap gap-2">
        {result.deadlineDate && (
          <Button
            type="button"
            variant="default"
            size="sm"
            disabled={reminded}
            onClick={() => {
              addReminder(`${result.docType} – ${result.sender}`, result.deadlineDate);
              setReminded(true);
            }}
          >
            {reminded ? <Check className="size-4" aria-hidden /> : <BellPlus className="size-4" aria-hidden />}
            {reminded ? "Đã thêm vào Nhắc hạn" : `Thêm hạn ${result.deadlineDate.split("-").reverse().join(".")} vào Nhắc hạn`}
          </Button>
        )}
        <Button
          type="button"
          variant="default"
          size="sm"
          disabled={savedOk}
          onClick={() => {
            onSave(checkedDocs);
            setSavedOk(true);
          }}
        >
          {savedOk ? <Check className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
          {savedOk ? "Đã lưu vào Thư đã quét" : "Lưu vào Thư đã quét"}
        </Button>
        {reminded && (
          <Link href="/cam-nang/nhac-han" className="inline-flex items-center gap-1 self-center text-sm font-semibold text-link hover:underline">
            Xem Nhắc hạn <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>

      {transcript && (
        <details className="surface p-3.5 text-sm">
          <summary className="cursor-pointer font-semibold">
            {isSample ? "Xem nội dung lá thư mẫu (tiếng Đức)" : "Chữ AI đọc được từ ảnh (kiểm tra xem có đúng không)"}
          </summary>
          <pre lang="de" className="mt-2 font-sans text-xs leading-relaxed whitespace-pre-wrap text-muted">
            {transcript}
          </pre>
        </details>
      )}
      <TemplateLinks templates={templates} />
      <RelatedLinks related={related} />
      <Disclaimer />
    </section>
  );
}

function WriteView({
  result,
  templates,
  related,
  header,
  todayDe,
}: {
  result: WriteResult;
  templates: Link_[];
  related: Link_[];
  header: LocalHeaderData;
  todayDe: string;
}) {
  const [picked, setPicked] = useState(0);
  const [copied, setCopied] = useState(false);

  const versions: WriteVersion[] = useMemo(() => {
    if (result.versions?.length) return result.versions;
    if (result.german) {
      return [
        {
          id: "sachlich",
          label: "Trang trọng",
          subject: result.subject,
          germanBody: result.german,
          vietnamese: result.vietnamese,
        },
      ];
    }
    return [];
  }, [result]);

  const active = versions[picked] ?? versions[0];

  const dinDoc: Din5008Document | null = useMemo(() => {
    if (!active) return null;
    const senderName = header.senderName.trim() || "[Vor- und Nachname]";
    const street = header.senderStreet.trim() || "[Straße und Hausnummer]";
    const cityLine = header.senderCity.trim() || "[PLZ Ort]";
    const senderLines = [senderName, street, cityLine];
    if (header.senderPhone.trim()) senderLines.push(`Tel.: ${header.senderPhone.trim()}`);
    if (header.senderEmail.trim()) senderLines.push(`E-Mail: ${header.senderEmail.trim()}`);

    const recAddrLines = linesFromTextarea(header.recipientAddr);
    const recipientLines = [
      header.recipientName.trim() || "[Empfänger]",
      ...(recAddrLines.length ? recAddrLines : ["[Straße und Hausnummer]", "[PLZ Ort]"]),
    ];

    const metaLines: { label: string; value: string }[] = [];
    if (header.refNo.trim()) metaLines.push({ label: "Aktenzeichen / Kd.-Nr.", value: header.refNo.trim() });
    metaLines.push({ label: "Datum", value: todayDe });

    // Tách đoạn thân thư, bỏ lời chào/kết thừa nếu model lỡ sinh ra
    const paragraphs = active.germanBody
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p && !/^sehr geehrte/i.test(p) && !/^mit freundlichen grüßen/i.test(p));

    return {
      kind: "din5008",
      senderName,
      senderLines,
      returnAddressLine: `${senderName} · ${street} · ${cityLine}`,
      recipientLines,
      metaLines,
      cityDateLine: `${extractCity(header.senderCity, "[Ort]")}, ${todayDe}`,
      subject: active.subject || "Anfrage",
      salutation: buildSalutation(header.recipientName),
      bodyParagraphs: paragraphs.length ? paragraphs : [active.germanBody],
      closing: "Mit freundlichen Grüßen",
      signatureName: senderName,
    };
  }, [active, header, todayDe]);

  if (result.refused) {
    return (
      <section aria-label="Viết với AI" className="card flex flex-col gap-4 p-5 sm:p-6" aria-live="polite">
        <p className="alert alert-warn text-sm">
          <span>{result.reason}</span>
        </p>
        <TemplateLinks templates={templates} />
        <RelatedLinks related={related} />
      </section>
    );
  }

  if (!dinDoc || !active) return null;

  const plainText = formatRenderedAsPlainText(dinDoc);
  const emailParts = formatEmailBodyOnly(dinDoc);
  const mailtoHref = `mailto:?subject=${encodeURIComponent(emailParts.subject)}&body=${encodeURIComponent(emailParts.body)}`;

  return (
    <section aria-label="Thư tiếng Đức chuẩn DIN 5008" className="card flex flex-col gap-4 p-5 sm:p-6" aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chọn giọng thư">
          {versions.map((v, i) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={picked === i}
              onClick={() => setPicked(i)}
              className="chip text-xs"
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              navigator.clipboard?.writeText(plainText).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1800);
              });
            }}
          >
            {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copied ? "Đã chép" : "Sao chép thư"}
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => printHtmlViaIframe(buildDin5008PrintHtml(dinDoc, "HalloVN-Thu-AI-DIN5008"))}
          >
            <Printer className="size-4" aria-hidden /> Tải PDF (DIN 5008)
          </Button>
          <a href={mailtoHref} className={buttonVariants({ size: "sm" })}>
            <Mail className="size-4" aria-hidden /> Mở Email
          </a>
        </div>
      </div>

      {/* Bản xem trước DIN 5008 */}
      <div className="mau-thu-paper">
        <div className="mau-thu-paper-head">
          <span className="font-mono text-xs font-bold tracking-wide text-foreground uppercase">
            BRIEF · DIN 5008 · {active.label}
          </span>
          <span className="text-[11px] text-muted">Ô màu vàng là chỗ cần tự điền</span>
        </div>
        <div lang="de" className="mau-thu-paper-body flex flex-col gap-3.5 text-sm">
          <div className="grid gap-4 sm:grid-cols-[1.15fr_0.85fr]">
            <div>
              <div className="mau-thu-return-line">
                <HighlightBlanks text={dinDoc.returnAddressLine} />
              </div>
              <div className="text-xs leading-snug">
                {dinDoc.recipientLines.map((l, i) => (
                  <div key={i}>
                    <HighlightBlanks text={l} />
                  </div>
                ))}
              </div>
            </div>
            <div className="text-xs leading-snug text-muted sm:text-right">
              {dinDoc.senderLines.map((l, i) => (
                <div key={i}>
                  <HighlightBlanks text={l} />
                </div>
              ))}
              <div className="mt-2 border-t border-line pt-1.5">
                {dinDoc.metaLines.map((m) => (
                  <div key={m.label}>
                    <span className="font-semibold text-foreground">{m.label}:</span> <HighlightBlanks text={m.value} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="text-right text-xs text-muted">
            <HighlightBlanks text={dinDoc.cityDateLine} />
          </div>
          <h3 className="text-[15px] font-bold text-foreground">
            <HighlightBlanks text={dinDoc.subject} />
          </h3>
          <p>
            <HighlightBlanks text={dinDoc.salutation} />
          </p>
          <div className="flex flex-col gap-2.5 leading-relaxed">
            {dinDoc.bodyParagraphs.map((p, i) => (
              <p key={i}>
                <HighlightBlanks text={p} />
              </p>
            ))}
          </div>
          <div className="mt-2">
            <div>{dinDoc.closing}</div>
            <div className="mau-thu-sig-line" aria-hidden />
            <div className="font-medium">
              <HighlightBlanks text={dinDoc.signatureName} />
            </div>
          </div>
        </div>
      </div>

      {active.vietnamese && (
        <details className="flex flex-col gap-2" open>
          <summary className="cursor-pointer text-sm font-bold text-foreground">Bản dịch tiếng Việt ({active.label})</summary>
          <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-muted">{active.vietnamese}</p>
        </details>
      )}
      {result.notes.length > 0 && (
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed marker:text-accent-text">
          {result.notes.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}
      <TemplateLinks templates={templates} />
      <Disclaimer />
    </section>
  );
}

function TemplateLinks({ templates }: { templates: Link_[] }) {
  if (!templates?.length) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <h3 className="text-xs font-bold tracking-wide text-muted uppercase">Mẫu thư có sẵn phù hợp</h3>
      <ul className="flex flex-col gap-1">
        {templates.map((t) => (
          <li key={t.id}>
            <Link href={`/cam-nang/mau-thu/${t.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-link hover:underline">
              <FileText className="size-3.5" aria-hidden /> {t.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function RelatedLinks({ related }: { related: Link_[] }) {
  if (!related?.length) return null;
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
