/**
 * Bỏ thẻ màu cách ({nom:…}, {akk:…}…), **đậm**, *nghiêng* và link [chữ](/duong-dan) để đọc thành tiếng hoặc tạo mô tả thuần.
 * File riêng, không import gì: component trên trình duyệt dùng được mà không kéo theo 58 bài ngữ pháp.
 */
export function stripGrammarMarkup(text: string): string {
  let out = text.replace(/\[([^\]]+)\]\(\/[^)\s]*\)/g, "$1");
  // Lặp để bóc lồng nhau nếu có (vd: **{dat:...}**)
  let prev = "";
  while (out !== prev) {
    prev = out;
    out = out.replace(/\{(?:nom|akk|dat|gen):([^{}]*)\}/g, "$1");
  }
  return out
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
