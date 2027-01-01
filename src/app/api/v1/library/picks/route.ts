import { pickForLibrary } from "@/lib/access";
import { apiUser, body, fail } from "@/lib/api";
import { FREE_PICKS } from "@/lib/lesson-lock";

/** POST { ids } → chọn miễn phí các bài vào thư viện, được hết hoặc không bài nào: { lock } · 409 hết lượt / bài đã học được */
export async function POST(req: Request) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const { ids } = await body<{ ids: unknown }>(req, 1024);
  if (!Array.isArray(ids) || !ids.length || ids.length > FREE_PICKS || !ids.every((n) => Number.isInteger(n) && n > 0)) return fail("Chọn bài không hợp lệ");
  const r = pickForLibrary(user, ids as number[]);
  return "error" in r ? fail(r.error, r.status) : Response.json({ lock: r.info });
}
