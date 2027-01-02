import { Suspense } from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { ALERT, crawlAlerts, listRequests, LOG_DAYS, logSize, type CrawlAlert } from "@/lib/access-log";
import { getUserById } from "@/lib/db";
import { AdminSkeleton } from "@/components/Skeleton";
import { ButtonLink } from "@/components/ui/Button";
import AdminPageHeader from "../_components/AdminPageHeader";
import SectionCard from "../_components/SectionCard";
import { ago, dateTime, nowMs } from "../users/format";

const fmt = (n: number) => n.toLocaleString("vi-VN");
const BASE = "/admin/access-log";
const DAYS = 7;

/** Số vượt ngưỡng in đậm màu đỏ */
function Count({ n, max }: { n: number; max: number }) {
  return <span className={`font-mono tabular-nums ${n >= max ? "font-bold text-red-400" : "text-muted"}`}>{fmt(n)}</span>;
}

function Who({ a }: { a: CrawlAlert }) {
  const user = a.userId ? getUserById(a.userId) : null;
  return (
    <>
      <Link href={a.userId ? `${BASE}?user=${a.userId}` : `${BASE}?ip=${encodeURIComponent(a.ip!)}`} className="font-semibold text-link hover:underline">
        {a.userId ? (user ? `${user.name} (#${a.userId})` : `Tài khoản #${a.userId}`) : a.ip}
      </Link>
      <p className="mt-0.5 text-xs text-muted">
        {a.userId ? `${user?.email ?? "đã xoá"}, ${a.ips} IP` : a.users ? `IP, ${a.users} tài khoản` : "IP, khách chưa đăng nhập"}
      </p>
      <p className="mt-0.5 text-xs break-all text-muted">{a.ua || "Không gửi tên trình duyệt"}</p>
    </>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ user?: string; ip?: string }> }) {
  await requireAdmin(BASE);
  const sp = await searchParams;
  const userId = Number(sp.user) || undefined;
  const ip = !userId && typeof sp.ip === "string" ? sp.ip.slice(0, 64) : undefined;
  const now = nowMs();
  const alerts = await crawlAlerts(DAYS, now);
  const rows = listRequests({ userId, ip });
  const size = logSize();
  const who = userId ? (getUserById(userId)?.name ?? `tài khoản #${userId}`) : ip;
  const names = new Map<number, string>();
  for (const r of rows) if (r.userId && !names.has(r.userId)) names.set(r.userId, getUserById(r.userId)?.name ?? "đã xoá");

  return (
    <>
      <SectionCard
        title={`Cảnh báo ${DAYS} ngày qua`}
        description={`Mở từ ${ALERT.lessonsHour} bài khác nhau / giờ hoặc ${ALERT.lessonsDay} bài / ngày, tra từ ${ALERT.searchesHour} lượt / giờ hoặc ${ALERT.searchesDay} lượt / ngày, hoặc bị chặn từ ${ALERT.blockedDay} lần / ngày. Không tính admin và bot tìm kiếm đã xác minh. Một IP có nhiều tài khoản có thể là lớp học hoặc mạng di động dùng chung.`}
        flush
      >
        {alerts.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  {["Ai", "Bài / giờ", "Bài / ngày", "Tra / giờ", "Tra / ngày", "Bị chặn", "Lần cuối"].map((h) => (
                    <th key={h} className="px-4 py-2.5 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {alerts.map((a) => (
                  <tr key={a.userId ?? a.ip} className="align-top">
                    <td className="max-w-sm px-4 py-3">
                      <Who a={a} />
                    </td>
                    {(["lessonsHour", "lessonsDay", "searchesHour", "searchesDay", "blockedDay"] as const).map((k) => (
                      <td key={k} className="px-4 py-3">
                        <Count n={a[k]} max={ALERT[k]} />
                      </td>
                    ))}
                    <td className="px-4 py-3 whitespace-nowrap text-muted">{ago(a.lastAt, now)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-5 text-sm text-muted">Không có tài khoản hay IP nào vượt ngưỡng.</p>
        )}
      </SectionCard>

      <SectionCard
        title={who ? `Request của ${who}` : "Request mới nhất"}
        description={`Tối đa 200 dòng. Đang lưu ${fmt(size.rows)} dòng${size.oldest ? ` từ ${dateTime(size.oldest)}` : ""}, tự xoá sau ${LOG_DAYS} ngày.`}
        aside={
          who ? (
            <ButtonLink href={BASE} size="sm">
              Xem tất cả
            </ButtonLink>
          ) : undefined
        }
        flush
      >
        {rows.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead className="border-b border-line text-xs text-muted">
                <tr>
                  {["Lúc", "Tài khoản", "IP", "Đường dẫn", "Mã"].map((h) => (
                    <th key={h} className="px-4 py-2.5 font-semibold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => (
                  <tr key={r.id} title={r.ua}>
                    <td className="px-4 py-2 whitespace-nowrap text-muted">{dateTime(r.at)}</td>
                    <td className="px-4 py-2">
                      {r.userId ? (
                        <Link href={`${BASE}?user=${r.userId}`} className="text-link hover:underline">
                          {names.get(r.userId)} (#{r.userId})
                        </Link>
                      ) : (
                        <span className="text-muted">Khách</span>
                      )}
                    </td>
                    <td className="px-4 py-2 font-mono text-xs">
                      <Link href={`${BASE}?ip=${encodeURIComponent(r.ip)}`} className="text-link hover:underline">
                        {r.ip}
                      </Link>
                    </td>
                    <td className="px-4 py-2 font-mono text-xs break-all">
                      {r.method === "GET" ? "" : `${r.method} `}
                      {r.path}
                    </td>
                    <td className={`px-4 py-2 font-mono tabular-nums ${r.status >= 400 ? "text-red-400" : "text-muted"}`}>{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-5 text-sm text-muted">Chưa có request nào được ghi.</p>
        )}
      </SectionCard>
    </>
  );
}

export default function AccessLogPage({ searchParams }: { searchParams: Promise<{ user?: string; ip?: string }> }) {
  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Vận hành & Hệ thống" }, { label: "Nhật ký truy cập" }]}
        title="Nhật ký truy cập"
        description="Ai đang mở bài hoặc tra câu nhiều bất thường. Bấm vào tài khoản hoặc IP để xem từng request."
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </>
  );
}
