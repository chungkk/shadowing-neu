import { renderOgImage } from "@/lib/company/ogImage";

// Ảnh chia sẻ mặc định (tiếng Việt) cho các trang học dùng pageMeta() mà không có ảnh riêng. Đường dẫn cố định:
// opengraph-image.tsx của layout không được kế thừa khi trang con tự ghi openGraph, và URL của nó có mã băm.
export function GET() {
  return renderOgImage({
    eyebrow: "Tiếng Đức · Lái xe · Leben in Deutschland",
    title: "Học tiếng Đức cho người Việt",
    subtitle: "Video thật, lý thuyết lái xe và Leben in Deutschland có bản dịch tiếng Việt. Miễn phí.",
    accent: "#15803d",
  });
}
