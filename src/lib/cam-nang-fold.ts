/** Chữ thường, đổi umlaut Đức (ä→ae, ö→oe, ü→ue, ß→ss), bỏ dấu tiếng Việt (đ→d) */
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

/** Bản bỏ dấu thuần (ä→a, ö→o, ü→u) để người gõ "fuhrerschein" hay "burgeramt" vẫn khớp */
function stripAccents(s: string): string {
  return s
    .toLowerCase()
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d");
}

/** Tạo chuỗi tra cứu chứa cả bản ae/oe/ue lẫn a/o/u */
export function buildSearchHaystack(s: string): string {
  return `${foldText(s)} ${stripAccents(s)}`;
}

/** Tách câu tìm kiếm thành mảng các từ đã chuẩn hoá */
export function tokenizeSearchQuery(q: string): string[] {
  const folded = foldText(q.trim());
  return folded ? folded.split(/\s+/).filter(Boolean) : [];
}
