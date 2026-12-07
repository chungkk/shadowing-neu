import "server-only";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { AuthBusyError, envAdminEmail, hashPassword, MAX_PASSWORD_LEN, signPurpose, verifyPassword, type User } from "./auth";
import {
  appleRefreshTokens,
  createUser,
  deleteEmailCode,
  deleteOAuthLinks,
  deleteUser,
  emailTaken,
  getEmailCode,
  getOAuthUserId,
  getUserWithHash,
  linkOAuth,
  markEmailVerified,
  NO_PASSWORD,
  setOAuthRefreshToken,
  setVerifiedEmail,
  type OAuthProvider,
  getVocab,
  saveEmailCode,
  saveVocab,
  starSentence,
  setUserPassword,
  updateUserName,
  updateVocabMeaning,
  verifyAndStepEmailCode,
  type StarredSentence,
  type VocabItem,
} from "./db";
import { contactEmail, mailConfigured, notifyPasswordChanged, sendMail } from "./mail";
import { allow, clientIp } from "./rate-limit";
import { appleRefreshToken, oauthEnabled, revokeApple, verifyIdToken } from "./oauth";
import { translateSentences } from "./translate";
import { translateWord } from "./word";

/**
 * Nghiệp vụ tài khoản dùng chung cho form web (server actions) và API của app.
 * Trả về chuỗi lỗi (tiếng Việt) hoặc kết quả.
 */

// Không nhận ký tự đặc biệt của cú pháp địa chỉ email (",", ":", "<"…): nodemailer sẽ đọc "a@evil.com,.gmail.com" thành
// a@evil.com, tức mã xác nhận đi tới một địa chỉ khác với địa chỉ được lưu
const EMAIL_RE = /^[^\s@,;:<>()[\]"\\]+@[^\s@,;:<>()[\]"\\]+\.[^\s@,;:<>()[\]"\\]+$/;
export const validEmail = (email: string) => email.length <= 254 && EMAIL_RE.test(email);

export const authConfigured = () => !!(process.env.AUTH_SECRET || process.env.ADMIN_PASSWORD);

type SignupInput = { name: string; email: string; password: string; lang?: string | null };

const TOO_MANY_TRIES = "Thử quá nhiều lần, chờ ít phút.";
/** Mọi chỗ cho biết email đã có tài khoản hay chưa đều dùng chung giới hạn này, để không dò hàng loạt được qua lối khác */
const lookupQuota = async () => allow(`lookup:ip:${await clientIp()}`, 30, 10 * 60 * 1000);

/** Kiểm tra thông tin đăng ký (trước khi gửi mã và lúc tạo tài khoản). Trả về lỗi hoặc null */
async function checkSignup(input: SignupInput): Promise<string | null> {
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!authConfigured()) return "Server chưa cấu hình AUTH_SECRET";
  if (!name) return "Nhập tên của bạn";
  if (name.length > 60) return "Tên tối đa 60 ký tự";
  if (!validEmail(email)) return "Email không hợp lệ";
  if (input.password.length < 8) return "Mật khẩu cần ít nhất 8 ký tự";
  if (input.password.length > MAX_PASSWORD_LEN) return `Mật khẩu tối đa ${MAX_PASSWORD_LEN} ký tự`;
  if (!(await lookupQuota())) return TOO_MANY_TRIES;
  // Email admin chỉ đăng nhập bằng ADMIN_PASSWORD, không cho ai đăng ký chiếm trước
  if (email === envAdminEmail() || emailTaken(email)) return "Email này đã được đăng ký";
  return null;
}

/**
 * Bước đầu của form email: email đã có tài khoản → hỏi mật khẩu, chưa có → đăng ký.
 * (Đăng ký vốn đã báo "Email này đã được đăng ký" nên không lộ thêm gì; vẫn giới hạn theo IP để khỏi dò hàng loạt)
 */
export async function lookupEmail(raw: string): Promise<{ exists: boolean } | { error: string }> {
  const email = raw.trim().toLowerCase();
  if (!validEmail(email)) return { error: "Email không hợp lệ" };
  if (!(await lookupQuota())) return { error: TOO_MANY_TRIES };
  return { exists: email === envAdminEmail() || emailTaken(email) };
}

