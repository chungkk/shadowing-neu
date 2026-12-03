import { renderOgImage } from "@/lib/company/ogImage";

// Ảnh chia sẻ riêng (1200×630) cho chuyên mục Cẩm nang tại Đức (/cam-nang, /cam-nang/chu-de/* và /cam-nang/*)
export function GET() {
  return renderOgImage({
    eyebrow: "Cư trú · Học nghề · Lao động · Y tế · Luật Đức",
    title: "Cẩm nang cuộc sống tại Đức",
    subtitle: "Hướng dẫn thủ tục tại Đức bằng tiếng Việt kèm trích dẫn nguyên văn điều luật gốc và từ vựng hành chính.",
    accent: "#15803d",
  });
}
