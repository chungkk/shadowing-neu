import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { adminDirCounts } from "@/lib/danh-ba";
import { ListSkeleton } from "@/components/Skeleton";
import AdminPageHeader from "../../_components/AdminPageHeader";
import SectionCard from "../../_components/SectionCard";
import { DirTabs } from "../_parts";
import ImportForm from "./ImportForm";

const EXAMPLE = `{
  "source": { "name": "OpenStreetMap", "url": "https://www.openstreetmap.org/copyright", "license": "ODbL 1.0" },
  "items": [
    { "sourceRef": "node/123", "sourceUrl": "https://www.openstreetmap.org/node/123",
      "name": "Chùa Linh Thứu", "category": "hoi-doan-chua",
      "street": "…", "plz": "13597", "city": "Berlin", "lat": 52.53, "lon": 13.21,
      "phone": "…", "website": "…", "description": "" }
  ]
}`;

async function Body() {
  await requireAdmin();
  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Danh bạ", href: "/admin/danh-ba" }, { label: "Nhập dữ liệu" }]}
        title="Nhập dữ liệu thu thập"
        description="Nhập file JSON do script trong scripts/danh-ba/ tạo ra. Nhập lại cùng nguồn sẽ cập nhật theo sourceRef, không tạo trùng; hồ sơ chủ đã xác nhận được giữ nguyên."
      />
      <DirTabs active="import" counts={adminDirCounts()} />
      <SectionCard title="Tải file lên">
        <ImportForm />
      </SectionCard>
      <SectionCard title="Định dạng file" description="Chỉ nhập dữ liệu có giấy phép cho phép dùng lại (VD OpenStreetMap ODbL — phải ghi nguồn). Không chép từ danh bạ / trang web của người khác.">
        <pre className="overflow-x-auto rounded-md bg-card-2 p-3 font-mono text-xs leading-relaxed">{EXAMPLE}</pre>
      </SectionCard>
    </>
  );
}

export default function AdminImportPage() {
  return (
    <Suspense fallback={<ListSkeleton rows={4} />}>
      <Body />
    </Suspense>
  );
}
