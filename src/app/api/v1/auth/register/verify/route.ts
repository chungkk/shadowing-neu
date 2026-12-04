import { getCurrentUser } from "@/lib/auth";
import { verifySignupCode } from "@/lib/account";
import { body, fail, str } from "@/lib/api";

/** POST { email, code } → kiểm tra mã 6 số, trả { signupToken } để bước sau đặt tên & mật khẩu */
export async function POST(req: Request) {
  await getCurrentUser(); // đánh dấu route chạy lúc request
  const b = await body<{ email: string; code: string }>(req);
  const res = await verifySignupCode({ email: str(b.email), code: str(b.code) });
  if ("error" in res) return fail(res.error);
  return Response.json(res);
}
