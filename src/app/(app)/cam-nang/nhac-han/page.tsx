import type { Metadata } from "next";
import { BellRing, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import DeadlineReminders from "@/components/cam-nang/DeadlineReminders";
import { CAM_NANG_OG_IMAGE, listCamNangSummaries } from "@/lib/cam-nang";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";

export const metadata: Metadata = pageMeta({
  title: "Nhắc hạn giấy tờ: thẻ cư trú, hộ chiếu, visa tại Đức",
  description:
    "Lưu ngày hết hạn thẻ cư trú, hộ chiếu, visa, Fiktionsbescheinigung và hợp đồng; xem còn bao nhiêu ngày và thêm lời nhắc vào lịch điện thoại. Miễn phí, không cần tài khoản.",
  path: "/cam-nang/nhac-han",
  image: CAM_NANG_OG_IMAGE,
});

export default function CamNangRemindersPage() {
  return (
    <main className="page gap-7" data-sec="de">
      <PageHeader
        sec="de"
        icon={BellRing}
        title="Nhắc hạn giấy tờ"
        sub="Ghi ngày hết hạn của thẻ cư trú, hộ chiếu và các hợp đồng. HalloVN tính số ngày còn lại và tạo lời nhắc cho lịch trên điện thoại hoặc máy tính (Google Calendar, Apple Lịch, Outlook)."
      >
        <CamNangSubnav active="reminders" guideCount={listCamNangSummaries().length} templateCount={MAU_THU_COUNT} />
      </PageHeader>

      <DeadlineReminders />

      <section aria-labelledby="rem-privacy" className="card flex flex-col gap-2 p-5 sm:p-6">
        <h2 id="rem-privacy" className="section-title flex items-center gap-2 text-base">
          <ShieldCheck className="size-5 text-accent-text" aria-hidden />
          Dữ liệu nằm trên máy của bạn
        </h2>
        <p className="text-sm leading-relaxed text-muted">
          Danh sách chỉ lưu trong trình duyệt này, không gửi lên máy chủ HalloVN. Đổi máy hoặc xoá dữ liệu trình duyệt thì danh sách mất, nên hãy bấm <b>Thêm vào lịch</b> để lời nhắc nằm trong lịch của bạn. File lịch có hai lời nhắc: trước hạn theo số ngày bạn chọn và một ngày trước khi hết hạn.
        </p>
      </section>
    </main>
  );
}