// ---- Mã xác nhận qua email (6 số, hạn 10 phút, sai tối đa 5 lần, gửi lại sau 60 giây) ----
// Dùng cho đăng ký (khoá = email), quên mật khẩu (khoá = "reset:<email>") và đổi email (khoá = "change:<id người dùng>:<email mới>").

const CODE_TTL = 10 * 60 * 1000;
const RESEND_MS = 60 * 1000;
const MAX_TRIES = 5;
const LOCK_WINDOW = 10 * 60 * 1000;

const hashCode = (key: string, code: string) => createHash("sha256").update(`${key}:${code}`).digest();
const resetKey = (email: string) => `reset:${email}`;
const changeKey = (userId: number, email: string) => `change:${userId}:${email}`;

type CodeMail = { subject: string; hi: string; body: string; note: string };

const MAILS = {
  signup: {
    vi: { subject: "{code} là mã xác nhận của bạn", hi: "Xin chào,", body: "Mã xác nhận đăng ký HalloVN của bạn là:", note: "Mã có hiệu lực trong 10 phút. Nếu bạn không đăng ký, hãy bỏ qua email này." },
    de: { subject: "{code} ist dein Bestätigungscode", hi: "Hallo,", body: "dein Bestätigungscode für HalloVN lautet:", note: "Der Code ist 10 Minuten gültig. Wenn du dich nicht registriert hast, ignoriere diese E-Mail." },
  },
  reset: {
    vi: { subject: "{code} là mã đặt lại mật khẩu", hi: "Xin chào {name},", body: "Mã để đặt mật khẩu mới cho tài khoản HalloVN của bạn là:", note: "Mã có hiệu lực trong 10 phút. Nếu không phải bạn yêu cầu, hãy bỏ qua email này — mật khẩu của bạn vẫn giữ nguyên." },
    de: { subject: "{code} ist dein Code zum Zurücksetzen", hi: "Hallo {name},", body: "dein Code zum Festlegen eines neuen Passworts für HalloVN lautet:", note: "Der Code ist 10 Minuten gültig. Wenn du das nicht warst, ignoriere diese E-Mail – dein Passwort bleibt unverändert." },
  },
  change: {
    vi: { subject: "{code} là mã xác nhận email mới", hi: "Xin chào {name},", body: "Mã để đổi email tài khoản HalloVN sang địa chỉ này là:", note: "Mã có hiệu lực trong 10 phút. Nếu không phải bạn yêu cầu, hãy bỏ qua email này." },
    de: { subject: "{code} ist dein Code für die neue E-Mail", hi: "Hallo {name},", body: "dein Code, um die E-Mail deines HalloVN-Kontos auf diese Adresse zu ändern, lautet:", note: "Der Code ist 10 Minuten gültig. Wenn du das nicht warst, ignoriere diese E-Mail." },
  },
} satisfies Record<string, Record<"vi" | "de", CodeMail>>;

// Chống spam gửi mã tới hàng loạt email khác nhau (mỗi email đã có chờ 60 giây):
// mỗi IP 10 mã / giờ, cả server 300 mã / giờ (giữ hạn mức gửi mail của Gmail / Workspace cho người thật).
// Mỗi khoá 10 mã / giờ: mỗi mã được thử 5 lần → giới hạn số lần đoán mã của 1 tài khoản, kể cả khi dùng nhiều IP
const HOUR = 60 * 60 * 1000;
const TOO_MANY = "Gửi mã quá nhiều lần. Thử lại sau ít phút.";
const mailQuota = async (key: string) =>
  allow(`mail:ip:${await clientIp()}`, 10, HOUR) && allow(`mail:to:${key}`, 10, HOUR) && allow("mail:all", 300, HOUR);

/** Còn phải chờ bao nhiêu giây mới được gửi mã mới cho khoá này (0 = gửi được) */
function resendWait(key: string): number {
  const prev = getEmailCode(key);
  return prev ? Math.max(0, Math.ceil((prev.sentAt + RESEND_MS - Date.now()) / 1000)) : 0;
}

