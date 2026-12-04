import { getCurrentUser } from "@/lib/auth";
import { sendSignupCode } from "@/lib/account";
import { appLang, body, fail, str } from "@/lib/api";

/** POST { email, lang? } → gửi (hoặc gửi lại) mã xác nhận 6 số về email */
export async function POST(req: Request) {
  await getCurrentUser(); // đánh dấu route chạy lúc request
  const b = await body<{ email: string; name?: string; password?: string; lang: string }>(req);
  const error = await sendSignupCode({ email: str(b.email), name: b.name, password: b.password, lang: appLang(b.lang) });
  if (error) return fail(error);
  return Response.json({ ok: true });
}
