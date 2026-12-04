import { extractCity, formatMonthYearDe, linesFromTextarea } from "./helpers";
import type { Din5008Document } from "./types";

export type CvEntry = {
  from: string;
  to: string;
  title: string;
  org: string;
  place: string;
  details: string;
};

export type CvLangItem = {
  lang: string;
  level: string;
};

export type CvStyle = "klassisch" | "modern" | "kompakt";

export type CvData = {
  name: string;
  street: string;
  city: string;
  phone: string;
  email: string;
  birth: string;
  birthplace: string;
  nationality: string;
  experience: CvEntry[];
  education: CvEntry[];
  languages: CvLangItem[];
  skills: string;
  style: CvStyle;
};

export function createEmptyEntry(): CvEntry {
  return { from: "", to: "", title: "", org: "", place: "", details: "" };
}

export function createDefaultCv(): CvData {
  return {
    name: "",
    street: "",
    city: "",
    phone: "",
    email: "",
    birth: "",
    birthplace: "",
    nationality: "vietnamesisch",
    experience: [createEmptyEntry()],
    education: [createEmptyEntry()],
    languages: [
      { lang: "Vietnamesisch", level: "Muttersprache" },
      { lang: "Deutsch", level: "B2 (telc)" },
    ],
    skills: "",
    style: "klassisch",
  };
}

