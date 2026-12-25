/** Phần thuần của lượt soát bản dịch bài mới (lib/lesson-translate.ts): lời nhắc + bộ lọc các đề xuất sửa. */

export const REVIEW_PROMPT =
  'Bạn là biên tập viên khó tính, soát phụ đề Đức → Việt. Nhận JSON {"1": {"de": câu Đức, "vi": bản dịch}, …}, các dòng liên tiếp trong một video ("bai" nếu có = tên bài, kênh). Chỉ tìm những dòng có LỖI RÕ RÀNG:\n' +
  "- sai nghĩa, ngược nghĩa, sai số liệu / đơn vị / giờ;\n" +
  '- dịch từng chữ thành ngữ, nghĩa bóng, cụm cố định (vd "in einem anderen Licht erscheinen" → "dưới ánh sáng khác" là SAI, phải là "nhìn theo một góc khác"), hay từ ghép dịch từng thành phần ("Tunnelblick" → "tầm nhìn đường hầm" là SAI, phải là "cái nhìn hạn hẹp");\n' +
  '- dịch theo chữ máy nghe sai trong khi ngữ cảnh cho thấy rõ chữ đúng; đổi tên chương trình / ứng dụng; "Ende 50" thành "khoảng 50 tuổi"; "auf Deutsch" thành "tiếng Việt";\n' +
  "- câu tiếng Việt vô nghĩa, sai chính tả, sai ngữ pháp;\n" +
  "- còn sót từ tiếng Đức / Anh không phải tên riêng mà tiếng Việt có từ tương đương.\n" +
  "KHÔNG báo dòng chỉ khác cách diễn đạt hay có thể hay hơn. KHÔNG báo câu dở dang do phụ đề ngắt dòng, hay ý được xếp sang dòng bên cạnh cho xuôi. Từ tiếng Đức đang được giảng nghĩa thì giữ nguyên là đúng. " +
  "Phụ đề có thể nói về sự kiện bạn chưa biết: chỉ đối chiếu với câu Đức, KHÔNG sửa theo hiểu biết riêng.\n" +
  'Trả về JSON {"loi": [{"n": số dòng, "vi": bản dịch đã sửa, đủ trọn dòng, không ghi chú}]}; không có lỗi thì {"loi": []}.';

export type Fix = { n: number | string; vi: string };
/** Chỉ kiểm tra khung; mục hỏng lẻ tẻ thì nơi dùng bỏ qua, không vứt cả lượt soát */
export const isReview = (x: unknown): x is { loi: Fix[] } =>
  !!x && Array.isArray((x as { loi?: unknown }).loi) && (x as { loi: unknown[] }).loi.every((e) => !!e && typeof e === "object");

const digits = (s: string) => (s.match(/\d+/g) ?? []).sort().join(" ");
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
// Không dùng \b / \w: chúng không nhận ä ö ü và chữ Việt có dấu
const NEG_DE_HARD = /(?<!\p{L})(nicht|nichts|kein\p{L}*|nie|niemals|niemand\p{L}*|weder)(?!\p{L})/iu;
const NEG_DE_SOFT =
  /(?<!\p{L})(ohne|kaum|selten|noch|statt|un(?!d(?!\p{L})|s(?!\p{L})|ser|sre|ter|ten|gefähr|iv|ion)\p{L}+|\p{L}+los(e[nrsm]?)?|fehl\p{L}*|lehn\p{L}*|verbiet\p{L}*|verbot\p{L}*|weiger\p{L}*|verhinder\p{L}*|aufhör\p{L}*|leer\p{L}*)(?!\p{L})/iu;
const NEG_VI = /(?<!\p{L})(không|chưa|chẳng|chả|đừng|vô|thiếu)(?!\p{L})/iu;
/** "Bạn có thời gian không?" là câu hỏi, không phải phủ định */
const negVi = (s: string) => NEG_VI.test(s.replace(/(?<!\p{L})(không|chưa)(\s+(nhỉ|ạ|vậy|thế|hả))?\s*\?/giu, "?"));

/** Đề xuất sửa có đáng tin không — lượt soát đôi khi trả câu bị cắt cụt, ghi chú thay cho bản dịch, đổi số hoặc tự thêm phủ định */
export function safeFix(de: string, old: string, fixed: string): boolean {
  const vi = fixed.trim();
  if (!vi || vi === old.trim()) return false;
  if (/(\.\.\.|…)$/.test(vi) && !/(\.\.\.|…)$/.test(de.trim()) && !/(\.\.\.|…)$/.test(old.trim())) return false;
  if (/phụ đề|bản dịch|câu gốc/i.test(vi) && !/phụ đề|bản dịch|câu gốc/i.test(old)) return false;
  const [a, b] = [words(old), words(vi)];
  if (a >= 5 && (b < a * 0.6 || b > a * 1.7)) return false;
  if (digits(old) === digits(de) && digits(vi) !== digits(de)) return false;
  const [was, now] = [negVi(old), negVi(vi)];
  if (now && !was && !NEG_DE_HARD.test(de) && !NEG_DE_SOFT.test(de)) return false; // tự thêm phủ định
  return !(was && !now && NEG_DE_HARD.test(de) && !/(?<!\p{L})(đâu|hết|khỏi|mất|kém|bất|phi|ngoài|chỉ)(?!\p{L})/iu.test(vi)); // làm mất phủ định
}