/** Tạo mã, gửi email rồi lưu bản băm. Trả về lỗi hoặc null */
async function issueCode(
  key: string,
  to: string,
  kind: keyof typeof MAILS,
  lang: string | null | undefined,
  name = "",
): Promise<string | null> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  if (mailConfigured()) {
    const esc = (v: string) => v.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
    const m = MAILS[kind][lang === "de" ? "de" : "vi"];
    const hi = m.hi.replace("{name}", name).replace(" ,", ",");
    try {
      await sendMail({
        to,
        subject: m.subject.replace("{code}", code),
        text: `${hi}\n\n${m.body}\n\n${code}\n\n${m.note}`,
        html: `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#111">
  <p>${esc(hi)}</p><p>${m.body}</p>
  <p style="font-size:34px;font-weight:800;letter-spacing:8px;margin:24px 0;color:#16a34a">${code}</p>
  <p style="color:#555">${m.note}</p></div>`,
      });
    } catch (e) {
      console.error("[mail] gửi mã thất bại:", e);
      return "Không gửi được email. Thử lại sau.";
    }
  } else if (process.env.NODE_ENV === "production") {
    return "Server chưa cấu hình gửi email (SMTP_USER, SMTP_PASS)";
  } else {
    console.log(`[mail] (dev, chưa cấu hình SMTP) mã ${kind} cho ${to}: ${code}`);
  }
  saveEmailCode(key, hashCode(key, code).toString("hex"), Date.now() + CODE_TTL);
  return null;
}

/** Kiểm tra mã người dùng nhập (nguyên tử trong SQLite BEGIN IMMEDIATE). Trả về lỗi hoặc null */
function verifyCode(key: string, raw: string, consume = false): string | null {
  const code = raw.replace(/\D/g, ""); // dán "123 456" / "123-456" vẫn nhận
  const candidate = /^\d{6}$/.test(code) ? hashCode(key, code) : randomBytes(32);
  const status = verifyAndStepEmailCode(key, candidate, MAX_TRIES, consume);
  if (status === "expired") return "Mã xác nhận đã hết hạn. Hãy gửi mã mới.";
  if (status === "locked") return "Nhập sai quá nhiều lần. Hãy gửi mã mới.";
  if (status === "wrong") return "Mã xác nhận không đúng";
  return null;
}

// ---- Đăng ký ----

const SIGNUP_TOKEN_TTL = 20 * 60 * 1000; // 20 phút sau khi xác minh mã 6 số để nhập tên & mật khẩu

function createSignupToken(email: string): string {
  const exp = Date.now() + SIGNUP_TOKEN_TTL;
  return `${exp}.${signPurpose("signup", `signup:${email}:${exp}`)}`;
}

