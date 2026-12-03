import { connection } from "next/server";
import { pingDb } from "@/lib/db";

/**
 * GET → trạng thái app cho dịch vụ theo dõi (UptimeRobot, healthcheck Docker): 200 {"status":"ok"} khi server chạy và SQLite đọc được,
 * 503 khi DB hỏng. Không trả chi tiết lỗi ra ngoài (chỉ ghi log).
 */
export async function GET() {
  await connection(); // luôn chạy lúc request, không prerender
  const headers = { "Cache-Control": "no-store" };
  try {
    pingDb();
    return Response.json({ status: "ok" }, { headers });
  } catch (e) {
    console.error("[health] DB lỗi:", e);
    return Response.json({ status: "error" }, { status: 503, headers });
  }
}
