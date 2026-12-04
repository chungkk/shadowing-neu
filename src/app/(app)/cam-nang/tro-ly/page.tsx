import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CamNangSubnav from "@/components/cam-nang/CamNangSubnav";
import PaperworkAssistant from "@/components/cam-nang/PaperworkAssistant";
import { CAM_NANG_OG_IMAGE, listCamNangSummaries } from "@/lib/cam-nang";
import { MAU_THU_COUNT } from "@/lib/mau-thu";
import { pageMeta } from "@/lib/page-meta";

export const metadata: Metadata = pageMeta({
  title: "Trợ lý AI giải thích thư cơ quan Đức bằng tiếng Việt",
  description:
    "Dán thư của Ausländerbehörde, Finanzamt, Jobcenter, chủ nhà… để AI tóm tắt bằng tiếng Việt: ai gửi, hạn bao giờ, cần làm gì. Hoặc hỏi về thủ tục, câu trả lời dựa trên cẩm nang HalloVN.",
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
        sub="Nhận thư tiếng Đức mà chưa hiểu? Dán vào đây để biết ai gửi, hạn đến bao giờ và bạn cần làm gì. Hoặc hỏi về thủ tục; câu trả lời dựa trên các bài cẩm nang đã đối chiếu luật gốc."
        meta={
          <span className="badge border border-line bg-sidebar font-semibold text-foreground">Miễn phí · cần đăng nhập</span>
        }
      >
        <CamNangSubnav active="assistant" guideCount={listCamNangSummaries().length} templateCount={MAU_THU_COUNT} />
      </PageHeader>

      <PaperworkAssistant />
    </main>
  );
}
