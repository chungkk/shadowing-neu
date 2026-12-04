import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, Plus } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import SubmitProviderForm from "@/components/danh-ba/SubmitProviderForm";
import { getCurrentUser } from "@/lib/auth";
import { CAM_NANG_OG_IMAGE } from "@/lib/cam-nang";
import { danhBaPath } from "@/lib/danh-ba-types";
import { pageMeta } from "@/lib/page-meta";

export const metadata: Metadata = {
  ...pageMeta({
    title: "Đăng hồ sơ miễn phí vào Danh bạ tại Đức",
    description: "Bạn cung cấp dịch vụ bằng tiếng Việt tại Đức? Đăng hồ sơ miễn phí để người Việt ở gần tìm thấy bạn trên HalloVN.",
    path: `${danhBaPath}/dang-ky`,
    image: CAM_NANG_OG_IMAGE,
  }),
  robots: { index: false, follow: true },
};

async function Form() {
  const user = await getCurrentUser();
  return <SubmitProviderForm userEmail={user?.email ?? null} />;
}

export default function DangKyPage() {
  return (
    <main className="page gap-6 md:gap-8" data-sec="de">
      <nav aria-label="Đường dẫn" className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href={danhBaPath} className="inline-flex items-center gap-1 font-semibold hover:text-foreground hover:underline">
          <ChevronLeft className="size-3.5" aria-hidden /> Danh bạ
        </Link>
      </nav>
      <PageHeader
        sec="de"
        icon={Plus}
        title="Đăng hồ sơ miễn phí"
        sub="Dành cho doanh nghiệp, văn phòng, phòng khám, hội đoàn phục vụ khách bằng tiếng Việt tại Đức. Hồ sơ được kiểm tra trước khi hiện; bạn sửa hoặc xóa được bất kỳ lúc nào."
      />
      <section className="card max-w-3xl p-5 sm:p-6">
        <Suspense fallback={null}>
          <Form />
        </Suspense>
      </section>
    </main>
  );
}
