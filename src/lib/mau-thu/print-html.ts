import type { BewerbungDocument, Din5008Document, EmailDocument, RenderedDocument } from "./types";

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatDin5008PlainText(doc: Din5008Document): string {
  const parts: string[] = [];
  parts.push(doc.senderLines.join("\n"));
  parts.push(doc.recipientLines.join("\n"));
  if (doc.metaLines.length > 0) {
    parts.push(doc.metaLines.map((m) => `${m.label}: ${m.value}`).join("\n"));
  }
  parts.push(doc.cityDateLine);
  parts.push(doc.subject);
  parts.push(doc.salutation);
  parts.push(doc.bodyParagraphs.join("\n\n"));
  parts.push(`${doc.closing}\n\n${doc.signatureName}`);
  if (doc.attachments && doc.attachments.length > 0) {
    parts.push(`Anlagen:\n${doc.attachments.map((a) => `- ${a}`).join("\n")}`);
  }
  return parts.join("\n\n");
}

function formatEmailPlainText(doc: EmailDocument): string {
  const parts: string[] = [
    `Betreff: ${doc.subject}`,
    doc.salutation,
    doc.bodyParagraphs.join("\n\n"),
    `${doc.closing}\n${doc.signatureLines.join("\n")}`,
  ];
  return parts.join("\n\n");
}

function formatBewerbungPlainText(doc: BewerbungDocument): string {
  const letter = formatDin5008PlainText(doc.anschreiben);
  const cvSections = doc.lebenslauf
    .map((sec) => `${sec.heading.toUpperCase()}\n${sec.rows.map((r) => `${r.label}: ${r.value}`).join("\n")}`)
    .join("\n\n");
  return `${letter}\n\n${"─".repeat(40)}\nLEBENSLAUF\n\n${cvSections}`;
}

/** Chuyển tài liệu đã dựng thành văn bản thuần (để sao chép clipboard hoặc mở mailto:) */
export function formatRenderedAsPlainText(doc: RenderedDocument): string {
  if (doc.kind === "email") return formatEmailPlainText(doc);
  if (doc.kind === "bewerbung") return formatBewerbungPlainText(doc);
  return formatDin5008PlainText(doc);
}

/** Nội dung thân thư không kèm dòng "Betreff:" — dùng làm body của link mailto: */
export function formatEmailBodyOnly(doc: RenderedDocument): { to?: string; subject: string; body: string } {
  if (doc.kind === "email") {
    return {
      to: doc.toEmail,
      subject: doc.subject,
      body: `${doc.salutation}\n\n${doc.bodyParagraphs.join("\n\n")}\n\n${doc.closing}\n${doc.signatureLines.join("\n")}`,
    };
  }
  if (doc.kind === "bewerbung") {
    const a = doc.anschreiben;
    return {
      subject: a.subject,
      body: `${a.salutation}\n\n${a.bodyParagraphs.join("\n\n")}\n\n${a.closing}\n${a.signatureName}`,
    };
  }
  return {
    subject: doc.subject,
    body: `${doc.salutation}\n\n${doc.bodyParagraphs.join("\n\n")}\n\n${doc.closing}\n${doc.signatureName}`,
  };
}

