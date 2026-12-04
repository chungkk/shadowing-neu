import { Suspense } from "react";
import Link from "next/link";
import { CheckCircle2, KeyRound, Mail, RotateCcw } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { DIR_REQUEST_LABEL, adminDirCounts, listDirRequests } from "@/lib/danh-ba";
import { ListSkeleton } from "@/components/Skeleton";
import { Button } from "@/components/ui/Button";
import AdminPageHeader from "../../_components/AdminPageHeader";
import { grantOwnerFromRequestAction, setRequestStatusAction } from "../actions";
import { DirTabs } from "../_parts";

async function Requests({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = sp.status === "done" || sp.status === "all" ? sp.status : "open";
  const items = listDirRequests(status);
  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Danh bạ", href: "/admin/danh-ba" }, { label: "Yêu cầu" }]}
        title="Yêu cầu sửa / nhận / xóa"
        count={items.length}
        description="Yêu cầu xóa xử lý trong tối đa 14 ngày. Nhận quản lý: xác minh qua email / website chính thức của doanh nghiệp, rồi bấm “Giao quyền quản lý” (người gửi phải đăng nhập lúc gửi). Xin xác minh: kiểm tra giấy tờ qua email rồi bật “Đã xác minh giấy tờ” trong hồ sơ."
      />
      <DirTabs active="requests" counts={adminDirCounts()} />
      <nav aria-label="Trạng thái" className="flex flex-wrap gap-1.5">
        {(["open", "done", "all"] as const).map((s) => (
          <Link key={s} href={`/admin/danh-ba/yeu-cau?status=${s}`} aria-current={status === s ? "true" : undefined} className="chip text-xs">
            {s === "open" ? "Chưa xử lý" : s === "done" ? "Đã xử lý" : "Tất cả"}
          </Link>
        ))}
      </nav>
      <div className="card overflow-hidden p-0">
        {items.length ? (
          <ul className="divide-y divide-line">
            {items.map((r) => (
              <li key={r.id} className={`flex flex-col gap-2 p-4 ${r.status === "done" ? "opacity-70" : ""}`}>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className={`badge ${r.kind === "remove" || r.kind === "report" ? "badge-red" : r.kind === "claim" ? "badge-ok" : "badge-gold"}`}>{DIR_REQUEST_LABEL[r.kind]}</span>
                  {r.providerId ? (
                    <Link href={`/admin/danh-ba/${r.providerId}`} className="font-semibold text-foreground hover:underline">
                      {r.providerName}
                    </Link>
                  ) : (
                    <span>(hồ sơ đã xóa)</span>
                  )}
                  <span>· {r.name || "Không tên"}</span>
                  {r.userId && <span className="badge badge-muted">Tài khoản #{r.userId}{r.userName ? ` · ${r.userName}` : ""}</span>}
                  <a href={`mailto:${r.email}?subject=${encodeURIComponent(`[HalloVN Danh bạ] Yêu cầu #${r.id}`)}`} className="inline-flex items-center gap-1 font-semibold text-link hover:underline">
                    <Mail className="size-3" aria-hidden /> {r.email}
                  </a>
                  <span>· {r.createdAt}</span>
                </div>
                {r.message && <p className="text-sm whitespace-pre-line text-foreground">{r.message}</p>}
                <div className="flex flex-wrap gap-2">
                  {r.kind === "claim" && r.status === "open" && r.providerId && r.userId && (
                    <form action={grantOwnerFromRequestAction.bind(null, r.id)}>
                      <Button type="submit" size="sm" variant="primary">
                        <KeyRound className="size-3.5" aria-hidden /> Giao quyền quản lý cho tài khoản này
                      </Button>
                    </form>
                  )}
                  <form action={setRequestStatusAction.bind(null, r.id, r.status === "open" ? "done" : "open")}>
                    <Button type="submit" size="sm" variant={r.status === "open" && !(r.kind === "claim" && r.userId) ? "primary" : "default"}>
                      {r.status === "open" ? <CheckCircle2 className="size-3.5" aria-hidden /> : <RotateCcw className="size-3.5" aria-hidden />}
                      {r.status === "open" ? "Đánh dấu đã xử lý" : "Mở lại"}
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-6 text-center text-sm text-muted">Không có yêu cầu nào.</p>
        )}
      </div>
    </>
  );
}

export default function AdminRequestsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <Suspense fallback={<ListSkeleton rows={6} />}>
      <Requests searchParams={searchParams} />
    </Suspense>
  );
}
