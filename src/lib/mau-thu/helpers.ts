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

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const DE_DATE_RE = /^\d{2}\.\d{2}\.\d{4}$/;

/**
 * Che thông tin nhạy cảm (IBAN, email, số điện thoại, dãy số định danh >= 8 chữ số)
 * trước khi gửi văn bản người dùng tới AI. Giữ nguyên ngày tháng (DD.MM.YYYY / YYYY-MM-DD) và số tiền ngắn.
 */
export function maskPiiForAi(raw: string): string {
  let out = raw;
  // 1. IBAN (vd DE89 3704 0044 0532 0130 00)
  out = out.replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,4})?\b/gi, "[IBAN]");
  // 2. Email
  out = out.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[E-Mail]");
  // 3. Số điện thoại (có dấu + hoặc (0...) hoặc >= 8 chữ số với phân cách -, /, khoảng trắng)
  out = out.replace(/(?:\+\d{1,3}[\s/-]?)?(?:\(?\d{2,5}\)?[\s/-]?){2,5}\d{2,5}/g, (match) => {
    const trimmed = match.trim();
    if (ISO_DATE_RE.test(trimmed) || DE_DATE_RE.test(trimmed)) return match;
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length < 8) return match;
    if (trimmed.startsWith("+") || trimmed.startsWith("0") || trimmed.includes("(")) return "[Telefon]";
    return "[Nummer]";
  });
  // 4. Dãy số dài còn sót (>= 8 chữ số, vd Steuer-ID 11 số, Beitragsnummer 9 số)
  out = out.replace(/\b\d[\d\s/-]{6,}\d\b/g, (match) => {
    const trimmed = match.trim();
    if (ISO_DATE_RE.test(trimmed) || DE_DATE_RE.test(trimmed)) return match;
    const digits = trimmed.replace(/\D/g, "");
    return digits.length >= 8 ? "[Nummer]" : match;
  });
  return out;
}
