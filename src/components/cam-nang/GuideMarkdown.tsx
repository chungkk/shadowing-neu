import type { ReactNode } from "react";
import Link from "next/link";
import { headingSlug } from "@/lib/cam-nang";

/** Parse inline markdown (**bold**, *italic*, `code`, [text](url), và tô nổi nhẹ trích dẫn luật § ...) */
function renderInline(text: string): ReactNode[] {
  const tokenRe =
    /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|(?:§§?\s*\d+[a-z]?(?:\s*(?:Abs\.|Absatz|Satz|Nr\.|bis|und|–|-)\s*[0-9a-zA-Z.,–-]+)*\s+[A-ZÄÖÜ][A-Za-zÄÖÜäöüß0-9\s-]{1,14}?(?=[),.;:!?]|\s|$)))/g;
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;

  for (const m of text.matchAll(tokenRe)) {
    const idx = m.index ?? 0;
    if (idx > last) parts.push(text.slice(last, idx));
    const tok = m[0];

    if (tok.startsWith("[")) {
      const lm = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
      if (lm) {
        const [, label, href] = lm;
        if (href.startsWith("/")) {
          parts.push(
            <Link key={key++} href={href} className="font-semibold text-link underline underline-offset-2 hover:text-accent-text">
              {label}
            </Link>,
          );
        } else {
          parts.push(
            <a
              key={key++}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-link underline underline-offset-2 hover:text-accent-text"
            >
              {label}
            </a>,
          );
        }
      } else {
        parts.push(tok);
      }
    } else if (tok.startsWith("**") && tok.endsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-foreground">
          {renderInline(tok.slice(2, -2))}
        </strong>,
      );
    } else if (tok.startsWith("`") && tok.endsWith("`")) {
      parts.push(
        <code key={key++} className="rounded bg-card-2 px-1.5 py-0.5 font-mono text-[0.85em] text-foreground">
          {tok.slice(1, -1)}
        </code>,
      );
    } else if (tok.startsWith("*") && tok.endsWith("*")) {
      parts.push(
        <em key={key++} className="italic">
          {tok.slice(1, -1)}
        </em>,
      );
    } else if (tok.startsWith("§")) {
      parts.push(
        <span
          key={key++}
          lang="de"
          className="inline-block rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-[0.8em] font-semibold text-foreground align-baseline"
        >
          {tok.trim()}
        </span>,
      );
    } else {
      parts.push(tok);
    }
    last = idx + tok.length;
  }

  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

type Block =
  | { type: "h2"; id: string; text: string }
  | { type: "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "quote"; lines: string[] }
  | { type: "table"; headers: string[]; rows: string[][] };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  const usedIds = new Map<string, number>();
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      i++;
      continue;
    }

    if (line.startsWith("## ")) {
      const text = line.slice(3).trim();
      const base = headingSlug(text) || "muc";
      const count = usedIds.get(base) ?? 0;
      usedIds.set(base, count + 1);
      blocks.push({ type: "h2", id: count === 0 ? base : `${base}-${count + 1}`, text });
      i++;
      continue;
    }

    if (line.startsWith("### ")) {
      blocks.push({ type: "h3", text: line.slice(4).trim() });
      i++;
      continue;
    }

    if (line.startsWith("> ")) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith("> ")) {
        qLines.push(lines[i].trim().slice(2).trim());
        i++;
      }
      blocks.push({ type: "quote", lines: qLines });
      continue;
    }

    if (line.startsWith("|") && i + 1 < lines.length && /^\|?[\s:|-]+\|[\s:|-]*$/.test(lines[i + 1].trim())) {
      const splitRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => c.trim());
      const headers = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push({ type: "ol", items });
      continue;
    }

    const pLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !/^(#{2,3}\s|[-*]\s|\d+\.\s|>\s|\|)/.test(lines[i].trim())
    ) {
      pLines.push(lines[i].trim());
      i++;
    }
    blocks.push({ type: "p", text: pLines.join(" ") });
  }

  return blocks;
}

export default function GuideMarkdown({ content }: { content: string }) {
  const blocks = parseBlocks(content);

  return (
    <div className="card flex flex-col gap-4 p-5 sm:p-7">
      {blocks.map((b, idx) => {
        if (b.type === "h2") {
          return (
            <h2
              key={b.id}
              id={b.id}
              className={`scroll-mt-20 font-display text-xl leading-snug font-bold tracking-[-0.02em] text-foreground sm:text-[1.35rem] ${
                idx === 0 ? "" : "mt-3 border-t border-line pt-5"
              }`}
            >
              {b.text}
            </h2>
          );
        }
        if (b.type === "h3") {
          return (
            <h3 key={idx} className="mt-1 text-base font-bold text-foreground">
              {b.text}
            </h3>
          );
        }
        if (b.type === "p") {
          return (
            <p key={idx} className="text-[0.9375rem] leading-[1.75] text-foreground/90">
              {renderInline(b.text)}
            </p>
          );
        }
        if (b.type === "ul") {
          return (
            <ul key={idx} className="flex flex-col gap-2 pl-5 text-[0.9375rem] leading-[1.7] text-foreground/90 list-disc marker:text-accent-text">
              {b.items.map((item, k) => (
                <li key={k}>{renderInline(item)}</li>
              ))}
            </ul>
          );
        }
        if (b.type === "ol") {
          return (
            <ol key={idx} className="flex flex-col gap-2 pl-5 text-[0.9375rem] leading-[1.7] text-foreground/90 list-decimal marker:font-semibold marker:text-accent-text">
              {b.items.map((item, k) => (
                <li key={k}>{renderInline(item)}</li>
              ))}
            </ol>
          );
        }
        if (b.type === "quote") {
          return (
            <blockquote key={idx} className="alert alert-info flex flex-col gap-1 text-sm leading-relaxed">
              {b.lines.map((l, k) => (
                <p key={k}>{renderInline(l)}</p>
              ))}
            </blockquote>
          );
        }
        return (
          <div key={idx} className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-card-2 text-xs font-bold text-foreground">
                  {b.headers.map((h, k) => (
                    <th key={k} className="px-3.5 py-2.5">
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {b.rows.map((r, rk) => (
                  <tr key={rk} className="bg-card">
                    {r.map((cell, ck) => (
                      <td key={ck} className="px-3.5 py-2.5 text-foreground/90">
                        {renderInline(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
