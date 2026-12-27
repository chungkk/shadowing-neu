import type { GrammarBlock, GrammarMistake, GrammarQuizItem, GrammarSection } from "@/content/grammar/types";
import { slugify } from "@/lib/slug";

/**
 * Bài Góc tiếng Đức ⇄ chữ thuần để admin soạn trong một ô nhập (/admin/blog). Chạy được cả trên trình duyệt (xem trước) lẫn server (lúc lưu).
 *
 *   ## Tiêu đề mục {#dia-chi}     mục mới ({#…} không bắt buộc)
 *   ### Tên bảng / danh sách      gắn vào khối ngay sau
 *   Chữ thường                    đoạn văn, cách nhau một dòng trống
 *   > câu Đức | nghĩa | ghi chú   ví dụ có nút nghe
 *   - ý                           danh sách
 *   1. bước | giải thích | ví dụ  các bước
 *   | a | b |                     bảng, dòng đầu là tên cột
 *   !congthuc Tên | công thức | ghi chú
 *   !meo Tên · !luuy Tên · !ghichu Tên      khung chữ, nội dung ở các dòng dưới
 *   !sosanh Tên trái | Tên phải             rồi mỗi dòng "- trái | phải"
 */

const TIP = { meo: "tip", luuy: "warning", ghichu: "note" } as const;
type TipWord = keyof typeof TIP;
const tipWord = (v: (typeof TIP)[TipWord]) => (Object.keys(TIP) as TipWord[]).find((k) => TIP[k] === v)!;

const cells = (line: string) => line.split("|").map((c) => c.trim());
const join = (...parts: (string | undefined)[]) => {
  const p = parts.map((x) => x ?? "");
  while (p.length > 1 && !p[p.length - 1]) p.pop();
  return p.join(" | ");
};

function blockToText(b: GrammarBlock): string {
  switch (b.type) {
    case "text":
      return b.content;
    case "rule":
      return `!congthuc ${join(b.title, b.formula, b.note)}`;
    case "tip":
      return `!${tipWord(b.variant)} ${b.title}\n${b.content}`;
    case "compare": {
      const n = Math.max(b.leftItems.length, b.rightItems.length);
      return [`!sosanh ${b.leftTitle} | ${b.rightTitle}`, ...Array.from({ length: n }, (_, i) => `- ${b.leftItems[i] ?? ""} | ${b.rightItems[i] ?? ""}`)].join("\n");
    }
    case "table":
      return [...(b.caption ? [`### ${b.caption}`] : []), ...[b.headers, ...b.rows].map((r) => `| ${r.join(" | ")} |`)].join("\n");
    case "examples":
      return [...(b.title ? [`### ${b.title}`] : []), ...b.items.map((i) => `> ${join(i.de, i.vi, i.note)}`)].join("\n");
    case "steps":
      return [...(b.title ? [`### ${b.title}`] : []), ...b.items.map((i, n) => `${n + 1}. ${join(i.step, i.detail, i.example)}`)].join("\n");
    case "list":
      return [...(b.title ? [`### ${b.title}`] : []), ...b.items.map((i) => `- ${i}`)].join("\n");
  }
}

export const sectionsToText = (sections: GrammarSection[]) =>
  sections.map((s) => [`## ${s.heading} {#${s.id}}`, ...s.blocks.map(blockToText)].join("\n\n")).join("\n\n");

/** Các dòng liền nhau (không có dòng trống ở giữa) → 1 khối */
function parseChunk(lines: string[], title: string | undefined, where: string, errors: string[]): GrammarBlock {
  const first = lines[0];
  const command = /^!(\S+)\s*(.*)$/.exec(first);
  if (command) {
    const [, word, rest] = command;
    if (word === "congthuc") {
      const [name = "", formula = "", note] = cells(rest);
      if (!formula) errors.push(`${where}: !congthuc cần đủ “Tên | công thức”.`);
      return { type: "rule", title: name, formula, ...(note ? { note } : {}) };
    }
    if (word === "sosanh") {
      const [leftTitle = "", rightTitle = ""] = cells(rest);
      const rows = lines.slice(1).map((l) => cells(l.replace(/^-\s*/, "")));
      if (!rightTitle || !rows.length) errors.push(`${where}: !sosanh cần “Tên trái | Tên phải” và ít nhất một dòng “- trái | phải”.`);
      return { type: "compare", leftTitle, rightTitle, leftItems: rows.map((r) => r[0]).filter(Boolean), rightItems: rows.map((r) => r[1] ?? "").filter(Boolean) };
    }
    if (word in TIP) {
      const content = lines.slice(1).join("\n");
      if (!rest || !content) errors.push(`${where}: !${word} cần tên khung và nội dung ở dòng dưới.`);
      return { type: "tip", variant: TIP[word as TipWord], title: rest, content };
    }
    errors.push(`${where}: không hiểu “!${word}”. Chỉ có !congthuc, !meo, !luuy, !ghichu, !sosanh.`);
  }
  const all = (re: RegExp) => lines.every((l) => re.test(l));
  if (all(/^\|.*\|$/)) {
    const rows = lines.map((l) => cells(l.slice(1, -1))).filter((r) => !r.every((c) => /^:?-{2,}:?$/.test(c))); // bỏ dòng |---|---| kiểu Markdown
    const [headers = [], ...body] = rows;
    if (!body.length) errors.push(`${where}: bảng cần dòng tên cột và ít nhất một dòng nội dung.`);
    if (body.some((r) => r.length !== headers.length)) errors.push(`${where}: các dòng của bảng phải có cùng số cột.`);
    return { type: "table", ...(title ? { caption: title } : {}), headers, rows: body };
  }
  const named = title ? { title } : {};
  if (all(/^>/)) {
    return {
      type: "examples",
      ...named,
      items: lines.map((l) => {
        const [de = "", vi = "", note] = cells(l.replace(/^>\s*/, ""));
        if (!de || !vi) errors.push(`${where}: ví dụ “${de || l}” cần có nghĩa, viết “> câu Đức | nghĩa”.`);
        return { de, vi, ...(note ? { note } : {}) };
      }),
    };
  }
  if (all(/^\d+\.\s/)) {
    return {
      type: "steps",
      ...named,
      items: lines.map((l) => {
        const [step = "", detail = "", example] = cells(l.replace(/^\d+\.\s+/, ""));
        return { step, detail, ...(example ? { example } : {}) };
      }),
    };
  }
  if (all(/^-\s/)) return { type: "list", ...named, items: lines.map((l) => l.replace(/^-\s+/, "")) };
  return { type: "text", content: (title ? [`**${title}**`, ...lines] : lines).join("\n") };
}

