import type { Metadata } from "next";
import { LocaleMain, LocaleProvider } from "@/components/company/LocaleContext";
import InfoSubnav from "@/components/company/InfoSubnav";
import { SITE } from "@/lib/company/site";
import { OG_LOCALE } from "@/lib/company/seo";

// Các trang thông tin chung của hallovn.de (giới thiệu, hỗ trợ, pháp lý) — tiếng Việt mặc định đồng bộ toàn site, đổi được sang DE/EN.
// Layout lồng trong khung app (src/app/(app)/layout.tsx): header, thanh bên, SiteFooter, giao diện sáng/tối và
// JSON-LD Organization + WebSite đều lấy từ root layout, ở đây chỉ thêm bộ chọn ngôn ngữ và metadata.
// Trang con tự khai báo openGraph đầy đủ (src/lib/company/seo.ts → pageMetadata) vì Next chỉ gộp metadata nông.

const SITE_TITLE = "HalloVN – Nền tảng học tiếng Đức, lái xe & Leben in Deutschland";
const SITE_DESC =
  "Nền tảng học miễn phí cho người Việt tại Đức: luyện nghe nói tiếng Đức qua video thật, ngữ pháp A1–B2, từ vựng Goethe, lý thuyết lái xe và Leben in Deutschland.";

export const metadata: Metadata = {
  title: { default: SITE_TITLE, template: "%s | HalloVN" },
  description: SITE_DESC,
  keywords: ["HalloVN", "học tiếng Đức", "ngữ pháp tiếng Đức", "lý thuyết lái xe Đức", "Leben in Deutschland", "người Việt tại Đức"],
  openGraph: {
    type: "website",
    url: SITE.url,
    siteName: SITE.fullName,
    title: SITE_TITLE,
    description: SITE_DESC,
    ...OG_LOCALE,
  },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESC },
};

export default function InfoLayout({ children }: { children: React.ReactNode }) {
  return (
    <LocaleProvider>
      <InfoSubnav />
      {/* info-page: phạm vi CSS của các trang thông tin → styles/pages/info.css */}
      <LocaleMain className="info-page flex-1">{children}</LocaleMain>
    </LocaleProvider>
  );
}
