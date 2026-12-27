import { Fragment, type ReactNode } from "react";
import Link from "next/link";

type CaseTag = "nom" | "akk" | "dat" | "gen";

const CASE_STYLES: Record<CaseTag, string> = {
  nom: "font-semibold text-ok-text",
  akk: "font-semibold text-grape-text",
  dat: "font-semibold text-red-400",
  gen: "font-semibold text-amber",
};

const CASE_META: { id: CaseTag; label: string; question: string; dotClass: string }[] = [
  {
    id: "nom",
    label: "Nominativ",
    question: "Wer? / Was?",
    dotClass: "bg-ok",
  },
  {
    id: "akk",
    label: "Akkusativ",
    question: "Wen? / Was?",
    dotClass: "bg-grape",
  },
  {
    id: "dat",
    label: "Dativ",
    question: "Wem?",
    dotClass: "bg-red-400",
  },
  {
    id: "gen",
    label: "Genitiv",
    question: "Wessen?",
    dotClass: "bg-amber",
  },
];

function findClosingBrace(text: string, openIndex: number): number {
  let depth = 0;
  for (let i = openIndex; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Dấu * đóng phần nghiêng mở ở `open`, bỏ qua các cặp **đậm** nằm bên trong; -1 = không có */
function findItalicEnd(text: string, open: number): number {
  let j = open + 1;
  while (j < text.length) {
    if (text.startsWith("**", j)) {
      const close = text.indexOf("**", j + 2);
      if (close === -1) return -1;
      j = close + 2;
    } else if (text[j] === "*") {
      return j > open + 1 && text[j - 1] !== " " ? j : -1;
    } else j++;
  }
  return -1;
}

function parseInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let i = 0;
  let buf = "";
  let keyCounter = 0;

  const flush = () => {
    if (buf) {
      nodes.push(<Fragment key={`${keyPrefix}-t-${keyCounter++}`}>{buf}</Fragment>);
      buf = "";
    }
  };

  while (i < text.length) {
    // 1. Thẻ màu cách: {nom:...}, {akk:...}, {dat:...}, {gen:...}
    if (text[i] === "{") {
      const m = text.slice(i).match(/^\{(nom|akk|dat|gen):/);
      if (m) {
        const closeIdx = findClosingBrace(text, i);
        if (closeIdx !== -1) {
          flush();
          const tag = m[1] as CaseTag;
          const inner = text.slice(i + m[0].length, closeIdx);
          const k = `${keyPrefix}-c-${keyCounter++}`;
          nodes.push(
            <span key={k} className={CASE_STYLES[tag]}>
              {parseInline(inner, k)}
            </span>,
          );
          i = closeIdx + 1;
          continue;
        }
      }
    }

    // Link nội bộ: [chữ](/duong-dan)
    if (text[i] === "[") {
      const m = text.slice(i).match(/^\[([^\]]+)\]\((\/(?![/\\])[^)\s]*)\)/);
      if (m) {
        flush();
        const k = `${keyPrefix}-a-${keyCounter++}`;
        nodes.push(
          <Link key={k} href={m[2]} className="font-semibold text-accent-text underline underline-offset-4">
            {parseInline(m[1], k)}
          </Link>,
        );
        i += m[0].length;
        continue;
      }
    }

    // 2. In đậm: **...** („***“ mở đầu = nghiêng bọc ngoài đậm → để bước 3)
    if (text.startsWith("**", i) && (text[i + 2] !== "*" || findItalicEnd(text, i) === -1)) {
      let end = text.indexOf("**", i + 2);
      if (end !== -1 && text[end + 2] === "*") end++; // **đậm *nghiêng*** → dấu * đầu đóng phần nghiêng bên trong
      if (end !== -1 && end > i + 2) {
        flush();
        const inner = text.slice(i + 2, end);
        const k = `${keyPrefix}-b-${keyCounter++}`;
        nodes.push(
          <strong key={k} className="font-semibold text-foreground">
            {parseInline(inner, k)}
          </strong>,
        );
        i = end + 2;
        continue;
      }
    }

    // 3. In nghiêng: *...* (không bắt đầu bằng dấu cách), bên trong có thể có **đậm**
    if (text[i] === "*" && text[i + 1] !== " ") {
      const end = findItalicEnd(text, i);
      if (end !== -1) {
        flush();
        const inner = text.slice(i + 1, end);
        const k = `${keyPrefix}-i-${keyCounter++}`;
        nodes.push(
          <em key={k} className="italic">
            {parseInline(inner, k)}
          </em>,
        );
        i = end + 1;
        continue;
      }
    }

    buf += text[i];
    i++;
  }

  flush();
  return nodes;
}

/**
 * Hiển thị chuỗi ngữ pháp có hỗ trợ:
 * - Màu 4 cách: {nom:...}, {akk:...}, {dat:...}, {gen:...}
 * - **in đậm**, *in nghiêng*, link nội bộ [chữ](/duong-dan) và xuống dòng (\n)
 */
export function GrammarText({ text, className }: { text: string; className?: string }) {
  const lines = text.split("\n");
  const rendered = lines.map((line, idx) => (
    <Fragment key={idx}>
      {idx > 0 && <br />}
      {parseInline(line, `l${idx}`)}
    </Fragment>
  ));

  return className ? <span className={className}>{rendered}</span> : <>{rendered}</>;
}

/** Chú giải màu 4 Cách: một dòng chấm màu + tên */
export function CaseLegend() {
  return (
    <ul aria-label="Màu của 4 Cách" className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[13px]">
      {CASE_META.map((c) => (
        <li key={c.id} className="inline-flex items-center gap-1.5">
          <span className={`size-2 rounded-full ${c.dotClass}`} aria-hidden />
          <span className={CASE_STYLES[c.id]}>{c.label}</span>
          <span className="text-muted">{c.question}</span>
        </li>
      ))}
    </ul>
  );
}
