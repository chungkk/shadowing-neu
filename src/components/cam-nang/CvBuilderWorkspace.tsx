"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, Copy, Languages, Loader2, Plus, Printer, RotateCcw, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import {
  buildSalutation,
  extractCity,
  formatRenderedAsPlainText,
  linesFromTextarea,
  maskPiiForAi,
  todayGermanDate,
  type Din5008Document,
  type LetterTemplateMeta,
} from "@/lib/mau-thu";
import {
  buildCvPrintHtml,
  createDefaultCv,
  createEmptyEntry,
  formatCvPeriod,
  type CvData,
  type CvEntry,
  type CvStyle,
} from "@/lib/mau-thu/cv-print";

const CV_STORAGE_KEY = "hallovn:cv-builder";
const CV_EVENT = "hallovn:cv-builder-change";
const SENDER_STORAGE_KEY = "hallovn:letter-sender";
const emptySubscribe = () => () => {};

type AiCoverVersion = {
  focus: "sachlich" | "persoenlich" | "kurz";
  label: string;
  subject: string;
  salutation: string;
  bodyParagraphs: string[];
  vietnamese: string;
};

function subscribeCv(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(CV_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(CV_EVENT, cb);
  };
}

function readCvRaw(): string {
  try {
    return localStorage.getItem(CV_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

function writeCv(cv: CvData | null) {
  try {
    if (cv === null) localStorage.removeItem(CV_STORAGE_KEY);
    else localStorage.setItem(CV_STORAGE_KEY, JSON.stringify(cv));
    window.dispatchEvent(new Event(CV_EVENT));
  } catch {}
}

function parseCv(raw: string): CvData {
  const base = createDefaultCv();
  if (raw) {
    try {
      const p = JSON.parse(raw) as Partial<CvData>;
      return {
        ...base,
        ...p,
        experience: Array.isArray(p.experience) && p.experience.length ? p.experience : base.experience,
        education: Array.isArray(p.education) && p.education.length ? p.education : base.education,
        languages: Array.isArray(p.languages) && p.languages.length ? p.languages : base.languages,
        style: p.style === "modern" || p.style === "kompakt" ? p.style : "klassisch",
      };
    } catch {}
  }
  try {
    const senderRaw = localStorage.getItem(SENDER_STORAGE_KEY);
    if (senderRaw) {
      const s = JSON.parse(senderRaw) as Record<string, string>;
      if (s.name) base.name = s.name;
      if (s.street) base.street = s.street;
      if (s.city) base.city = s.city;
      if (s.phone) base.phone = s.phone;
      if (s.email) base.email = s.email;
    }
  } catch {}
  return base;
}

const STYLE_OPTIONS: { id: CvStyle; label: string; hint: string }[] = [
  { id: "klassisch", label: "Cổ điển", hint: "Khung bảng chuẩn Đức truyền thống" },
  { id: "modern", label: "Hiện đại", hint: "Có dải màu đầu trang với tên & liên lạc" },
  { id: "kompakt", label: "Gọn (1 trang)", hint: "Cỡ chữ nhỏ gọn hơn để vừa 1 trang A4" },
];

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

export default function CvBuilderWorkspace({ template }: { template: LetterTemplateMeta }) {
  const rawCv = useSyncExternalStore(subscribeCv, readCvRaw, () => "");
  const cv = useMemo(() => parseCv(rawCv), [rawCv]);
  const todayDe = useSyncExternalStore(emptySubscribe, todayGermanDate, () => "04.12.2026");

  // AI dịch từng mục kinh nghiệm / học tập / kỹ năng
  const [trBusy, setTrBusy] = useState<string | null>(null);
  const [trResults, setTrResults] = useState<Record<string, { source: string; german: string }>>({});
  const [trError, setTrError] = useState<{ key: string; msg: string; login?: boolean } | null>(null);

  // Anschreiben · Thư xin việc (ghép cục bộ + AI 3 phiên bản)
  const [companyBlock, setCompanyBlock] = useState("");
  const [jobAd, setJobAd] = useState("");
  const [motivation, setMotivation] = useState("");
  const [aiVersions, setAiVersions] = useState<AiCoverVersion[]>([]);
  const [pickedVersion, setPickedVersion] = useState(0);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverError, setCoverError] = useState<{ msg: string; login?: boolean } | null>(null);
  const [copied, setCopied] = useState(false);
  const [previewTab, setPreviewTab] = useState<"cv" | "anschreiben">("cv");

  const updateCv = (patch: Partial<CvData>) => {
    writeCv({ ...cv, ...patch });
  };

  const updateListEntry = (listKey: "experience" | "education", index: number, patch: Partial<CvEntry>) => {
    const next = cv[listKey].map((item, i) => (i === index ? { ...item, ...patch } : item));
    updateCv({ [listKey]: next });
  };

  async function translateToGerman(key: string, sourceText: string) {
    const clean = sourceText.trim();
    if (!clean) return;
    setTrBusy(key);
    setTrError(null);
    try {
      const r = await fetch("/api/v1/tro-ly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "to_de", text: maskPiiForAi(clean), context: "cv_details" }),
      });
      const data = (await r.json().catch(() => ({}))) as { result?: { german?: string }; error?: string };
      if (r.status === 401) {
        setTrError({ key, msg: "Đăng nhập (miễn phí) để dùng AI dịch sang tiếng Đức.", login: true });
        return;
      }
      if (!r.ok || !data.result?.german) throw new Error(data.error || "Không dịch được lúc này.");
      setTrResults((prev) => ({ ...prev, [key]: { source: clean, german: data.result!.german! } }));
    } catch (e) {
      setTrError({ key, msg: (e as Error).message });
    } finally {
      setTrBusy(null);
    }
  }

  async function generateCoverLetters() {
    setCoverBusy(true);
    setCoverError(null);
    try {
      const cvSummaryParts: string[] = [];
      const exp = cv.experience
        .filter((e) => e.title.trim() || e.org.trim())
        .map((e) => `${formatCvPeriod(e.from, e.to)}: ${e.title} (${e.org}) ${e.details}`.trim());
      if (exp.length) cvSummaryParts.push(`Berufserfahrung:\n${exp.join("\n")}`);
      const edu = cv.education
        .filter((e) => e.title.trim() || e.org.trim())
        .map((e) => `${formatCvPeriod(e.from, e.to)}: ${e.title} (${e.org})`.trim());
      if (edu.length) cvSummaryParts.push(`Ausbildung:\n${edu.join("\n")}`);
      const langs = cv.languages
        .filter((l) => l.lang.trim())
        .map((l) => `${l.lang.trim()} (${l.level.trim()})`)
        .join(", ");
      if (langs) cvSummaryParts.push(`Sprachen: ${langs}`);
      if (cv.skills.trim()) cvSummaryParts.push(`Kenntnisse: ${cv.skills.trim()}`);

      const r = await fetch("/api/v1/tro-ly", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "cover_letter",
          text: maskPiiForAi(jobAd),
          motivation: maskPiiForAi(motivation),
          cvSummary: maskPiiForAi(cvSummaryParts.join("\n\n")),
        }),
      });
      const data = (await r.json().catch(() => ({}))) as { result?: { versions?: AiCoverVersion[] }; error?: string };
      if (r.status === 401) {
        setCoverError({ msg: "Đăng nhập (miễn phí) để AI soạn 3 bản Anschreiben theo tin tuyển dụng.", login: true });
        return;
      }
      if (!r.ok || !data.result?.versions?.length) throw new Error(data.error || "Không soạn được thư lúc này.");
      setAiVersions(data.result.versions);
      setPickedVersion(0);
      setPreviewTab("anschreiben");
    } catch (e) {
      setCoverError({ msg: (e as Error).message });
    } finally {
      setCoverBusy(false);
    }
  }

  // Ghép Anschreiben DIN 5008 cục bộ trên trình duyệt (từ AI version đang chọn hoặc mẫu tĩnh dự phòng)
  const anschreibenDoc: Din5008Document = useMemo(() => {
    const senderName = cv.name.trim() || "[Vor- und Nachname]";
    const street = cv.street.trim() || "[Straße und Hausnummer]";
    const cityLine = cv.city.trim() || "[PLZ Ort]";
    const senderLines = [senderName, street, cityLine];
    if (cv.phone.trim()) senderLines.push(`Tel.: ${cv.phone.trim()}`);
    if (cv.email.trim()) senderLines.push(`E-Mail: ${cv.email.trim()}`);
    const recipientLines = linesFromTextarea(companyBlock);
    const contactLine = recipientLines.find((l) => /^(frau|herrn?)\s+\S/i.test(l));
    const chosen = aiVersions[pickedVersion];

    return {
      kind: "din5008",
      senderName,
      senderLines,
      returnAddressLine: `${senderName} · ${street} · ${cityLine}`,
      recipientLines: recipientLines.length ? recipientLines : ["[Unternehmen]", "[Straße und Hausnummer]", "[PLZ Ort]"],
      metaLines: [{ label: "Datum", value: todayDe }],
      cityDateLine: `${extractCity(cv.city, "[Ort]")}, ${todayDe}`,
      subject: chosen?.subject || "Bewerbung als [Stelle / Ausbildungsplatz]",
      salutation: contactLine ? buildSalutation(contactLine) : chosen?.salutation || "Sehr geehrte Damen und Herren,",
      bodyParagraphs: chosen?.bodyParagraphs?.length
        ? chosen.bodyParagraphs
        : [
            "mit großem Interesse bewerbe ich mich bei Ihnen um die ausgeschriebene Stelle.",
            motivation.trim() || "[Dán tin tuyển dụng & bấm „Soạn 3 bản Anschreiben bằng AI“ để AI viết thư riêng cho bạn.]",
            "Über eine Einladung zu einem persönlichen Vorstellungsgespräch freue ich mich sehr.",
          ],
      closing: "Mit freundlichen Grüßen",
      signatureName: senderName,
      attachments: ["Tabellarischer Lebenslauf", "Zeugnisse & Sprachzertifikat"],
    };
  }, [cv, companyBlock, aiVersions, pickedVersion, todayDe, motivation]);

  const handleCopyCover = async () => {
    try {
      await navigator.clipboard.writeText(formatRenderedAsPlainText(anschreibenDoc));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const renderEntryEditor = (listKey: "experience" | "education", title: string, hint: string) => {
    const entries = cv[listKey];
    return (
      <section className="card flex flex-col gap-3.5 p-4 sm:p-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">{title}</h2>
          <span className="text-xs text-muted">{hint}</span>
        </div>
        <div className="flex flex-col gap-4">
          {entries.map((entry, idx) => {
            const trKey = `${listKey}:${idx}`;
            const trimmedDetails = entry.details.trim();
            const trHit = trResults[trKey]?.source === trimmedDetails ? trResults[trKey].german : "";
            return (
              <div key={idx} className="surface flex flex-col gap-3 p-3.5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="field">
                    <span className="text-xs font-semibold">Từ (tháng/năm)</span>
                    <input
                      type="month"
                      value={entry.from}
                      onChange={(e) => updateListEntry(listKey, idx, { from: e.target.value })}
                      className="input w-full"
                    />
                  </label>
                  <label className="field">
                    <span className="text-xs font-semibold">Đến (để trống nếu đang làm/học)</span>
                    <input
                      type="month"
                      value={entry.to}
                      onChange={(e) => updateListEntry(listKey, idx, { to: e.target.value })}
                      className="input w-full"
                    />
                  </label>
                </div>
                <label className="field">
                  <span className="text-xs font-semibold">Chức danh hoặc bằng cấp (tiếng Đức)</span>
                  <input
                    type="text"
                    maxLength={200}
                    value={entry.title}
                    placeholder={listKey === "experience" ? "Minijob als Servicekraft / Praktikum Pflege" : "Ausbildung zum Pflegefachmann / Abitur"}
                    onChange={(e) => updateListEntry(listKey, idx, { title: e.target.value })}
                    className="input w-full"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="field">
                    <span className="text-xs font-semibold">Nơi làm / Trường học</span>
                    <input
                      type="text"
                      maxLength={200}
                      value={entry.org}
                      placeholder="Café Muster / Seniorenheim Sonnenschein"
                      onChange={(e) => updateListEntry(listKey, idx, { org: e.target.value })}
                      className="input w-full"
                    />
                  </label>
                  <label className="field">
                    <span className="text-xs font-semibold">Thành phố</span>
                    <input
                      type="text"
                      maxLength={100}
                      value={entry.place}
                      placeholder="Berlin / Hà Nội"
                      onChange={(e) => updateListEntry(listKey, idx, { place: e.target.value })}
                      className="input w-full"
                    />
                  </label>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="field">
                    <span className="text-xs font-semibold">Việc chính (mỗi dòng 1 ý — viết tiếng Việt hoặc tiếng Đức)</span>
                    <textarea
                      rows={2}
                      maxLength={1500}
                      value={entry.details}
                      placeholder="Phục vụ khách hàng, thu ngân, dọn dẹp quầy bar…"
                      onChange={(e) => updateListEntry(listKey, idx, { details: e.target.value })}
                      className="input min-h-20 w-full resize-y"
                    />
                  </label>
                  {trimmedDetails && trimmedDetails.length <= 600 && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        type="button"
                        variant="default"
                        size="sm"
                        disabled={trBusy !== null}
                        onClick={() => translateToGerman(trKey, trimmedDetails)}
                      >
                        {trBusy === trKey ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Languages className="size-3.5" aria-hidden />}
                        {trBusy === trKey ? "Đang dịch…" : "Viết sang tiếng Đức (AI)"}
                      </Button>
                    </div>
                  )}
                  {trError?.key === trKey && (
                    <p className="text-xs text-red-dark">
                      {trError.msg}{" "}
                      {trError.login && (
                        <Link href={`/login?next=/cam-nang/mau-thu/${template.id}`} className="font-bold underline">
                          Đăng nhập
                        </Link>
                      )}
                    </p>
                  )}
                  {trHit && (
                    <div className="card flex flex-col gap-2 border-accent/30 bg-sidebar p-3 text-xs">
                      <span className="font-semibold text-accent-text">AI viết sang tiếng Đức · Đọc lại trước khi dùng</span>
                      <pre lang="de" className="font-sans whitespace-pre-wrap text-foreground">
                        {trHit}
                      </pre>
                      <div>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            updateListEntry(listKey, idx, { details: trHit });
                            setTrResults((prev) => {
                              const copy = { ...prev };
                              delete copy[trKey];
                              return copy;
                            });
                          }}
                        >
                          Dùng bản này
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
                {entries.length > 1 && (
                  <div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => updateCv({ [listKey]: entries.filter((_, j) => j !== idx) })}
                    >
                      <Trash2 className="size-3.5" aria-hidden /> Xoá mục này
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {entries.length < 15 && (
          <div>
            <Button type="button" variant="default" size="sm" onClick={() => updateCv({ [listKey]: [...entries, createEmptyEntry()] })}>
              <Plus className="size-3.5" aria-hidden /> Thêm mục ({entries.length}/15)
            </Button>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-7">
      {/* Cột trái: Trình soạn CV từng mục + AI Anschreiben */}
      <div className="mau-thu-no-print flex min-w-0 flex-col gap-4">
        <div className="card flex flex-wrap items-center justify-between gap-2 p-4">
          <span className="text-xs text-muted">CV tự động lưu ngay trên trình duyệt của bạn, tạo PDF miễn phí 100%.</span>
          <Button type="button" variant="ghost" size="sm" onClick={() => writeCv(null)}>
            <RotateCcw className="size-3.5" aria-hidden /> Đặt lại CV
          </Button>
        </div>

        {/* 1. Persönliche Daten */}
        <section className="card flex flex-col gap-3.5 p-4 sm:p-5">
          <h2 className="text-sm font-bold text-foreground">1. Persönliche Daten · Thông tin cá nhân</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field sm:col-span-2">
              <span className="text-xs font-semibold">Họ và tên *</span>
              <input
                type="text"
                maxLength={120}
                value={cv.name}
                placeholder="Nguyễn Văn An"
                onChange={(e) => updateCv({ name: e.target.value })}
                className="input w-full"
              />
            </label>
            <label className="field">
              <span className="text-xs font-semibold">Đường, số nhà</span>
              <input
                type="text"
                maxLength={200}
                value={cv.street}
                placeholder="Musterstraße 12"
                onChange={(e) => updateCv({ street: e.target.value })}
                className="input w-full"
              />
            </label>
            <label className="field">
              <span className="text-xs font-semibold">PLZ, thành phố</span>
              <input
                type="text"
                maxLength={120}
                value={cv.city}
                placeholder="10115 Berlin"
                onChange={(e) => updateCv({ city: e.target.value })}
                className="input w-full"
              />
            </label>
            <label className="field">
              <span className="text-xs font-semibold">Điện thoại</span>
              <input
                type="tel"
                maxLength={60}
                value={cv.phone}
                placeholder="+49 170 1234567"
                onChange={(e) => updateCv({ phone: e.target.value })}
                className="input w-full"
              />
            </label>
            <label className="field">
              <span className="text-xs font-semibold">Email</span>
              <input
                type="email"
                maxLength={200}
                value={cv.email}
                placeholder="ten.cua.ban@example.de"
                onChange={(e) => updateCv({ email: e.target.value })}
                className="input w-full"
              />
            </label>
            <label className="field">
              <span className="text-xs font-semibold">Ngày sinh (tuỳ chọn, vd. 15.05.2001)</span>
              <input
                type="text"
                maxLength={40}
                value={cv.birth}
                placeholder="TT.MM.JJJJ"
                onChange={(e) => updateCv({ birth: e.target.value })}
                className="input w-full"
              />
            </label>
            <label className="field">
              <span className="text-xs font-semibold">Quốc tịch (tuỳ chọn)</span>
              <input
                type="text"
                maxLength={60}
                value={cv.nationality}
                placeholder="vietnamesisch"
                onChange={(e) => updateCv({ nationality: e.target.value })}
                className="input w-full"
              />
            </label>
          </div>
        </section>

        {/* 2. Berufserfahrung */}
        {renderEntryEditor("experience", "2. Berufserfahrung · Kinh nghiệm & thực tập", "Xếp việc mới nhất lên đầu")}

        {/* 3. Ausbildung */}
        {renderEntryEditor("education", "3. Ausbildung · Học tập & bằng cấp", "Trường, học nghề, đại học")}

        {/* 4. Sprachkenntnisse */}
        <section className="card flex flex-col gap-3.5 p-4 sm:p-5">
          <h2 className="text-sm font-bold text-foreground">4. Sprachkenntnisse · Ngoại ngữ</h2>
          <div className="flex flex-col gap-2.5">
            {cv.languages.map((item, idx) => (
              <div key={idx} className="grid items-end gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
                <label className="field">
                  <span className="text-xs font-semibold">Ngôn ngữ</span>
                  <input
                    type="text"
                    maxLength={60}
                    value={item.lang}
                    placeholder="Deutsch"
                    onChange={(e) =>
                      updateCv({
                        languages: cv.languages.map((l, i) => (i === idx ? { ...l, lang: e.target.value } : l)),
                      })
                    }
                    className="input w-full"
                  />
                </label>
                <label className="field">
                  <span className="text-xs font-semibold">Trình độ</span>
                  <input
                    type="text"
                    maxLength={80}
                    value={item.level}
                    placeholder="B2 (telc)"
                    onChange={(e) =>
                      updateCv({
                        languages: cv.languages.map((l, i) => (i === idx ? { ...l, level: e.target.value } : l)),
                      })
                    }
                    className="input w-full"
                  />
                </label>
                {cv.languages.length > 1 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label="Xoá ngôn ngữ"
                    onClick={() => updateCv({ languages: cv.languages.filter((_, i) => i !== idx) })}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                )}
              </div>
            ))}
          </div>
          {cv.languages.length < 10 && (
            <div>
              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={() => updateCv({ languages: [...cv.languages, { lang: "", level: "" }] })}
              >
                <Plus className="size-3.5" aria-hidden /> Thêm ngôn ngữ ({cv.languages.length}/10)
              </Button>
            </div>
          )}
        </section>

        {/* 5. Kenntnisse */}
        <section className="card flex flex-col gap-3 p-4 sm:p-5">
          <h2 className="text-sm font-bold text-foreground">5. Kenntnisse · Kỹ năng &amp; bằng lái</h2>
          <label className="field">
            <span className="text-xs font-semibold">Mỗi dòng một ý (viết tiếng Việt hoặc tiếng Đức)</span>
            <textarea
              rows={3}
              maxLength={2000}
              value={cv.skills}
              placeholder={"MS Office (Word, Excel)\nFührerschein Klasse B\nTeamfähigkeit und Belastbarkeit"}
              onChange={(e) => updateCv({ skills: e.target.value })}
              className="input min-h-22 w-full resize-y"
            />
          </label>
          {cv.skills.trim() && cv.skills.trim().length <= 600 && (
            <div>
              <Button
                type="button"
                variant="default"
                size="sm"
                disabled={trBusy !== null}
                onClick={() => translateToGerman("skills", cv.skills)}
              >
                {trBusy === "skills" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Languages className="size-3.5" aria-hidden />}
                {trBusy === "skills" ? "Đang dịch…" : "Viết sang tiếng Đức (AI)"}
              </Button>
            </div>
          )}
          {trResults.skills?.source === cv.skills.trim() && (
            <div className="card flex flex-col gap-2 border-accent/30 bg-sidebar p-3 text-xs">
              <span className="font-semibold text-accent-text">AI viết sang tiếng Đức · Đọc lại trước khi dùng</span>
              <pre lang="de" className="font-sans whitespace-pre-wrap text-foreground">
                {trResults.skills.german}
              </pre>
              <div>
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    updateCv({ skills: trResults.skills.german });
                    setTrResults((prev) => {
                      const copy = { ...prev };
                      delete copy.skills;
                      return copy;
                    });
                  }}
                >
                  Dùng bản này
                </Button>
              </div>
            </div>
          )}
        </section>

        {/* 6. Kiểu Lebenslauf (PDF) */}
        <section className="card flex flex-col gap-3 p-4 sm:p-5">
          <h2 className="text-sm font-bold text-foreground">6. Kiểu Lebenslauf (PDF)</h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn kiểu CV">
            {STYLE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={cv.style === opt.id}
                onClick={() => {
                  updateCv({ style: opt.id });
                  setPreviewTab("cv");
                }}
                className="chip text-xs"
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">
            {STYLE_OPTIONS.find((s) => s.id === cv.style)?.hint}
          </p>
        </section>

        {/* 7. Anschreiben · Thư xin việc (AI 3 phiên bản) */}
        <section className="card flex flex-col gap-3.5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-foreground">
              <Sparkles className="size-4 text-accent-text" aria-hidden /> 7. Anschreiben · Thư xin việc bằng AI (3 bản)
            </h2>
            <span className="badge badge-accent text-[11px]">Miễn phí</span>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            AI đọc phần kinh nghiệm/học tập trong CV của bạn (KHÔNG gửi tên, địa chỉ, SĐT, email) cùng tin tuyển dụng để soạn 3 bản thư tiếng Đức (Trang trọng · Nêu động lực · Ngắn gọn).
          </p>
          <label className="field">
            <span className="text-xs font-semibold">Công ty, người nhận, địa chỉ (mỗi dòng 1 ý — chỉ ghép cục bộ trên máy)</span>
            <textarea
              rows={3}
              maxLength={300}
              value={companyBlock}
              placeholder={"Muster Klinik GmbH\nFrau Weber\nKlinikstraße 1\n10115 Berlin"}
              onChange={(e) => setCompanyBlock(e.target.value)}
              className="input min-h-20 w-full resize-y"
            />
          </label>
          <label className="field">
            <span className="text-xs font-semibold">Tin tuyển dụng (dán nguyên văn tiếng Đức hoặc mô tả vị trí) *</span>
            <textarea
              rows={5}
              maxLength={8000}
              value={jobAd}
              placeholder="Dán tin tuyển dụng (Stellenanzeige) vào đây (ít nhất 20 ký tự)…"
              onChange={(e) => setJobAd(e.target.value)}
              className="input min-h-28 w-full resize-y"
            />
          </label>
          <label className="field">
            <span className="text-xs font-semibold">Vì sao bạn muốn công việc này? (viết tiếng Việt hay tiếng Đức đều được)</span>
            <textarea
              rows={3}
              maxLength={3000}
              value={motivation}
              placeholder="Ví dụ: Tôi yêu thích chăm sóc người cao tuổi, đã thực tập 6 tháng, chịu khó và muốn gắn bó lâu dài tại Đức…"
              onChange={(e) => setMotivation(e.target.value)}
              className="input min-h-20 w-full resize-y"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={coverBusy || jobAd.trim().length < 20}
              onClick={generateCoverLetters}
            >
              {coverBusy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Sparkles className="size-4" aria-hidden />}
              {coverBusy ? "Đang soạn 3 bản…" : "Soạn 3 bản Anschreiben bằng AI"}
            </Button>
          </div>
          {coverError && (
            <p role="alert" className="alert alert-err text-xs">
              <span>
                {coverError.msg}{" "}
                {coverError.login && (
                  <Link href={`/login?next=/cam-nang/mau-thu/${template.id}`} className="font-bold underline">
                    Đăng nhập
                  </Link>
                )}
              </span>
            </p>
          )}
        </section>

        <div className="alert alert-info text-xs leading-relaxed">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
          <span>
            <b>Bảo mật:</b> Tên, địa chỉ, điện thoại, email của bạn được lưu cục bộ trên trình duyệt và chỉ ghép trực tiếp vào bản PDF trên máy — không gửi lên máy chủ AI.
          </span>
        </div>
      </div>

      {/* Cột phải dính: Xem trước trực tiếp Lebenslauf / Anschreiben & Xuất PDF */}
      <div className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-20">
        <div className="mau-thu-no-print flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => printHtmlViaIframe(buildCvPrintHtml(cv, todayDe, anschreibenDoc, "cv", `Lebenslauf-${cv.name || "HalloVN"}`))}
          >
            <Printer className="size-4" aria-hidden /> Tải Lebenslauf (PDF)
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => printHtmlViaIframe(buildCvPrintHtml(cv, todayDe, anschreibenDoc, "anschreiben", `Anschreiben-${cv.name || "HalloVN"}`))}
          >
            <Printer className="size-4" aria-hidden /> Tải Anschreiben (PDF)
          </Button>
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={() => printHtmlViaIframe(buildCvPrintHtml(cv, todayDe, anschreibenDoc, "both", `Bewerbung-${cv.name || "HalloVN"}`))}
          >
            <Printer className="size-4" aria-hidden /> Tải trọn bộ (2 trang)
          </Button>
        </div>

        {/* Chuyển xem trước CV / Anschreiben */}
        <div className="mau-thu-no-print flex flex-wrap items-center justify-between gap-2">
          <div className="tabs w-fit" role="tablist" aria-label="Xem trước hồ sơ">
            <button type="button" role="tab" aria-selected={previewTab === "cv"} className="tab" onClick={() => setPreviewTab("cv")}>
              Lebenslauf ({STYLE_OPTIONS.find((s) => s.id === cv.style)?.label})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === "anschreiben"}
              className="tab"
              onClick={() => setPreviewTab("anschreiben")}
            >
              Anschreiben {aiVersions.length > 0 ? `(${aiVersions.length} bản AI)` : ""}
            </button>
          </div>
          {previewTab === "anschreiben" && (
            <Button type="button" variant="ghost" size="sm" onClick={handleCopyCover}>
              {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
              {copied ? "Đã chép" : "Sao chép thư"}
            </Button>
          )}
        </div>

        {/* Chọn 1 trong 3 bản AI Anschreiben */}
        {previewTab === "anschreiben" && aiVersions.length > 1 && (
          <div className="mau-thu-no-print flex flex-wrap items-center gap-2" role="group" aria-label="Chọn bản Anschreiben">
            {aiVersions.map((ver, idx) => (
              <button
                key={ver.focus}
                type="button"
                aria-pressed={pickedVersion === idx}
                onClick={() => setPickedVersion(idx)}
                className="chip text-xs"
              >
                {ver.label}
              </button>
            ))}
          </div>
        )}

        {/* Khung xem trước giấy */}
        <div className="mau-thu-paper overflow-hidden">
          {previewTab === "cv" ? (
            <div lang="de" className={cv.style === "kompakt" ? "text-xs leading-snug" : "text-sm leading-relaxed"}>
              {cv.style === "modern" ? (
                <div className="bg-emerald-950 px-5 py-4 text-white">
                  <div className="text-[10px] font-semibold tracking-widest text-emerald-300 uppercase">Lebenslauf</div>
                  <h3 className="mt-0.5 text-lg font-bold">{cv.name.trim() || "[Vor- und Nachname]"}</h3>
                  <p className="mt-1 text-xs text-emerald-100/90">
                    {[cv.street.trim(), cv.city.trim(), cv.phone.trim(), cv.email.trim()].filter(Boolean).join(" · ") ||
                      "[Anschrift · Telefon · E-Mail]"}
                  </p>
                </div>
              ) : (
                <div className="mau-thu-paper-head">
                  <div>
                    <span className="block font-mono text-[10px] font-bold tracking-widest text-muted uppercase">LEBENSLAUF</span>
                    <h3 className="text-base font-extrabold text-foreground">{cv.name.trim() || "[Vor- und Nachname]"}</h3>
                  </div>
                  <span className="badge badge-muted text-[11px]">{STYLE_OPTIONS.find((s) => s.id === cv.style)?.label}</span>
                </div>
              )}

              <div className="mau-thu-paper-body flex flex-col gap-4">
                {cv.style !== "modern" && (
                  <div className="flex flex-col gap-1.5">
                    <h4 className="border-b border-line pb-1 text-xs font-bold tracking-wider text-accent-text uppercase">Persönliche Daten</h4>
                    <dl className="grid gap-1 text-xs sm:grid-cols-[8.5rem_1fr]">
                      <dt className="font-semibold text-muted">Anschrift</dt>
                      <dd>{[cv.street.trim(), cv.city.trim()].filter(Boolean).join(", ") || "[Anschrift]"}</dd>
                      {cv.phone.trim() && (
                        <>
                          <dt className="font-semibold text-muted">Telefon</dt>
                          <dd>{cv.phone.trim()}</dd>
                        </>
                      )}
                      {cv.email.trim() && (
                        <>
                          <dt className="font-semibold text-muted">E-Mail</dt>
                          <dd>{cv.email.trim()}</dd>
                        </>
                      )}
                      {cv.birth.trim() && (
                        <>
                          <dt className="font-semibold text-muted">Geburtsdatum</dt>
                          <dd>{cv.birth.trim()}</dd>
                        </>
                      )}
                      {cv.nationality.trim() && (
                        <>
                          <dt className="font-semibold text-muted">Staatsangehörigkeit</dt>
                          <dd>{cv.nationality.trim()}</dd>
                        </>
                      )}
                    </dl>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <h4 className="border-b border-line pb-1 text-xs font-bold tracking-wider text-accent-text uppercase">
                    Berufserfahrung &amp; Praktika
                  </h4>
                  {cv.experience.some((e) => e.title.trim() || e.org.trim() || e.details.trim()) ? (
                    <div className="flex flex-col gap-2.5">
                      {cv.experience
                        .filter((e) => e.title.trim() || e.org.trim() || e.details.trim())
                        .map((e, i) => (
                          <div key={i} className="grid gap-1 sm:grid-cols-[8.5rem_1fr]">
                            <div className="text-xs font-semibold text-muted">{formatCvPeriod(e.from, e.to) || "—"}</div>
                            <div>
                              <div className="font-bold text-foreground">{e.title.trim() || "[Position]"}</div>
                              {(e.org.trim() || e.place.trim()) && (
                                <div className="text-xs text-muted">{[e.org.trim(), e.place.trim()].filter(Boolean).join(" · ")}</div>
                              )}
                              {linesFromTextarea(e.details).length > 0 && (
                                <ul className="mt-1 list-disc pl-4 text-xs text-foreground/90">
                                  {linesFromTextarea(e.details).map((b, j) => (
                                    <li key={j}>{b.replace(/^[-•*]\s*/, "")}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted">Nhập kinh nghiệm làm việc hoặc thực tập ở cột bên trái.</p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <h4 className="border-b border-line pb-1 text-xs font-bold tracking-wider text-accent-text uppercase">
                    Ausbildung &amp; Studium
                  </h4>
                  {cv.education.some((e) => e.title.trim() || e.org.trim() || e.details.trim()) ? (
                    <div className="flex flex-col gap-2.5">
                      {cv.education
                        .filter((e) => e.title.trim() || e.org.trim() || e.details.trim())
                        .map((e, i) => (
                          <div key={i} className="grid gap-1 sm:grid-cols-[8.5rem_1fr]">
                            <div className="text-xs font-semibold text-muted">{formatCvPeriod(e.from, e.to) || "—"}</div>
                            <div>
                              <div className="font-bold text-foreground">{e.title.trim() || "[Abschluss]"}</div>
                              {(e.org.trim() || e.place.trim()) && (
                                <div className="text-xs text-muted">{[e.org.trim(), e.place.trim()].filter(Boolean).join(" · ")}</div>
                              )}
                              {linesFromTextarea(e.details).length > 0 && (
                                <ul className="mt-1 list-disc pl-4 text-xs text-foreground/90">
                                  {linesFromTextarea(e.details).map((b, j) => (
                                    <li key={j}>{b.replace(/^[-•*]\s*/, "")}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted">Nhập trường học, khoá học nghề hoặc bằng cấp ở cột bên trái.</p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <h4 className="border-b border-line pb-1 text-xs font-bold tracking-wider text-accent-text uppercase">Sprachkenntnisse</h4>
                  <dl className="grid gap-1 text-xs sm:grid-cols-[8.5rem_1fr]">
                    {cv.languages
                      .filter((l) => l.lang.trim() || l.level.trim())
                      .map((l, i) => (
                        <div key={i} className="contents">
                          <dt className="font-semibold text-muted">{l.lang.trim() || "—"}</dt>
                          <dd>{l.level.trim() || "—"}</dd>
                        </div>
                      ))}
                  </dl>
                </div>

                {linesFromTextarea(cv.skills).length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <h4 className="border-b border-line pb-1 text-xs font-bold tracking-wider text-accent-text uppercase">
                      Kenntnisse &amp; Fähigkeiten
                    </h4>
                    <ul className="list-disc pl-4 text-xs text-foreground/90">
                      {linesFromTextarea(cv.skills).map((s, i) => (
                        <li key={i}>{s.replace(/^[-•*]\s*/, "")}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="mt-2 border-t border-line pt-3 text-xs text-muted">
                  <div>
                    {extractCity(cv.city, "[Ort]")}, {todayDe}
                  </div>
                  <div className="mau-thu-sig-line mt-1" aria-hidden />
                  <div className="font-medium text-foreground">{cv.name.trim() || "[Vor- und Nachname]"}</div>
                </div>
              </div>
            </div>
          ) : (
            <div lang="de" className="mau-thu-paper-body flex flex-col gap-3.5 text-sm">
              <div className="mau-thu-return-line">{anschreibenDoc.returnAddressLine}</div>
              <div className="text-xs leading-snug">
                {anschreibenDoc.recipientLines.map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </div>
              <div className="text-right text-xs text-muted">{anschreibenDoc.cityDateLine}</div>
              <h3 className="text-[15px] font-bold text-foreground">{anschreibenDoc.subject}</h3>
              <p>{anschreibenDoc.salutation}</p>
              <div className="flex flex-col gap-2.5 leading-relaxed">
                {anschreibenDoc.bodyParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
              <div className="mt-2">
                <div>{anschreibenDoc.closing}</div>
                <div className="mau-thu-sig-line" aria-hidden />
                <div className="font-medium">{anschreibenDoc.signatureName}</div>
              </div>
              {aiVersions[pickedVersion]?.vietnamese && (
                <div lang="vi" className="mt-2 rounded-lg border border-line bg-sidebar p-3 text-xs text-muted">
                  <b className="text-foreground">Tóm tắt bản này (tiếng Việt):</b> {aiVersions[pickedVersion].vietnamese}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
