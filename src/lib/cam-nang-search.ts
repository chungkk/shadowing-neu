import "server-only";
import { getCamNangArticle, listCamNangSummaries, type CamNangArticle } from "./cam-nang";

/** Chữ thường, bỏ dấu tiếng Việt, đổi umlaut → để khớp "gia han" với "gia hạn", "Bürgeramt" với "buergeramt" */
export function foldText(s: string): string {
  return s
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

const STOP = new Set(
  "und der die das ich sie ihr ihre ihren ihnen sehr geehrte geehrter mit fuer von den dem des ein eine einen ist sind wir nicht auf bitte zu im in an bei als oder wie toi ban la cua co va cho mot nhung khi thi duoc khong gi nao nay do o tai ve".split(" "),
);

/**
 * Tìm bài cẩm nang liên quan nhất tới một câu hỏi / một bức thư (chấm điểm từ khoá đơn giản,
 * ưu tiên khớp trong keywords + tiêu đề, sau đó tới tóm tắt và điều luật).
 */
export function searchCamNang(text: string, limit = 3): CamNangArticle[] {
  const q = foldText(text);
  const tokens = new Set(q.split(/[^a-z0-9§]+/).filter((t) => t.length >= 3 && !STOP.has(t)));
  const scored = listCamNangSummaries().map((s) => {
    let score = 0;
    for (const kw of s.keywords) {
      const k = foldText(kw);
      if (k.length >= 4 && q.includes(k)) score += 6;
    }
    const title = foldText(`${s.title} ${s.seoTitle}`);
    const rest = foldText(`${s.summary} ${s.laws.join(" ")}`);
    for (const t of tokens) {
      if (title.includes(t)) score += 2;
      else if (rest.includes(t)) score += 1;
    }
    return { id: s.id, score };
  });
  return scored
    .filter((s) => s.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => getCamNangArticle(s.id))
    .filter((a): a is CamNangArticle => !!a);
}

/** Ngữ cảnh gửi cho AI: tóm tắt + các bước + phần đầu nội dung bài (cắt gọn) */
export function articleContext(a: CamNangArticle, maxBody = 3500): string {
  const facts = a.facts ? `Hạn: ${a.facts.deadline} | Thời gian: ${a.facts.duration} | Chi phí: ${a.facts.cost}` : "";
  const steps = a.steps.map((s, i) => `${i + 1}. ${s.title}${s.law ? ` (${s.law})` : ""}: ${s.detail}`).join("\n");
  const body = a.body.length > maxBody ? `${a.body.slice(0, maxBody)}…` : a.body;
  return [`# ${a.title} [id: ${a.id}]`, a.summary, facts, steps && `Các bước:\n${steps}`, body].filter(Boolean).join("\n\n");
}