export function formatCvPeriod(from?: string, to?: string): string {
  const f = formatMonthYearDe(from, "");
  const t = formatMonthYearDe(to, "");
  if (f && t) return `${f} – ${t}`;
  if (f) return `${f} – heute`;
  if (t) return `bis ${t}`;
  return "";
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderDin5008Section(doc: Din5008Document): string {
  const senderRight = doc.senderLines.map((l) => `<div>${escapeHtml(l)}</div>`).join("");
  const recipientHtml = doc.recipientLines.map((l) => `<div>${escapeHtml(l)}</div>`).join("");
  const metaHtml = doc.metaLines
    .map((m) => `<div><span class="meta-k">${escapeHtml(m.label)}:</span> ${escapeHtml(m.value)}</div>`)
    .join("");
  const paragraphsHtml = doc.bodyParagraphs
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");
  const attachmentsHtml =
    doc.attachments && doc.attachments.length > 0
      ? `<div class="attachments"><strong>Anlagen:</strong><ul>${doc.attachments.map((a) => `<li>${escapeHtml(a)}</li>`).join("")}</ul></div>`
      : "";

  return `
  <section class="sheet din5008">
    <div class="fold fold-1" aria-hidden="true"></div>
    <div class="fold fold-2" aria-hidden="true"></div>
    <div class="punch" aria-hidden="true"></div>
    <div class="top-grid">
      <div class="address-zone">
        <div class="return-line">${escapeHtml(doc.returnAddressLine)}</div>
        <div class="recipient">${recipientHtml}</div>
      </div>
      <div class="info-block">
        <div class="sender-block">${senderRight}</div>
        <div class="meta-block">${metaHtml}</div>
      </div>
    </div>
    <div class="city-date">${escapeHtml(doc.cityDateLine)}</div>
    <h1 class="subject">${escapeHtml(doc.subject)}</h1>
    <p class="salutation">${escapeHtml(doc.salutation).replace(/\n/g, "<br/>")}</p>
    <div class="body">${paragraphsHtml}</div>
    <div class="closing-block">
      <div>${escapeHtml(doc.closing)}</div>
      <div class="sig-space"></div>
      <div class="sig-name">${escapeHtml(doc.signatureName)}</div>
    </div>
    ${attachmentsHtml}
  </section>`;
}

function renderEntryList(entries: CvEntry[]): string {
  const filled = entries.filter((e) => e.title.trim() || e.org.trim() || e.details.trim() || e.from.trim());
  if (!filled.length) return "";
  return filled
    .map((e) => {
      const period = formatCvPeriod(e.from, e.to) || "—";
      const head = [e.title.trim(), e.org.trim(), e.place.trim()].filter(Boolean);
      const titleLine = head[0] ? `<div class="cv-role">${escapeHtml(head[0])}</div>` : "";
      const orgLine = head.slice(1).length
        ? `<div class="cv-org">${escapeHtml(head.slice(1).join(" · "))}</div>`
        : "";
      const bullets = linesFromTextarea(e.details);
      const detailsHtml = bullets.length
        ? `<ul class="cv-bullets">${bullets.map((b) => `<li>${escapeHtml(b.replace(/^[-•*]\s*/, ""))}</li>`).join("")}</ul>`
        : "";
      return `<tr><th>${escapeHtml(period)}</th><td>${titleLine}${orgLine}${detailsHtml}</td></tr>`;
    })
    .join("");
}

function renderCvSection(cv: CvData, todayDe: string): string {
  const name = cv.name.trim() || "[Vor- und Nachname]";
  const addrParts = [cv.street.trim(), cv.city.trim()].filter(Boolean);
  const contactParts = [
    addrParts.join(", "),
    cv.phone.trim() ? `Tel.: ${cv.phone.trim()}` : "",
    cv.email.trim() ? `E-Mail: ${cv.email.trim()}` : "",
  ].filter(Boolean);

  const personalRows: { k: string; v: string }[] = [];
  if (addrParts.length) personalRows.push({ k: "Anschrift", v: addrParts.join(", ") });
  if (cv.phone.trim()) personalRows.push({ k: "Telefon", v: cv.phone.trim() });
  if (cv.email.trim()) personalRows.push({ k: "E-Mail", v: cv.email.trim() });
  if (cv.birth.trim()) {
    personalRows.push({
      k: "Geburtsdatum",
      v: cv.birthplace.trim() ? `${cv.birth.trim()} in ${cv.birthplace.trim()}` : cv.birth.trim(),
    });
  }
  if (cv.nationality.trim()) personalRows.push({ k: "Staatsangehörigkeit", v: cv.nationality.trim() });

  const expRows = renderEntryList(cv.experience);
  const eduRows = renderEntryList(cv.education);
  const langs = cv.languages.filter((l) => l.lang.trim() || l.level.trim());
  const skills = linesFromTextarea(cv.skills);
  const cityOnly = extractCity(cv.city, "[Ort]");

  const headerHtml =
    cv.style === "modern"
      ? `<header class="cv-modern-banner">
           <div class="cv-modern-label">Lebenslauf</div>
           <h1>${escapeHtml(name)}</h1>
           ${contactParts.length ? `<div class="cv-modern-contact">${contactParts.map(escapeHtml).join(" &nbsp;·&nbsp; ")}</div>` : ""}
         </header>`
      : `<header class="cv-classic-head">
           <div class="cv-kicker">Lebenslauf</div>
           <h1>${escapeHtml(name)}</h1>
         </header>`;

  return `
  <section class="sheet cv-sheet cv-style-${cv.style}">
    ${headerHtml}
    <div class="cv-content">
      ${
        personalRows.length > 0 && cv.style !== "modern"
          ? `<div class="cv-sec"><h2>Persönliche Daten</h2><table><tbody>${personalRows
              .map((r) => `<tr><th>${escapeHtml(r.k)}</th><td>${escapeHtml(r.v)}</td></tr>`)
              .join("")}</tbody></table></div>`
          : cv.style === "modern" && (cv.birth.trim() || cv.nationality.trim())
            ? `<div class="cv-sec"><h2>Persönliche Daten</h2><table><tbody>${personalRows
                .filter((r) => r.k === "Geburtsdatum" || r.k === "Staatsangehörigkeit")
                .map((r) => `<tr><th>${escapeHtml(r.k)}</th><td>${escapeHtml(r.v)}</td></tr>`)
                .join("")}</tbody></table></div>`
            : ""
      }
      ${expRows ? `<div class="cv-sec"><h2>Berufserfahrung &amp; Praktika</h2><table><tbody>${expRows}</tbody></table></div>` : ""}
      ${eduRows ? `<div class="cv-sec"><h2>Ausbildung &amp; Studium</h2><table><tbody>${eduRows}</tbody></table></div>` : ""}
      ${
        langs.length > 0
          ? `<div class="cv-sec"><h2>Sprachkenntnisse</h2><table><tbody>${langs
              .map((l) => `<tr><th>${escapeHtml(l.lang.trim() || "—")}</th><td>${escapeHtml(l.level.trim() || "—")}</td></tr>`)
              .join("")}</tbody></table></div>`
          : ""
      }
      ${
        skills.length > 0
          ? `<div class="cv-sec"><h2>Kenntnisse &amp; Fähigkeiten</h2><table><tbody><tr><th>Weitere Kenntnisse</th><td><ul class="cv-bullets">${skills
              .map((s) => `<li>${escapeHtml(s.replace(/^[-•*]\s*/, ""))}</li>`)
              .join("")}</ul></td></tr></tbody></table></div>`
          : ""
      }
      <div class="closing-block" style="margin-top: 10mm;">
        <div>${escapeHtml(`${cityOnly}, ${todayDe}`)}</div>
        <div class="sig-space"></div>
        <div class="sig-name">${escapeHtml(name)}</div>
      </div>
    </div>
  </section>`;
}

export function buildCvPrintHtml(
  cv: CvData,
  todayDe: string,
  anschreiben: Din5008Document | null,
  mode: "cv" | "anschreiben" | "both",
  filenameTitle: string,
): string {
  const parts: string[] = [];
  if ((mode === "anschreiben" || mode === "both") && anschreiben) {
    parts.push(renderDin5008Section(anschreiben));
  }
  if (mode === "cv" || mode === "both") {
    parts.push(renderCvSection(cv, todayDe));
  }

  return `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(filenameTitle)}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0; padding: 0; background: #ffffff; color: #111827;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, Helvetica, sans-serif;
      font-size: 10.2pt; line-height: 1.46;
      -webkit-print-color-adjust: exact; print-color-adjust: exact;
    }
    .sheet {
      position: relative; width: 210mm; min-height: 297mm;
      padding: 18mm 20mm 18mm 24mm; page-break-after: always;
    }
    .sheet:last-child { page-break-after: auto; }
    .fold, .punch { position: absolute; left: 5mm; height: 0.4pt; background: #9ca3af; }
    .fold-1 { top: 105mm; width: 4mm; }
    .fold-2 { top: 210mm; width: 4mm; }
    .punch { top: 148.5mm; width: 6mm; }
    .top-grid { display: flex; justify-content: space-between; gap: 10mm; margin-top: 20mm; min-height: 45mm; }
    .address-zone { width: 85mm; padding-top: 2mm; }
    .return-line { font-size: 7.5pt; color: #4b5563; border-bottom: 0.5pt solid #9ca3af; padding-bottom: 1.5mm; margin-bottom: 3mm; }
    .recipient { font-size: 10pt; line-height: 1.4; }
    .info-block { width: 70mm; font-size: 9pt; line-height: 1.4; color: #1f2937; }
    .sender-block { margin-bottom: 5mm; }
    .meta-block { font-size: 9pt; }
    .meta-k { font-weight: 600; }
    .city-date { text-align: right; margin-top: 6mm; margin-bottom: 8mm; font-size: 10pt; }
    .subject { font-size: 11pt; font-weight: 700; margin: 0 0 7mm 0; }
    .salutation { margin: 0 0 4.5mm 0; }
    .body p { margin: 0 0 4mm 0; }
    .closing-block { margin-top: 8mm; page-break-inside: avoid; }
    .sig-space { height: 13mm; }
    .sig-name { font-weight: 500; }
    .attachments { margin-top: 8mm; font-size: 9.5pt; }
    .attachments ul { margin: 2mm 0 0 5mm; padding: 0; }

    /* CV Styles: klassisch / modern / kompakt */
    .cv-classic-head { border-bottom: 1.8pt solid #111827; padding-bottom: 3mm; margin-bottom: 7mm; }
    .cv-kicker { font-size: 8.5pt; text-transform: uppercase; letter-spacing: 0.1em; color: #4b5563; font-weight: 600; }
    .cv-classic-head h1 { font-size: 18pt; margin: 1mm 0 0 0; font-weight: 700; }

    .cv-style-modern { padding: 0; }
    .cv-modern-banner { background: #14362b; color: #ffffff; padding: 14mm 20mm 11mm 24mm; }
    .cv-modern-label { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.12em; color: #a7f3d0; font-weight: 600; }
    .cv-modern-banner h1 { font-size: 20pt; margin: 1.5mm 0 2.5mm 0; font-weight: 700; color: #ffffff; }
    .cv-modern-contact { font-size: 9pt; color: #e5e7eb; }
    .cv-style-modern .cv-content { padding: 9mm 20mm 16mm 24mm; }

    .cv-style-kompakt { padding: 12mm 16mm 12mm 18mm; font-size: 9.2pt; line-height: 1.36; }
    .cv-style-kompakt .cv-classic-head { margin-bottom: 4.5mm; padding-bottom: 2mm; }
    .cv-style-kompakt .cv-classic-head h1 { font-size: 15pt; }
    .cv-style-kompakt .cv-sec { margin-bottom: 4mm; }
    .cv-style-kompakt .cv-sec h2 { font-size: 9.2pt; margin-bottom: 1.8mm; }
    .cv-style-kompakt .cv-sec th { width: 34mm; padding: 1mm 2.5mm 1mm 0; }
    .cv-style-kompakt .cv-sec td { padding: 1mm 0; }

    .cv-sec { margin-bottom: 6mm; page-break-inside: avoid; }
    .cv-sec h2 {
      font-size: 10pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;
      color: #166534; border-bottom: 0.75pt solid #d1d5db; padding-bottom: 1.2mm; margin: 0 0 2.8mm 0;
    }
    .cv-sec table { width: 100%; border-collapse: collapse; }
    .cv-sec th { width: 40mm; text-align: left; vertical-align: top; padding: 1.5mm 3mm 1.5mm 0; font-weight: 600; color: #374151; font-size: 9.2pt; }
    .cv-sec td { vertical-align: top; padding: 1.5mm 0; }
    .cv-role { font-weight: 700; color: #111827; }
    .cv-org { color: #4b5563; font-size: 9.4pt; margin-bottom: 1mm; }
    .cv-bullets { margin: 1mm 0 0 4.5mm; padding: 0; }
    .cv-bullets li { margin-bottom: 0.8mm; }
  </style>
</head>
<body>${parts.join("")}</body>
</html>`;
}
