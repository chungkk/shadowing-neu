import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { BadgeCheck, ChevronLeft, Eye, MousePointerClick, Pencil, Plus, Store } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import { getCurrentUser } from "@/lib/auth";
import { danhBaPath, getDirCategory, listOwnedProviders, ownerPath, providerPath, providerStats } from "@/lib/danh-ba";

export const metadata: Metadata = { title: "Hồ sơ của tôi – Danh bạ", robots: { index: false, follow: false } };

const STATUS: Record<string, { label: string; className: string }> = {
  published: { label: "Đang hiện", className: "badge-ok" },
  pending: { label: "Chờ duyệt", className: "badge-gold" },
  hidden: { label: "Đã ẩn", className: "badge-muted" },
};

async function Owned() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(ownerPath())}`);
  const items = listOwnedProviders(user.id);

  if (!items.length)
    return (
      <section className="card flex max-w-2xl flex-col gap-3 p-5 text-sm leading-relaxed sm:p-6">
        <p className="font-semibold text-foreground">Tài khoản này chưa quản lý hồ sơ nào.</p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-muted">
          <li>
            Chưa có hồ sơ? <Link href={`${danhBaPath}/dang-ky`} className="font-semibold text-link hover:underline">Đăng hồ sơ miễn phí</Link> khi đang đăng nhập — hồ sơ sẽ tự gắn với tài khoản này.
          </li>
          <li>
            Hồ sơ của bạn đã có trong danh bạ? Mở trang hồ sơ, chọn “Sửa, nhận quản lý…” → “Đây là hồ sơ của tôi”. Sau khi xác minh, hồ sơ sẽ hiện ở đây.
          </li>
        </ul>
      </section>
    );

  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {items.map((p) => {
        const st = providerStats(p.id);
        const max = Math.max(1, ...st.days.map((d) => d.views));
        return (
          <li key={p.id} className="card flex flex-col gap-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className={`badge ${STATUS[p.status].className}`}>{STATUS[p.status].label}</span>
              {p.verified && (
                <span className="badge badge-gold">
                  <BadgeCheck className="size-3" aria-hidden /> Đã xác minh
                </span>
              )}
              <span className="text-muted">{getDirCategory(p.category)?.title}</span>
            </div>
            <h2 className="text-lg leading-tight font-bold text-foreground">{p.name}</h2>
            <div className="flex flex-wrap gap-4 text-sm tabular-nums">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="size-4 text-muted" aria-hidden /> <b>{st.views30}</b> lượt xem
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MousePointerClick className="size-4 text-muted" aria-hidden /> <b>{st.contacts30}</b> lượt bấm liên hệ
              </span>
              <span className="text-xs text-muted">30 ngày qua</span>
            </div>
            <div className="flex h-12 items-end gap-0.5" role="img" aria-label={`Lượt xem 30 ngày qua: tổng ${st.views30}`}>
              {st.days.map((d) => (
                <span
                  key={d.day}
                  title={`${d.day}: ${d.views} lượt xem, ${d.contacts} lượt liên hệ`}
                  className="flex-1 rounded-t-sm bg-accent/70"
                  style={{ height: `${Math.max(4, (d.views / max) * 100)}%`, opacity: d.views ? 1 : 0.25 }}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={ownerPath(p.id)} className="btn btn-primary btn-sm">
                <Pencil className="size-3.5" aria-hidden /> Sửa hồ sơ, ảnh, giờ mở cửa
              </Link>
              {p.status === "published" && (
                <Link href={providerPath(p.slug)} className="btn btn-sm">
                  Xem trang
                </Link>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function OwnerPage() {
  return (
    <main className="page gap-6 md:gap-8" data-sec="de">
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href={danhBaPath} className="inline-flex items-center gap-1 font-semibold hover:text-foreground hover:underline">
          <ChevronLeft className="size-3.5" aria-hidden /> Danh bạ
        </Link>
      </nav>
      <PageHeader
        sec="de"
        icon={Store}
        title="Hồ sơ của tôi"
        sub="Tự cập nhật thông tin, giờ mở cửa, logo, ảnh và bản tiếng Đức; xem số người đã xem và bấm liên hệ. Hoàn toàn miễn phí."
      />
      <Suspense fallback={<ListSkeleton rows={4} />}>
        <Owned />
      </Suspense>
      <p className="text-sm">
        <Link href={`${danhBaPath}/dang-ky`} className="inline-flex items-center gap-1 font-semibold text-link hover:underline">
          <Plus className="size-4" aria-hidden /> Đăng thêm hồ sơ
        </Link>
      </p>
    </main>
  );
}