function checkSignupToken(email: string, token: string): boolean {
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const exp = Number(token.slice(0, dot));
  const sig = token.slice(dot + 1);
  if (!Number.isFinite(exp) || exp < Date.now() || !sig) return false;
  const expected = Buffer.from(signPurpose("signup", `signup:${email}:${exp}`));
  const actual = Buffer.from(sig);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/**
 * Bước 1 đăng nhập / đăng ký: kiểm tra email.
 * - Đã có tài khoản → { exists: true } (chuyển sang nhập mật khẩu)
 * - Chưa có tài khoản → gửi ngay mã 6 số qua email rồi trả { exists: false, cooldown }
 */
export async function startEmailAuth(input: {
  email: string;
  lang?: string | null;
}): Promise<{ exists: true } | { exists: false; cooldown: number } | { error: string }> {
  const email = input.email.trim().toLowerCase();
  if (!authConfigured()) return { error: "Server chưa cấu hình AUTH_SECRET" };
  if (!validEmail(email)) return { error: "Email không hợp lệ" };
  if (!(await lookupQuota())) return { error: TOO_MANY_TRIES };
  if (email === envAdminEmail() || emailTaken(email)) return { exists: true };

  const rec = getEmailCode(email);
  const wait = resendWait(email);
  // Người dùng quay lại rồi bấm tiếp cùng email trong lúc mã vừa gửi còn hiệu lực → vào thẳng ô nhập mã
  if (wait > 0 && rec && rec.expiresAt > Date.now() && rec.attempts < MAX_TRIES) {
    return { exists: false, cooldown: wait };
  }
  if (wait > 0) return { error: `Chờ ${wait} giây rồi gửi lại mã` };
  if (!(await mailQuota(email))) return { error: TOO_MANY };
  const err = await issueCode(email, email, "signup", input.lang);
  if (err) return { error: err };
  return { exists: false, cooldown: Math.ceil(RESEND_MS / 1000) };
}

/** Gửi (hoặc gửi lại) mã xác nhận tới email đăng ký. Trả về lỗi hoặc null */
export async function sendSignupCode(input: {
  email: string;
  lang?: string | null;
  name?: string;
  password?: string;
}): Promise<string | null> {
  const email = input.email.trim().toLowerCase();
  if (!authConfigured()) return "Server chưa cấu hình AUTH_SECRET";
  if (!validEmail(email)) return "Email không hợp lệ";
  if (!(await lookupQuota())) return TOO_MANY_TRIES;
  if (email === envAdminEmail() || emailTaken(email)) return "Email này đã được đăng ký";
  const wait = resendWait(email);
  if (wait > 0) return `Chờ ${wait} giây rồi gửi lại mã`;
  if (!(await mailQuota(email))) return TOO_MANY;
  return issueCode(email, email, "signup", input.lang);
}

/** Bước 2 đăng ký: kiểm tra mã 6 số gửi về email, cấp signupToken để bước 3 điền tên & mật khẩu */
export async function verifySignupCode(input: {
  email: string;
  code: string;
}): Promise<{ signupToken: string } | { error: string }> {
  const email = input.email.trim().toLowerCase();
  if (!authConfigured()) return { error: "Server chưa cấu hình AUTH_SECRET" };
  if (!validEmail(email)) return { error: "Email không hợp lệ" };
  if (!(await allow(`signup-verify:ip:${await clientIp()}`, 30, LOCK_WINDOW))) return { error: TOO_MANY_TRIES };
  if (email === envAdminEmail() || emailTaken(email)) return { error: "Email này đã được đăng ký" };
  const codeError = verifyCode(email, input.code.trim());
  if (codeError) return { error: codeError };
  return { signupToken: createSignupToken(email) };
}

/** Bước 3 đăng ký: tạo tài khoản sau khi đã xác minh email (signupToken, hoặc code cho bản app cũ). Trả về id hoặc lỗi */
export async function registerUser(
  input: SignupInput & { signupToken?: string; code?: string },
): Promise<number | string> {
  const error = await checkSignup(input);
  if (error) return error;
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const token = input.signupToken?.trim();
  if (token) {
    if (!checkSignupToken(email, token)) return "Phiên xác nhận đã hết hạn. Hãy nhập lại email.";
  } else if (input.code?.trim()) {
    const codeError = verifyCode(email, input.code.trim(), true);
    if (codeError) return codeError;
  } else {
    return "Phiên xác nhận đã hết hạn. Hãy nhập lại email.";
  }
  let passwordHash: string;
  try {
    passwordHash = await hashPassword(input.password);
  } catch (e) {
    if (e instanceof AuthBusyError) return e.message;
    throw e;
  }
  try {
    const id = createUser({ email, name, passwordHash, role: "user", lang: input.lang });
    deleteEmailCode(email);
    return id;
  } catch {
    return "Email này đã được đăng ký";
  }
}

// ---- Đổi email: nhập mật khẩu → gửi mã tới email mới → nhập mã ----

/** Email mới dùng được không. Trả về email đã chuẩn hoá hoặc lỗi */
function checkNewEmail(user: User, raw: string): { email: string } | { error: string } {
  const email = raw.trim().toLowerCase();
  if (user.email === envAdminEmail()) return { error: "Email admin chính cố định theo biến ADMIN_EMAIL." };
  if (!validEmail(email)) return { error: "Email không hợp lệ" };
  if (email === user.email) return { error: "Đây đã là email của bạn" };
  if (email === envAdminEmail() || emailTaken(email, user.id)) return { error: "Email này đã được dùng" };
  return { email };
}

/** Gửi mã tới email mới; tài khoản có mật khẩu phải nhập đúng mật khẩu. Trả về lỗi hoặc null */
export async function sendEmailChangeCode(user: User, input: { email: string; password: string }): Promise<string | null> {
  if (!allow(`email-change:u:${user.id}`, 10, LOCK_WINDOW)) return TOO_MANY_TRIES;
  const checked = checkNewEmail(user, input.email);
  if ("error" in checked) return checked.error;
  const u = getUserWithHash({ id: user.id });
  try {
    if (!u || (u.hasPassword && !(await verifyPassword(input.password, u.passwordHash)))) return "Mật khẩu không đúng";
  } catch (e) {
    if (e instanceof AuthBusyError) return e.message;
    throw e;
  }
  const key = changeKey(user.id, checked.email);
  const wait = resendWait(key);
  if (wait > 0) return `Chờ ${wait} giây rồi gửi lại mã`;
  if (!(await mailQuota(key))) return TOO_MANY;
  // Không chèn tên: địa chỉ mới chưa xác minh, tên do người dùng tự đặt → tránh dùng mail hệ thống gửi chữ tuỳ ý tới người lạ
  return issueCode(key, checked.email, "change", user.lang);
}

/** Nhập đúng mã → đổi email và báo cho địa chỉ cũ. Trả về lỗi hoặc null */
export function confirmEmailChange(user: User, input: { email: string; code: string }): string | null {
  if (!allow(`email-change:u:${user.id}`, 10, LOCK_WINDOW)) return TOO_MANY_TRIES;
  const checked = checkNewEmail(user, input.email);
  if ("error" in checked) return checked.error;
  const key = changeKey(user.id, checked.email);
  const codeError = verifyCode(key, input.code.trim(), true);
  if (codeError) return codeError;
  try {
    setVerifiedEmail(user.id, checked.email);
  } catch {
    return "Email này đã được dùng"; // vừa có người đăng ký cùng lúc
  }
  notifyEmailChanged(user, checked.email);
  return null;
}

/** Báo cho địa chỉ cũ để chủ tài khoản biết nếu không phải họ đổi — gửi nền, lỗi chỉ ghi log */
function notifyEmailChanged(user: User, email: string) {
  if (!mailConfigured()) return;
  const m =
    user.lang === "de"
      ? { subject: "Deine E-Mail wurde geändert", text: `Hallo ${user.name},\n\ndie E-Mail deines HalloVN-Kontos wurde gerade auf ${email} geändert. Wenn du das nicht warst, antworte sofort auf diese E-Mail.` }
      : { subject: "Email tài khoản của bạn đã được đổi", text: `Xin chào ${user.name},\n\nEmail tài khoản HalloVN của bạn vừa được đổi thành ${email}. Nếu không phải bạn, hãy trả lời email này ngay.` };
  const html = m.text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!).replace(/\n/g, "<br>");
  sendMail({ to: user.email, replyTo: contactEmail() || undefined, ...m, html }).catch((e) => console.error("[mail] báo đổi email thất bại:", e));
}

