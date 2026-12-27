/** Chuyển YYYY-MM-DD (input[type="date"]) sang định dạng ngày chuẩn Đức DD.MM.YYYY */
export function formatDateDe(raw?: string, fallback = "[TT.MM.JJJJ]"): string {
  const s = (raw ?? "").trim();
  if (!s) return fallback;
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (m) return `${m[3]}.${m[2]}.${m[1]}`;
  return s;
}

/** Chuyển YYYY-MM (input[type="month"]) sang định dạng MM/YYYY cho Lebenslauf Đức */
export function formatMonthYearDe(raw?: string, fallback = "heute"): string {
  const s = (raw ?? "").trim();
  if (!s) return fallback;
  const m = s.match(/^(\d{4})-(\d{2})$/);
  if (m) return `${m[2]}/${m[1]}`;
  return s;
}

/** Lấy giá trị đã điền hoặc trả về nhãn chỗ trống [Label] để người dùng dễ nhìn thấy trên bản xem trước */
export function valOrBlank(values: Record<string, string>, key: string, blankLabel: string): string {
  const v = (values[key] ?? "").trim();
  return v || `[${blankLabel}]`;
}

/** Tách thành phố từ chuỗi "PLZ Ort" (vd "10115 Berlin" → "Berlin") */
export function extractCity(plzOrt?: string, fallback = "[Ort]"): string {
  const s = (plzOrt ?? "").trim();
  if (!s) return fallback;
  const cleaned = s.replace(/^\d{4,5}\s+/, "").trim();
  return cleaned || s;
}

/** Tách từng dòng không rỗng từ ô textarea */
export function linesFromTextarea(raw?: string): string[] {
  return (raw ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * Tạo lời chào tiếng Đức chuẩn theo tên cán bộ / người nhận:
 * - "Frau Weber" → "Sehr geehrte Frau Weber,"
 * - "Herr Becker" / "Herrn Becker" → "Sehr geehrter Herr Becker,"
 * - Khác hoặc trống → "Sehr geehrte Damen und Herren,"
 */
export function buildSalutation(contactOrRecipient?: string): string {
  const cleaned = (contactOrRecipient ?? "").trim().replace(/,+$/, "").trim();
  if (!cleaned) return "Sehr geehrte Damen und Herren,";
  const frau = cleaned.match(/^frau\s+(\S[\s\S]*)$/i);
  if (frau) return `Sehr geehrte Frau ${frau[1].trim()},`;
  const herr = cleaned.match(/^herrn?\s+(\S[\s\S]*)$/i);
  if (herr) return `Sehr geehrter Herr ${herr[1].trim()},`;
  return "Sehr geehrte Damen und Herren,";
}

/**
 * Kiểm tra ngày bắt đầu nghỉ Elternzeit có rơi vào TRƯỚC sinh nhật 3 tuổi của con không (§ 16 Abs. 1 Satz 2 BEEG).
 * Nếu chưa nhập đủ ngày sinh / ngày bắt đầu → trả về true (mặc định an toàn giữ câu cam kết 2 năm đầu).
 */
export function isBeforeThirdBirthday(birthIso?: string, startIso?: string): boolean {
  const b = (birthIso ?? "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const s = (startIso ?? "").trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!b || !s) return true;
  const birthYear = Number(b[1]);
  const birthMonth = Number(b[2]);
  const birthDay = Number(b[3]);
  const startYear = Number(s[1]);
  const startMonth = Number(s[2]);
  const startDay = Number(s[3]);
  if (!birthYear || !startYear) return true;
  const thirdBirthdayUtc = Date.UTC(birthYear + 3, birthMonth - 1, birthDay);
  const startUtc = Date.UTC(startYear, startMonth - 1, startDay);
  return startUtc < thirdBirthdayUtc;
}
