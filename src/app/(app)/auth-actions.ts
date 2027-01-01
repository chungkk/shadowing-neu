"use server";

import { redirect } from "next/navigation";
import { authenticate, createSession, destroySession } from "@/lib/auth";
import {
  authConfigured,
  oauthSignIn,
  registerUser,
  resetPasswordWithCode,
  sendPasswordReset,
  sendSignupCode,
  startEmailAuth,
  verifySignupCode,
} from "@/lib/account";
import { allow, clientIp } from "@/lib/rate-limit";
import { safeNext } from "@/lib/safe-next";

export type AuthState = { error?: string; email?: string; name?: string; ok?: boolean };

export async function login(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!authConfigured()) return { error: "Server chưa cấu hình AUTH_SECRET", email };
  const res = await authenticate(email, password);
  if (typeof res === "string") return { error: res, email };
  await createSession(res);
  if (formData.get("stay")) return { ok: true }; // popup: ở lại trang đang xem (đặt cookie → trang tự render lại)
  redirect(safeNext(formData.get("next")));
}

/**
 * Đăng nhập / tự tạo tài khoản bằng Google hoặc Apple trên web: nút của Google / Apple trả ID token ngay trên trình duyệt,
 * server kiểm tra (như app, xem lib/oauth.ts) rồi đặt cookie phiên. Trả về lỗi; thành công thì chuyển tới `next`
 * (`stay` = đăng nhập trong popup → trả "" và ở lại trang đang xem).
 */
export async function oauthLogin(input: {
  provider: "google" | "apple";
  idToken: string;
  name?: string; // Apple chỉ gửi tên ở lần đăng nhập đầu
  code?: string; // Apple: authorization code để thu hồi quyền khi xoá tài khoản
  next?: string;
  stay?: boolean;
}): Promise<string> {
  if (!authConfigured()) return "Server chưa cấu hình AUTH_SECRET";
  if (input.provider !== "google" && input.provider !== "apple") return "Cách đăng nhập không hợp lệ";
  if (!allow(`oauth:ip:${await clientIp()}`, 30, 10 * 60 * 1000)) return "Thử quá nhiều lần, chờ ít phút.";
  let res: number | string;
  try {
    res = await oauthSignIn({
      provider: input.provider,
      idToken: String(input.idToken ?? ""),
      name: String(input.name ?? ""),
      authorizationCode: String(input.code ?? ""),
      web: true,
    });
  } catch (e) {
    console.error("[oauth]", e);
    return "Không kết nối được Google / Apple, thử lại.";
  }
  if (typeof res === "string") return res;
  await createSession(res);
  if (input.stay) return "";
  redirect(safeNext(input.next ?? null));
}

/** Bước 1: kiểm tra email — đã có tài khoản → nhập mật khẩu; chưa có → gửi ngay mã 6 số */
export async function checkEmail(
  email: string,
): Promise<{ exists: true } | { exists: false; cooldown: number } | { error: string }> {
  return startEmailAuth({ email: String(email ?? "") });
}

/** Gửi lại mã xác nhận 6 số về email đăng ký. Trả về lỗi hoặc null */
export async function requestSignupCode(email: string): Promise<string | null> {
  return sendSignupCode({ email: String(email ?? "") });
}

/** Bước 2 đăng ký: kiểm tra mã 6 số gửi về email, trả signupToken để bước 3 điền tên & mật khẩu */
export async function confirmSignupCode(
  email: string,
  code: string,
): Promise<{ signupToken: string } | { error: string }> {
  return verifySignupCode({ email: String(email ?? ""), code: String(code ?? "") });
}

/** Bước 3 đăng ký: điền tên + mật khẩu với signupToken đã xác minh → tạo tài khoản */
export async function register(_: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const name = String(formData.get("name") ?? "").trim();
  const res = await registerUser({
    name,
    email,
    password: String(formData.get("password") ?? ""),
    signupToken: String(formData.get("signupToken") ?? ""),
    code: String(formData.get("code") ?? ""),
  });
  if (typeof res === "string") return { error: res, email, name };
  await createSession(res);
  if (formData.get("stay")) return { ok: true };
  const next = safeNext(formData.get("next"));
  redirect(next === "/" ? "/tieng-duc" : next); // tài khoản mới: vào chọn bài miễn phí ngay
}

/** Quên mật khẩu bước 1: gửi mã 6 số về email. Trả về lỗi hoặc null */
export async function requestPasswordReset(email: string): Promise<string | null> {
  return sendPasswordReset({ email });
}

export type ResetState = { error?: string };

/** Quên mật khẩu bước 2: nhập mã + mật khẩu mới → đăng nhập luôn */
export async function resetPasswordAction(_: ResetState, formData: FormData): Promise<ResetState> {
  const password = String(formData.get("password") ?? "");
  if (password !== String(formData.get("confirm") ?? "")) return { error: "Hai mật khẩu không khớp" };
  const res = await resetPasswordWithCode({
    email: String(formData.get("email") ?? ""),
    code: String(formData.get("code") ?? ""),
    password,
  });
  if (typeof res === "string") return { error: res };
  await createSession(res);
  redirect(safeNext(formData.get("next")));
}

export async function logout() {
  await destroySession();
  redirect("/");
}
