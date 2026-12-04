import { renderOgImage } from "@/lib/company/ogImage";
import { getCamNangArticle, getCamNangCategory, listCamNangSummaries } from "@/lib/cam-nang";

export function generateStaticParams() {
  return listCamNangSummaries().map((a) => ({ slug: a.id }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getCamNangArticle(slug);

  if (!article) {
    return renderOgImage({
      eyebrow: "Cư trú · Học nghề · Lao động · Y tế · Luật Đức",
      title: "Cẩm nang cuộc sống tại Đức",
      subtitle: "Hướng dẫn thủ tục tại Đức bằng tiếng Việt kèm trích dẫn nguyên văn điều luật gốc và từ vựng hành chính.",
      accent: "#15803d",
    });
  }

  const cat = getCamNangCategory(article.category);
  const withLaw = [cat?.title, article.laws[0]].filter(Boolean).join(" · ");
  const eyebrow = withLaw.length <= 46 ? withLaw : (cat?.title ?? "Cẩm nang luật gốc tại Đức");

  return renderOgImage({
    eyebrow,
    title: article.seoTitle || article.title,
    subtitle: article.seoDescription,
    accent: "#15803d",
  });
}
