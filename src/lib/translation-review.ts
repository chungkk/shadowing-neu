/** Phần thuần của lượt soát bản dịch bài mới (lib/lesson-translate.ts): lời nhắc + bộ lọc các đề xuất sửa. */

export const REVIEW_PROMPT =
  'Bạn là biên tập viên khó tính, soát phụ đề Đức → Việt. Nhận JSON {"1": {"de": câu Đức, "vi": bản dịch}, …}, các dòng liên tiếp trong một video. Chỉ tìm những dòng có LỖI RÕ RÀNG:\n' +
  "- sai nghĩa, ngược nghĩa, sai số liệu / đơn vị / giờ;\n" +
  '- dịch từng chữ thành ngữ, nghĩa bóng, cụm cố định (vd "in einem anderen Licht erscheinen" → "dưới ánh sáng khác" là SAI, phải là "nhìn theo một góc khác");\n' +
  "- câu tiếng Việt vô nghĩa, sai chính tả, sai ngữ pháp;\n" +
  "- còn sót từ tiếng Đức / Anh không phải tên riêng mà tiếng Việt có từ tương đương.\n" +
  "KHÔNG báo dòng chỉ khác cách diễn đạt hay có thể hay hơn. KHÔNG báo câu dở dang do phụ đề ngắt dòng, hay ý được xếp sang dòng bên cạnh cho xuôi. Từ tiếng Đức đang được giảng nghĩa thì giữ nguyên là đúng. " +
  "Phụ đề có thể nói về sự kiện bạn chưa biết: chỉ đối chiếu với câu Đức, KHÔNG sửa theo hiểu biết riêng.\n" +
  'Trả về JSON {"loi": [{"n": số dòng, "vi": bản dịch đã sửa, đủ trọn dòng, không ghi chú}]}; không có lỗi thì {"loi": []}.';

export type Fix = { n: number; vi: string };
export const isReview = (x: unknown): x is { loi: Fix[] } =>
  !!x && Array.isArray((x as { loi?: unknown }).loi) && (x as { loi: Partial<Fix>[] }).loi.every((e) => typeof e?.n === "number" && typeof e.vi === "string");

const digits = (s: string) => (s.match(/\d+/g) ?? []).sort().join(" ");
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const NEG_DE = /\b(nicht|nichts|kein\w*|nie|niemals|niemand\w*|ohne|weder|noch|kaum|un\w+|\w+los\w*)\b/i;
const NEG_VI = /(^|\s)(không|chưa|chẳng|chả|đừng|đâu|vô|thiếu)(?=[\s,.!?]|$)/i;

/** Đề xuất sửa có đáng tin không — lượt soát đôi khi trả câu bị cắt cụt, ghi chú thay cho bản dịch, đổi số hoặc tự thêm phủ định */
export function safeFix(de: string, old: string, fixed: string): boolean {
  const vi = fixed.trim();
  if (!vi || vi === old.trim()) return false;
  if (/(\.\.\.|…)$/.test(vi) && !/(\.\.\.|…)$/.test(de.trim()) && !/(\.\.\.|…)$/.test(old.trim())) return false;
  if (/phụ đề|bản dịch|câu gốc/i.test(vi) && !/phụ đề|bản dịch|câu gốc/i.test(old)) return false;
  const [a, b] = [words(old), words(vi)];
  if (a >= 5 && (b < a * 0.6 || b > a * 1.7)) return false;
  if (digits(old) === digits(de) && digits(vi) !== digits(de)) return false;
  return !(NEG_VI.test(vi) && !NEG_VI.test(old) && !NEG_DE.test(de));
}
