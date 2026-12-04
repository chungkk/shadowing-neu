import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BellRing, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import DeadlineReminders from "@/components/cam-nang/DeadlineReminders";
import { CAM_NANG_OG_IMAGE, listCamNangSummaries } from "@/lib/cam-nang";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Nhắc hạn giấy tờ: thẻ cư trú, hộ chiếu tại Đức",
  description:
    "Lưu ngày hết hạn thẻ cư trú, hộ chiếu, visa, Fiktionsbescheinigung và hợp đồng; xem còn bao nhiêu ngày và thêm lời nhắc vào lịch điện thoại. Miễn phí, không cần tài khoản.",
  path: "/cam-nang/nhac-han",
  image: CAM_NANG_OG_IMAGE,
});

export default function CamNangRemindersPage() {
  const url = `${SITE_URL}/cam-nang/nhac-han`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebApplication",
        name: "Nhắc hạn giấy tờ tại Đức – HalloVN",
        description:
          "Công cụ theo dõi hạn thẻ cư trú, hộ chiếu, visa, Fiktionsbescheinigung và hợp đồng tại Đức, xuất lời nhắc lịch miễn phí ngay trên trình duyệt.",
        url,
        inLanguage: ["vi", "de"],
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "All",
        offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Cẩm nang tại Đức", item: `${SITE_URL}/cam-nang` },
          { "@type": "ListItem", position: 3, name: "Nhắc hạn giấy tờ", item: url },
        ],
      },
    ],
  };

  return (
    <main className="page gap-7" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <PageHeader
        sec="de"
        icon={BellRing}
        title="Nhắc hạn giấy tờ"
        sub="Ghi ngày hết hạn của thẻ cư trú, hộ chiếu và các hợp đồng. HalloVN tính số ngày còn lại và tạo lời nhắc cho lịch trên điện thoại hoặc máy tính (Google Calendar, Apple Lịch, Outlook)."
      >
        <CamNangSubnav active="reminders" guideCount={listCamNangSummaries().length} templateCount={MAU_THU_COUNT} />
      </PageHeader>

      <DeadlineReminders />

      <section aria-labelledby="rem-privacy" className="card flex flex-col gap-3 p-5 sm:p-6">
        <h2 id="rem-privacy" className="section-title flex items-center gap-2 text-base">
          <ShieldCheck className="size-5 text-accent-text" aria-hidden />
          Dữ liệu nằm trên máy của bạn
        </h2>
        <p className="text-sm leading-relaxed text-muted">
          Danh sách chỉ lưu trong trình duyệt này, không gửi lên máy chủ HalloVN. Đổi máy hoặc xoá dữ liệu trình duyệt thì danh sách mất, nên hãy bấm <b>Thêm vào lịch</b> để lời nhắc nằm trong lịch của bạn. File lịch có hai lời nhắc: trước hạn theo số ngày bạn chọn và một ngày trước khi hết hạn.
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-3.5 text-xs font-bold">
          <Link href="/cam-nang/fristen-uebersicht" className="inline-flex items-center gap-1 text-link hover:underline">
            Bảng tổng hợp các thời hạn quan trọng tại Đức <ArrowRight className="size-3.5" aria-hidden />
          </Link>
          <Link href="/cam-nang/tro-ly" className="inline-flex items-center gap-1 text-link hover:underline">
            Quét thư cơ quan Đức bằng AI để lưu hạn tự động <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
