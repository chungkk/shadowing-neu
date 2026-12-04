import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { notFound, redirect } from "next/navigation";
import { BadgeCheck, ChevronLeft, ExternalLink } from "lucide-react";
import { ListSkeleton } from "@/components/Skeleton";
import ImageManager from "@/components/danh-ba/ImageManager";
import OwnerProviderForm from "@/components/danh-ba/OwnerProviderForm";
import RequestForm from "@/components/danh-ba/RequestForm";
import { getCurrentUser } from "@/lib/auth";
import { getProvider, ownerPath, providerPath } from "@/lib/danh-ba";

export const metadata: Metadata = { title: "Sửa hồ sơ – Danh bạ", robots: { index: false, follow: false } };

type PageProps = { params: Promise<{ id: string }> };

async function Editor({ params }: PageProps) {
  await connection();
  const id = Number((await params).id);
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(ownerPath(id))}`);
  const p = Number.isInteger(id) ? getProvider(id) : null;
  if (!p || (p.ownerUserId !== user.id && user.role !== "admin")) notFound();

  return (
    <>
      <header className="flex flex-col gap-2 border-b border-line pb-4">
        <h1 className="text-2xl leading-tight font-extrabold text-foreground">{p.name}</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {p.status === "published" ? (
            <Link href={providerPath(p.slug)} target="_blank" className="inline-flex items-center gap-1 font-semibold text-link hover:underline">
              Xem trang hồ sơ <ExternalLink className="size-3.5" aria-hidden />
            </Link>
          ) : (
            <span className="badge badge-gold">{p.status === "pending" ? "Đang chờ duyệt — bạn vẫn sửa được" : "Hồ sơ đang ẩn"}</span>
          )}
          {p.verified && (
            <span className="badge badge-gold">
              <BadgeCheck className="size-3" aria-hidden /> Đã xác minh giấy tờ
            </span>
          )}
        </div>
      </header>

      <section className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="section-title text-base">Thông tin hồ sơ</h2>
        <OwnerProviderForm p={p} />
      </section>

      <section className="card flex flex-col gap-4 p-5 sm:p-6">
        <h2 className="section-title text-base">Logo & ảnh</h2>
        <ImageManager id={p.id} logoAt={p.logoAt} photos={p.photos} />
      </section>

      {!p.verified && (
        <details className="card p-5 sm:p-6">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-semibold text-foreground">
            <BadgeCheck className="size-4 text-muted" aria-hidden /> Xin huy hiệu “Đã xác minh”
          </summary>
          <p className="pt-3 pb-4 text-sm leading-relaxed text-muted">
            Huy hiệu cho người xem biết HalloVN đã kiểm tra giấy tờ hoạt động của bạn (đăng ký kinh doanh, giấy phép hành nghề, thẻ hội viên phòng luật sư / thuế…).
            Hồ sơ đã xác minh được xếp trước trong kết quả tìm kiếm. Miễn phí.
          </p>
          <RequestForm providerId={p.id} defaultKind="verify" kinds={["verify"]} user={{ name: user.name, email: user.email }} />
        </details>
      )}

      <details className="card p-5 text-sm sm:p-6">
        <summary className="cursor-pointer list-none font-semibold text-foreground">Gỡ hồ sơ khỏi danh bạ</summary>
        <div className="pt-4">
          <RequestForm providerId={p.id} defaultKind="remove" kinds={["remove"]} user={{ name: user.name, email: user.email }} />
        </div>
      </details>
    </>
  );
}

export default function OwnerEditPage(props: PageProps) {
  return (
    <main className="page max-w-4xl gap-6 md:gap-8" data-sec="de">
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href={ownerPath()} className="inline-flex items-center gap-1 font-semibold hover:text-foreground hover:underline">
          <ChevronLeft className="size-3.5" aria-hidden /> Hồ sơ của tôi
        </Link>
      </nav>
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <Editor {...props} />
      </Suspense>
    </main>
  );
}
