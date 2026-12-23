import type { NextRequest } from "next/server";
import { apiUser } from "@/lib/api";
import { todayStudy } from "@/lib/db";

/** GET ?tz= (phút, như getTimezoneOffset) → { shadow, dictSentences, dictWords } đã học hôm nay — app báo khi mở lại */
export async function GET(req: NextRequest) {
  const user = await apiUser();
  if (user instanceof Response) return user;
  const tz = Number(req.nextUrl.searchParams.get("tz"));
  return Response.json(todayStudy(user.id, Number.isFinite(tz) && Math.abs(tz) <= 840 ? tz : 0));
}
