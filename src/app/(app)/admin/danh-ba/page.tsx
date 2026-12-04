import { Suspense } from "react";
import Link from "next/link";
import { Check, EyeOff, Plus, Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import {
  DIR_CATEGORIES,
  adminDirCounts,
  adminListProviders,
  getDirCategory,
  isDirCategory,
  providerPath,
  type ProviderOrigin,
  type ProviderStatus,
} from "@/lib/danh-ba";
import { ListSkeleton } from "@/components/Skeleton";
import { Button, ButtonLink } from "@/components/ui/Button";
import AdminPageHeader from "../_components/AdminPageHeader";
import KpiCard from "../_components/KpiCard";
import { setProviderStatusAction } from "./actions";
import { DirTabs, ORIGIN_LABEL, STATUS_BADGE } from "./_parts";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function ProviderList({ searchParams }: { searchParams: SP }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (["published", "pending", "hidden", "all"].includes(one(sp.status)) ? one(sp.status) : "all") as ProviderStatus | "all";
  const origin = (["admin", "submit", "import", "all"].includes(one(sp.origin)) ? one(sp.origin) : "all") as ProviderOrigin | "all";
  const cat = one(sp.cat);
  const q = one(sp.q);
  const counts = adminDirCounts();
  const { items, total } = adminListProviders({ status, origin, q, category: isDirCategory(cat) ? cat : undefined });

  const href = (over: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries({ status, origin, cat, q, ...over }).filter(([, v]) => v && v !== "all"));
    const qs = p.toString();
    return qs ? `/admin/danh-ba?${qs}` : "/admin/danh-ba";
  };

  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Người dùng & Cộng đồng" }, { label: "Danh bạ" }]}
        title="Danh bạ nhà cung cấp"
        count={counts.published + counts.pending + counts.hidden}
        description="Hồ sơ nhà cung cấp nói tiếng Việt hiện ở /cam-nang/danh-ba. Hồ sơ tự đăng và đánh giá phải duyệt trước khi hiện."
        actions={
          <ButtonLink href="/admin/danh-ba/moi" variant="primary" size="sm">
            <Plus className="size-4" aria-hidden /> Thêm hồ sơ
          </ButtonLink>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="ok" label="Đang hiện" value={counts.published} sub="Công khai trong danh bạ" />
        <KpiCard tone={counts.pending ? "red" : "muted"} label="Chờ duyệt" value={counts.pending} sub="Tự đăng / nhập chưa duyệt" />
        <KpiCard tone={counts.pendingReviews ? "red" : "muted"} label="Đánh giá chờ duyệt" value={counts.pendingReviews} sub="Kiểm tra trước khi hiện" />
        <KpiCard tone={counts.openRequests ? "red" : "muted"} label="Yêu cầu mở" value={counts.openRequests} sub="Nhận / sửa / xóa / vi phạm" />
      </div>
      <DirTabs active="list" counts={counts} />

      <div className="card flex flex-col gap-2.5 p-3.5">
        <form action="/admin/danh-ba" className="flex flex-wrap gap-2">
          <input type="hidden" name="status" value={status} />
          <input type="hidden" name="origin" value={origin} />
          <span className="input-group min-w-56 flex-1">
            <Search className="size-4 text-muted" aria-hidden />
            <input name="q" defaultValue={q} placeholder="Tên, thành phố, PLZ, email…" />
          </span>
          <select name="cat" defaultValue={cat} className="input w-auto" aria-label="Ngành">
            <option value="">Mọi ngành</option>
            {DIR_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
          <Button type="submit" size="sm">
            Lọc
          </Button>
        </form>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          <nav aria-label="Trạng thái" className="flex flex-wrap gap-1.5">
            {(["all", "pending", "published", "hidden"] as const).map((s) => (
              <Link key={s} href={href({ status: s })} aria-current={status === s ? "true" : undefined} className="chip text-xs">
                {s === "all" ? "Mọi trạng thái" : STATUS_BADGE[s].label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Nguồn" className="flex flex-wrap gap-1.5">
            {(["all", "submit", "admin", "import"] as const).map((o) => (
              <Link key={o} href={href({ origin: o })} aria-current={origin === o ? "true" : undefined} className="chip text-xs">
                {o === "all" ? "Mọi nguồn" : ORIGIN_LABEL[o]}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="card overflow-hidden p-0">
        {items.length ? (
          <ul className="divide-y divide-line">
            {items.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link href={`/admin/danh-ba/${p.id}`} className="font-semibold text-foreground hover:underline">
                    {p.name}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    <span className={`badge ${STATUS_BADGE[p.status].className}`}>{STATUS_BADGE[p.status].label}</span>
                    <span className="badge badge-muted">{ORIGIN_LABEL[p.origin]}</span>
                    {p.confirmed && <span className="badge badge-ok">Đã xác nhận</span>}
                    <span>{getDirCategory(p.category)?.title}</span>
                    <span>· {[p.plz, p.city].filter(Boolean).join(" ")}</span>
                    {p.lat == null && <span className="badge badge-gold">Thiếu toạ độ</span>}
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap gap-1.5">
                  {p.status !== "published" && (
                    <form action={setProviderStatusAction.bind(null, p.id, "published")}>
                      <Button type="submit" size="sm" variant="primary">
                        <Check className="size-3.5" aria-hidden /> Duyệt / hiện
                      </Button>
                    </form>
                  )}
                  {p.status !== "hidden" && (
                    <form action={setProviderStatusAction.bind(null, p.id, "hidden")}>
                      <Button type="submit" size="sm">
                        <EyeOff className="size-3.5" aria-hidden /> Ẩn
                      </Button>
                    </form>
                  )}
                  {p.status === "published" && (
                    <Link href={providerPath(p.slug)} target="_blank" className="btn btn-sm btn-ghost">
                      Xem
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-6 text-center text-sm text-muted">Không có hồ sơ nào.</p>
        )}
        {total > items.length && <p className="border-t border-line p-3 text-center text-xs text-muted">Hiện {items.length} / {total} — lọc thêm để thu hẹp.</p>}
      </div>
    </>
  );
}

export default function AdminDanhBaPage({ searchParams }: { searchParams: SP }) {
  return (
    <Suspense fallback={<ListSkeleton rows={8} />}>
      <ProviderList searchParams={searchParams} />
    </Suspense>
  );
}