export function parseSections(text: string): { sections: GrammarSection[]; errors: string[] } {
  const sections: GrammarSection[] = [];
  const errors: string[] = [];
  const used = new Set<string>();
  let chunk: string[] = [];
  let title: string | undefined;

  const where = () => (sections.length ? `Mục “${sections[sections.length - 1].heading}”` : "Đầu bài");
  const flush = () => {
    if (!chunk.length) return;
    if (!sections.length) errors.push("Nội dung phải bắt đầu bằng một mục: “## Tiêu đề mục”.");
    else sections[sections.length - 1].blocks.push(parseChunk(chunk, title, where(), errors));
    chunk = [];
    title = undefined;
  };
  const dangling = () => {
    if (title) errors.push(`${where()}: tên “${title}” chưa có bảng, ví dụ hoặc danh sách ở dưới.`);
    title = undefined;
  };

  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const h2 = /^##\s+(.*?)\s*(?:\{#([a-z0-9-]+)\})?$/.exec(line);
    if (h2) {
      flush();
      dangling();
      const base = h2[2] || slugify(h2[1]) || "muc";
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      sections.push({ id, heading: h2[1], blocks: [] });
    } else if (/^###\s+/.test(line)) {
      flush();
      dangling();
      title = line.replace(/^###\s+/, "");
    } else if (!line) flush();
    else chunk.push(line);
  }
  flush();
  dangling();
  for (const s of sections) if (!s.blocks.length) errors.push(`Mục “${s.heading}” chưa có nội dung.`);
  return { sections, errors };
}

// ---- Lỗi hay mắc: mỗi dòng "câu sai | câu đúng | vì sao" ----

export const mistakesToText = (items: GrammarMistake[]) => items.map((m) => join(m.wrong, m.right, m.why)).join("\n");

export function parseMistakes(text: string): { items: GrammarMistake[]; errors: string[] } {
  const errors: string[] = [];
  const items = nonEmptyLines(text).map((l) => {
    const [wrong = "", right = "", why = ""] = cells(l);
    if (!wrong || !right || !why) errors.push(`Lỗi hay mắc “${wrong || l}”: viết đủ “câu sai | câu đúng | vì sao”.`);
    return { wrong, right, why };
  });
  return { items, errors };
}

// ---- Tự kiểm tra: mỗi câu một khối, "+" là đáp án đúng, "-" là đáp án sai, "=" là giải thích ----

export const quizToText = (quiz: GrammarQuizItem[]) =>
  quiz.map((q) => [q.question, ...q.options.map((o, i) => `${i === q.answer ? "+" : "-"} ${o}`), `= ${q.explanation}`].join("\n")).join("\n\n");

export function parseQuiz(text: string): { items: GrammarQuizItem[]; errors: string[] } {
  const errors: string[] = [];
  const items = text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map(nonEmptyLines)
    .filter((l) => l.length)
    .map((lines) => {
      const question = lines.filter((l) => !/^[-+=]\s/.test(l)).join(" ");
      const opts = lines.filter((l) => /^[-+]\s/.test(l));
      const right = opts.filter((l) => l.startsWith("+"));
      const options = opts.map((l) => l.slice(1).trim());
      const explanation = lines.filter((l) => /^=\s/.test(l)).map((l) => l.slice(1).trim()).join(" ");
      if (!question || options.length < 2 || right.length !== 1 || !explanation)
        errors.push(`Câu đố “${question || lines[0]}”: cần câu hỏi, ít nhất 2 đáp án, đúng một dòng “+” và một dòng “=” giải thích.`);
      if (new Set(options).size !== options.length) errors.push(`Câu đố “${question}”: có hai đáp án giống nhau.`);
      return { question, options, answer: Math.max(0, opts.indexOf(right[0])), explanation };
    });
  return { items, errors };
}

// ---- Đọc tiếp: mỗi dòng "/duong-dan | chữ hiện ra" ----

export const linksToText = (links: { href: string; label: string }[]) => links.map((l) => `${l.href} | ${l.label}`).join("\n");

export function parseLinks(text: string): { items: { href: string; label: string }[]; errors: string[] } {
  const errors: string[] = [];
  const items = nonEmptyLines(text).map((l) => {
    const [href = "", label = ""] = cells(l);
    if (!/^\/(?![/\\])\S*$/.test(href) || !label) errors.push(`Đọc tiếp “${l}”: viết “/duong-dan | chữ hiện ra”, chỉ dùng trang trong web.`);
    return { href, label };
  });
  return { items, errors };
}

function nonEmptyLines(text: string) {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
}