// ---- Quên mật khẩu: gửi mã về email → nhập mã + mật khẩu mới ----

/**
 * Gửi mã đặt lại mật khẩu. Không cho biết email có tài khoản hay không:
 * email lạ vẫn trả "đã gửi" (và vẫn tính thời gian chờ 60 giây như thật) nhưng không gửi gì.
 */
export async function sendPasswordReset(input: { email: string; lang?: string | null }): Promise<string | null> {
  const email = input.email.trim().toLowerCase();
  if (!validEmail(email)) return "Email không hợp lệ";
  if (!mailConfigured() && process.env.NODE_ENV === "production") return "Server chưa cấu hình gửi email (SMTP_USER, SMTP_PASS)";
  const key = resetKey(email);
  const wait = resendWait(key);
  if (wait > 0) return `Chờ ${wait} giây rồi gửi lại mã`;
  if (!(await mailQuota(key))) return TOO_MANY; // tính cả email lạ → không lộ email nào có tài khoản

  const user = getUserWithHash({ email });
  if (!user || email === envAdminEmail()) {
    // Mã ngẫu nhiên không ai biết — chỉ để thời gian chờ giống hệt email có tài khoản
    saveEmailCode(key, randomBytes(32).toString("hex"), Date.now() + CODE_TTL);
    return null;
  }
  return issueCode(key, email, "reset", input.lang, user.name);
}

