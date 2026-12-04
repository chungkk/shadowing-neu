import { Suspense } from "react";
import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { ListSkeleton } from "@/components/Skeleton";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import PaperworkAssistant from "@/components/cam-nang/PaperworkAssistant";
import { CAM_NANG_OG_IMAGE, listCamNangSummaries } from "@/lib/cam-nang";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";

export const metadata: Metadata = pageMeta({
  title: "Trợ lý AI: giải thích thư cơ quan Đức, viết thư tiếng Đức",
  description:
    "Chụp ảnh, tải PDF hoặc dán thư của Ausländerbehörde, Finanzamt, Jobcenter, chủ nhà… để AI giải thích bằng tiếng Việt: ai gửi, hạn bao giờ, cần nộp gì. Viết thư tiếng Đức từ mô tả tiếng Việt, hoặc hỏi về thủ tục.",
  path: "/cam-nang/tro-ly",
  image: CAM_NANG_OG_IMAGE,
});

export default function CamNangAssistantPage() {
  return (
    <main className="page gap-7" data-sec="de">
      <PageHeader
        sec="de"
        icon={Sparkles}
        title="Trợ lý giấy tờ AI"
        sub="Nhận thư tiếng Đức mà chưa hiểu? Chụp ảnh, tải PDF hoặc dán chữ để biết ai gửi, hạn đến bao giờ và cần chuẩn bị gì; lưu hạn vào Nhắc hạn chỉ với một nút. Cần gửi thư ngắn? Viết bằng tiếng Việt, AI soạn thư tiếng Đức kèm bản dịch."
        meta={
          <span className="badge border border-line bg-sidebar font-semibold text-foreground">Miễn phí · cần đăng nhập</span>
        }
      >
        <CamNangSubnav active="assistant" guideCount={listCamNangSummaries().length} templateCount={MAU_THU_COUNT} />
      </PageHeader>

      <Suspense fallback={<ListSkeleton rows={5} />}>
        <PaperworkAssistant />
      </Suspense>
    </main>
  );
}
