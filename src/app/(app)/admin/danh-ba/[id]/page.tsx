import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getProvider, providerPath } from "@/lib/danh-ba";
import { ListSkeleton } from "@/components/Skeleton";
import AdminPageHeader from "../../_components/AdminPageHeader";
import SectionCard from "../../_components/SectionCard";
import DeleteButton from "../../DeleteButton";
import { deleteProviderAction } from "../actions";
import ProviderForm from "../ProviderForm";
import { ORIGIN_LABEL, STATUS_BADGE } from "../_parts";

async function Editor({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "moi";
  const p = isNew ? null : getProvider(Number(id));
  if (!isNew && !p) notFound();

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
      <SectionCard title="Thông tin hồ sơ">
        <ProviderForm p={p} />
      </SectionCard>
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