function renderDin5008PageHtml(doc: Din5008Document): string {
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

/** Tạo trang HTML chuẩn khổ giấy A4 DIN 5008 Form B để mở hộp thoại In / Lưu PDF cực nét */
export function buildDin5008PrintHtml(doc: RenderedDocument, filenameTitle: string): string {
  let bodyMarkup = "";
  if (doc.kind === "din5008") {
    bodyMarkup = renderDin5008PageHtml(doc);
  } else if (doc.kind === "email") {
    const paragraphsHtml = doc.bodyParagraphs.map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`).join("");
    bodyMarkup = `
    <section class="sheet email-sheet">
      ${doc.toEmail ? `<div class="email-meta"><strong>An:</strong> ${escapeHtml(doc.toEmail)}</div>` : ""}
      <div class="email-meta"><strong>Betreff:</strong> ${escapeHtml(doc.subject)}</div>
      <hr class="email-sep" />
      <p class="salutation">${escapeHtml(doc.salutation).replace(/\n/g, "<br/>")}</p>
      <div class="body">${paragraphsHtml}</div>
      <div class="closing-block">
        <div>${escapeHtml(doc.closing)}</div>
        <div class="sig-name" style="margin-top: 8pt;">${doc.signatureLines.map((l) => `<div>${escapeHtml(l)}</div>`).join("")}</div>
      </div>
    </section>`;
  } else {
    const cvHtml = doc.lebenslauf
      .map(
        (sec) => `
      <div class="cv-sec">
        <h2>${escapeHtml(sec.heading)}</h2>
        <table>
          <tbody>
            ${sec.rows
              .map(
                (r) =>
                  `<tr><th>${escapeHtml(r.label)}</th><td>${escapeHtml(r.value).replace(/\n/g, "<br/>")}</td></tr>`,
              )
              .join("")}
          </tbody>
        </table>
      </div>`,
      )
      .join("");
    bodyMarkup = `
    ${renderDin5008PageHtml(doc.anschreiben)}
    <section class="sheet cv-sheet">
      <h1 class="cv-title">Lebenslauf</h1>
      ${cvHtml}
      <div class="closing-block" style="margin-top: 22pt;">
        <div>${escapeHtml(doc.anschreiben.cityDateLine)}</div>
        <div class="sig-space"></div>
        <div class="sig-name">${escapeHtml(doc.anschreiben.signatureName)}</div>
      </div>
    </section>`;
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
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #111111;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, Helvetica, sans-serif;
      font-size: 10.5pt;
      line-height: 1.48;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      position: relative;
      width: 210mm;
      min-height: 297mm;
      padding: 20mm 20mm 20mm 25mm;
      page-break-after: always;
    }
    .sheet:last-child { page-break-after: auto; }
    .fold, .punch {
      position: absolute;
      left: 5mm;
      height: 0.4pt;
      background: #9ca3af;
    }
    .fold-1 { top: 105mm; width: 4mm; }
    .fold-2 { top: 210mm; width: 4mm; }
    .punch { top: 148.5mm; width: 6mm; }
    .top-grid {
      display: flex;
      justify-content: space-between;
      gap: 10mm;
      margin-top: 20mm;
      min-height: 45mm;
    }
    .address-zone {
      width: 85mm;
      padding-top: 2mm;
    }
    .return-line {
      font-size: 7.5pt;
      color: #4b5563;
      border-bottom: 0.5pt solid #9ca3af;
      padding-bottom: 1.5mm;
      margin-bottom: 3mm;
    }
    .recipient { font-size: 10pt; line-height: 1.4; }
    .info-block {
      width: 70mm;
      font-size: 9pt;
      line-height: 1.4;
      color: #1f2937;
    }
    .sender-block { margin-bottom: 5mm; }
    .meta-block { font-size: 9pt; }
    .meta-k { font-weight: 600; }
    .city-date {
      text-align: right;
      margin-top: 6mm;
      margin-bottom: 8mm;
      font-size: 10pt;
    }
    .subject {
      font-size: 11pt;
      font-weight: 700;
      margin: 0 0 7mm 0;
    }
    .salutation { margin: 0 0 4.5mm 0; }
    .body p { margin: 0 0 4mm 0; text-align: left; }
    .closing-block { margin-top: 8mm; page-break-inside: avoid; }
    .sig-space { height: 14mm; }
    .sig-name { font-weight: 500; }
    .attachments { margin-top: 8mm; font-size: 9.5pt; }
    .attachments ul { margin: 2mm 0 0 5mm; padding: 0; }
    .email-meta { margin-bottom: 2.5mm; font-size: 10pt; }
    .email-sep { border: 0; border-top: 0.75pt solid #d1d5db; margin: 4mm 0 6mm 0; }
    .cv-title { font-size: 16pt; font-weight: 700; margin: 0 0 8mm 0; border-bottom: 1.5pt solid #111111; padding-bottom: 2mm; }
    .cv-sec { margin-bottom: 6mm; }
    .cv-sec h2 { font-size: 10.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #166534; margin: 0 0 3mm 0; }
    .cv-sec table { width: 100%; border-collapse: collapse; }
    .cv-sec th { width: 42mm; text-align: left; vertical-align: top; padding: 1.5mm 3mm 1.5mm 0; font-weight: 600; color: #374151; }
    .cv-sec td { vertical-align: top; padding: 1.5mm 0; }
  </style>
</head>
<body>${bodyMarkup}</body>
</html>`;
}