/** Đặt mật khẩu mới bằng mã đã gửi. Trả về id người dùng (để đăng nhập luôn) hoặc lỗi */
export async function resetPasswordWithCode(input: { email: string; code: string; password: string }): Promise<number | string> {
  const email = input.email.trim().toLowerCase();
  if (!allow(`reset-verify:ip:${await clientIp()}`, 30, LOCK_WINDOW)) return TOO_MANY_TRIES;
  if (input.password.length < 8) return "Mật khẩu mới cần ít nhất 8 ký tự";
  if (input.password.length > MAX_PASSWORD_LEN) return `Mật khẩu tối đa ${MAX_PASSWORD_LEN} ký tự`;
  const key = resetKey(email);
  const codeError = verifyCode(key, input.code.trim(), true);
  if (codeError) return codeError;
  const user = getUserWithHash({ email });
  if (!user || email === envAdminEmail()) return "Mã xác nhận không đúng";
  let passwordHash: string;
  try {
    passwordHash = await hashPassword(input.password);
  } catch (e) {
    if (e instanceof AuthBusyError) return e.message;
    throw e;
  }
  setUserPassword(user.id, passwordHash); // mọi phiên cũ trên các thiết bị hết hiệu lực
  notifyPasswordChanged(user);
  // Vừa chứng minh sở hữu email: Google / Apple liên kết từ trước khi email được xác minh có thể là của người khác
  if (!user.emailVerified) {
    await dropOAuthLinks(user.id);
    markEmailVerified(user.id);
  }
  return user.id;
}

// ---- Đăng nhập bằng Google / Apple ----

/**
 * Đăng nhập (tự tạo tài khoản lần đầu) bằng ID token của Google / Apple. Trả về id người dùng hoặc lỗi.
 * Chưa liên kết mà email đã có tài khoản → gắn vào tài khoản đó (chỉ khi Google / Apple xác nhận email).
 * Apple chỉ gửi tên ở lần đầu, qua app (không nằm trong token) → `name` do app gửi kèm.
 */
export async function oauthSignIn(input: {
  provider: OAuthProvider;
  idToken: string;
  name?: string;
  authorizationCode?: string;
  lang?: string | null;
  web?: boolean; // đăng nhập trên web (Apple: mã cấp cho Services ID, không phải bundle ID của app)
}): Promise<number | string> {
  const { provider } = input;
  if (!oauthEnabled(provider)) return `Server chưa cấu hình đăng nhập bằng ${provider === "google" ? "Google" : "Apple"}`;
  const profile = await verifyIdToken(provider, input.idToken);
  if (typeof profile === "string") return profile;

  let userId = getOAuthUserId(provider, profile.subject);
  // Liên kết có từ trước khi email này được đặt làm ADMIN_EMAIL: không để Google / Apple thay cho ADMIN_PASSWORD
  if (userId !== null && getUserWithHash({ id: userId })?.email === envAdminEmail()) return "Tài khoản admin chính chỉ đăng nhập bằng mật khẩu.";
  if (userId === null) {
    if (!profile.emailVerified) return "Tài khoản này không có email đã xác minh.";
    const email = profile.email;
    // Email admin chỉ đăng nhập bằng ADMIN_PASSWORD
    if (email === envAdminEmail()) return "Tài khoản admin chính chỉ đăng nhập bằng mật khẩu.";
    const existing = getUserWithHash({ email });
    if (existing) {
      userId = existing.id;
      // Email chưa xác minh: mật khẩu / liên kết hiện có có thể của người khác đã đặt email này trước chủ thật
      if (!existing.emailVerified) {
        setUserPassword(userId, NO_PASSWORD + randomBytes(32).toString("hex")); // đăng xuất mọi thiết bị
        await dropOAuthLinks(userId);
        markEmailVerified(userId);
      }
    } else {
      const name = (input.name?.trim() || profile.name || email.split("@")[0]).slice(0, 60);
      try {
        userId = createUser({
          email,
          name,
          passwordHash: NO_PASSWORD + randomBytes(32).toString("hex"),
          role: "user",
          lang: input.lang,
        });
      } catch {
        // Cùng lúc vừa tạo bằng request khác (bấm 2 lần) → dùng tài khoản đó
        const again = getUserWithHash({ email });
        if (!again) return "Không tạo được tài khoản, thử lại.";
        userId = again.id;
      }
    }
    linkOAuth(provider, profile.subject, userId, email);
  }
  if (provider === "apple" && input.authorizationCode) {
    const refresh = await appleRefreshToken(input.authorizationCode, input.web, profile.audience);
    if (refresh) setOAuthRefreshToken("apple", profile.subject, refresh);
  }
  return userId;
}

