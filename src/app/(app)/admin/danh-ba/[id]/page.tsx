import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getProvider, ownerName, providerPath, providerStats } from "@/lib/danh-ba";
import ImageManager from "@/components/danh-ba/ImageManager";
import { Button } from "@/components/ui/Button";
import { ListSkeleton } from "@/components/Skeleton";
import AdminPageHeader from "../../_components/AdminPageHeader";
import SectionCard from "../../_components/SectionCard";
import DeleteButton from "../../DeleteButton";
import { deleteProviderAction, removeOwnerAction } from "../actions";
import ProviderForm from "../ProviderForm";
import { ORIGIN_LABEL, STATUS_BADGE } from "../_parts";

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "moi";
  const p = isNew ? null : getProvider(Number(id));
  if (!isNew && !p) notFound();
  const owner = p?.ownerUserId ? ownerName(p.ownerUserId) : null;
  const stats = p ? providerStats(p.id) : null;

  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Danh bạ", href: "/admin/danh-ba" }, { label: p ? p.name : "Thêm hồ sơ" }]}
        title={p ? p.name : "Thêm hồ sơ"}
        actions={
          p?.status === "published" ? (
            <Link href={providerPath(p.slug)} target="_blank" className="btn btn-sm">
              Xem trang <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          ) : undefined
        }
      />
      {p && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <span className={`badge ${STATUS_BADGE[p.status].className}`}>{STATUS_BADGE[p.status].label}</span>
          <span className="badge badge-muted">{ORIGIN_LABEL[p.origin]}</span>
          {p.sourceName && (
            <span>
              Nguồn: {p.sourceUrl ? <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">{p.sourceName}</a> : p.sourceName}
              {p.sourceLicense && ` (${p.sourceLicense})`} · mã {p.sourceRef}
            </span>
          )}
          {p.submitterEmail && (
            <span>
              · Người gửi: <a href={`mailto:${p.submitterEmail}`} className="text-link hover:underline">{p.submitterEmail}</a>
            </span>
          )}
          <span>· Tạo {p.createdAt} · Sửa {p.updatedAt}</span>
        </div>
      )}
      {p && (
        <SectionCard
          title="Chủ hồ sơ & thống kê"
          description="Chủ hồ sơ tự sửa được thông tin, ảnh, giờ mở cửa ở /cam-nang/danh-ba/quan-ly. Giao quyền từ trang Yêu cầu (loại “Đây là hồ sơ của tôi”)."
        >
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {owner ? (
              <>
                <span>
                  Quản lý bởi{" "}
                  <Link href={`/admin/users/${p.ownerUserId}`} className="font-semibold text-link hover:underline">
                    {owner.name}
                  </Link>{" "}
                  <span className="text-muted">({owner.email})</span>
                </span>
                <form action={removeOwnerAction.bind(null, p.id)}>
                  <Button type="submit" size="sm" variant="ghost">
                    Thu hồi quyền
                  </Button>
                </form>
              </>
            ) : (
              <span className="text-muted">Chưa có tài khoản nào quản lý hồ sơ này.</span>
            )}
            {stats && (
              <span className="text-muted tabular-nums">
                · 30 ngày: {stats.views30} lượt xem, {stats.contacts30} lượt bấm liên hệ (tổng {stats.viewsAll} / {stats.contactsAll})
              </span>
            )}
          </div>
        </SectionCard>
      )}
      <SectionCard title="Thông tin hồ sơ">
        <ProviderForm p={p} />
      </SectionCard>
      {p && (
        <SectionCard title="Logo & ảnh">
          <ImageManager id={p.id} logoAt={p.logoAt} photos={p.photos} />
        </SectionCard>
      )}
      {p && (
        <SectionCard title="Xóa hồ sơ" description="Xóa hẳn hồ sơ cùng đánh giá và lượt lưu (dùng cho yêu cầu xóa theo DSGVO). Muốn tạm gỡ thì chọn trạng thái “Đã ẩn”.">
          <DeleteButton action={deleteProviderAction.bind(null, p.id)} confirmText={`Xóa hẳn hồ sơ “${p.name}”?`} />
        </SectionCard>
      )}
    </>
  );
}

export default function AdminProviderPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<ListSkeleton rows={6} />}>
      <Editor params={params} />
    </Suspense>
  );
}
