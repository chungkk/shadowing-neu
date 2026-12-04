import { Suspense } from "react";
import Link from "next/link";
import { Check, X } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { adminDirCounts, adminListReviews, providerPath, type ReviewStatus } from "@/lib/danh-ba";
import { ListSkeleton } from "@/components/Skeleton";
import Stars from "@/components/danh-ba/Stars";
import { Button } from "@/components/ui/Button";
import AdminPageHeader from "../../_components/AdminPageHeader";
import DeleteButton from "../../DeleteButton";
import { deleteReviewAdminAction, setReviewStatusAction } from "../actions";
import { DirTabs } from "../_parts";

const LABEL: Record<ReviewStatus, { label: string; className: string }> = {
  pending: { label: "Chờ duyệt", className: "badge-coral" },
  published: { label: "Đang hiện", className: "badge-ok" },
  rejected: { label: "Từ chối", className: "badge-muted" },
};

async function Reviews({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (["pending", "published", "rejected", "all"].includes(sp.status ?? "") ? sp.status : "pending") as ReviewStatus | "all";
  const items = adminListReviews(status);
  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Danh bạ", href: "/admin/danh-ba" }, { label: "Đánh giá" }]}
        title="Kiểm duyệt đánh giá"
        count={items.length}
        description="Duyệt nếu là trải nghiệm thật, không xúc phạm, không lộ thông tin cá nhân / sức khỏe của người khác, không phải quảng cáo hay đánh giá giả."
      />
      <DirTabs active="reviews" counts={adminDirCounts()} />
      <nav aria-label="Trạng thái" className="flex flex-wrap gap-1.5">
        {(["pending", "published", "rejected", "all"] as const).map((s) => (
          <Link key={s} href={`/admin/danh-ba/danh-gia?status=${s}`} aria-current={status === s ? "true" : undefined} className="chip text-xs">
            {s === "all" ? "Tất cả" : LABEL[s].label}
          </Link>
        ))}
      </nav>
      <div className="card overflow-hidden p-0">
        {items.length ? (
          <ul className="divide-y divide-line">
            {items.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className={`badge ${LABEL[r.status].className}`}>{LABEL[r.status].label}</span>
                  <Stars value={r.rating} size="sm" />
                  <Link href={`/admin/users/${r.userId}`} className="font-semibold text-foreground hover:underline">
                    {r.userName}
                  </Link>
                  <span>về</span>
                  <Link href={providerPath(r.providerSlug)} target="_blank" className="font-semibold text-link hover:underline">
                    {r.providerName}
                  </Link>
                  <span>· {r.createdAt}</span>
                </div>
                <p className="text-sm whitespace-pre-line text-foreground">{r.text}</p>
                <div className="flex flex-wrap gap-1.5">
                  {r.status !== "published" && (
                    <form action={setReviewStatusAction.bind(null, r.id, "published")}>
                      <Button type="submit" size="sm" variant="primary">
                        <Check className="size-3.5" aria-hidden /> Duyệt
                      </Button>
                    </form>
                  )}
                  {r.status !== "rejected" && (
                    <form action={setReviewStatusAction.bind(null, r.id, "rejected")}>
                      <Button type="submit" size="sm">
                        <X className="size-3.5" aria-hidden /> Từ chối
                      </Button>
                    </form>
                  )}
                  <DeleteButton action={deleteReviewAdminAction.bind(null, r.id)} confirmText="Xóa hẳn đánh giá này?" />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-6 text-center text-sm text-muted">Không có đánh giá nào.</p>
        )}
      </div>
    </>
  );
}

export default function AdminReviewsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  return (
    <Suspense fallback={<ListSkeleton rows={6} />}>
      <Reviews searchParams={searchParams} />
    </Suspense>
  );
}