/** Gỡ mọi liên kết Google / Apple của tài khoản, có thu hồi quyền phía Apple */
async function dropOAuthLinks(userId: number) {
  const apple = appleRefreshTokens(userId);
  deleteOAuthLinks(userId);
  await Promise.all(apple.map(revokeApple));
}

/** Xoá tài khoản + toàn bộ dữ liệu; có Sign in with Apple → thu hồi quyền phía Apple (App Store bắt buộc) */
export async function removeAccount(userId: number) {
  const apple = appleRefreshTokens(userId);
  deleteUser(userId);
  await Promise.all(apple.map(revokeApple));
}

/** Sửa tên. Đổi email phải qua mã xác nhận (sendEmailChangeCode) — app bản cũ vẫn gửi kèm email nên email không đổi thì bỏ qua */
export function editProfile(user: User, input: { name: string; email?: string }): string | null {
  const name = input.name.trim();
  if (!name) return "Nhập tên của bạn";
  if (name.length > 60) return "Tên tối đa 60 ký tự";
  if (input.email !== undefined && input.email.trim().toLowerCase() !== user.email)
    return "Đổi email cần xác nhận mã gửi tới địa chỉ mới. Hãy dùng mục Đổi email (cập nhật app nếu chưa có).";
  updateUserName(user.id, name);
  return null;
}

/** Lưu từ vựng; chỉ nhận link nguồn nội bộ (/lesson/…). Trả về mục vừa lưu hoặc lỗi */
export function addWord(
  user: User,
  input: { word: string; context?: string; sourceUrl?: string | null; sourceTitle?: string },
): VocabItem | string {
  // Có khoảng trắng = cụm từ → cho dài hơn 1 từ
  const word = input.word.trim().slice(0, input.word.trim().includes(" ") ? 500 : 80);
  if (!word) return "Từ trống";
  const sourceUrl = input.sourceUrl && /^\/lesson\/[\w-]+$/.test(input.sourceUrl) ? input.sourceUrl : null;
  return saveVocab(
    user.id,
    { word, context: (input.context ?? "").slice(0, 500), sourceUrl, sourceTitle: (input.sourceTitle ?? "").slice(0, 200) },
    // Tự gõ thêm (không bấm từ trong bài) → viết hoa/thường là có chủ ý: "essen" ≠ "Essen", không gộp
    { exactCase: !sourceUrl },
  );
}

/** Đánh dấu ⭐ 1 câu ở màn Shadowing (không vào sổ từ vựng) */
export function addStar(user: User, input: { text: string; sourceUrl?: string | null; sourceTitle?: string }): StarredSentence | string {
  const text = input.text.trim().slice(0, 500);
  if (!text) return "Câu trống";
  const sourceUrl = input.sourceUrl && /^\/lesson\/[\w-]+$/.test(input.sourceUrl) ? input.sourceUrl : null;
  return starSentence(user.id, { text, sourceUrl, sourceTitle: (input.sourceTitle ?? "").slice(0, 200) });
}

/**
 * Nhờ AI ghi nghĩa cho 1 mục trong sổ từ vựng rồi lưu luôn.
 * Từ → nghĩa theo câu ví dụ (theo ngôn ngữ giao diện); câu (có khoảng trắng) → bản dịch tiếng Việt.
 */
export async function aiWordMeaning(user: User, id: number): Promise<{ meaning: string } | { error: string }> {
  const v = getVocab(user.id, id);
  if (!v) return { error: "Không tìm thấy từ" };
  const meaning = v.word.includes(" ")
    ? (await translateSentences([v.word]))[0]
    : (await translateWord(v.word, v.context || v.word, user.lang === "de" ? "de" : "vi")).meaning;
  if (!meaning) return { error: "Không dịch được lúc này." };
  updateVocabMeaning(user.id, id, meaning.slice(0, 500));
  return { meaning };
}
