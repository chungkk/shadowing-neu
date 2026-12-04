import { getCurrentUser } from "@/lib/auth";
import { startEmailAuth } from "@/lib/account";
import { appLang, body, fail, str } from "@/lib/api";

/** POST { email, lang? } → { exists: true } hoặc gửi mã 6 số rồi trả { exists: false, cooldown } */
export async function POST(req: Request) {
  await getCurrentUser(); // đánh dấu route chạy lúc request
  const b = await body<{ email: string; lang: string }>(req);
  const res = await startEmailAuth({ email: str(b.email), lang: appLang(b.lang) });
  if ("error" in res) return fail(res.error);
  return Response.json(res);
}
