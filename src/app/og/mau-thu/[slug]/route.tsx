import { renderOgImage } from "@/lib/company/ogImage";
import { getLetterTemplateMeta, listLetterTemplateSlugs } from "@/lib/mau-thu";

export function generateStaticParams() {
  return listLetterTemplateSlugs().map((slug) => ({ slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tpl = getLetterTemplateMeta(slug);

  if (!tpl) {
    return renderOgImage({
      eyebrow: "Mẫu thư chuẩn DIN 5008 · Hướng dẫn tờ khai",
      title: "Mẫu thư tiếng Đức & Tờ khai",
      subtitle: "Điền thông tin bằng tiếng Việt, xuất thư tiếng Đức chuẩn DIN 5008 hoặc email miễn phí.",
      accent: "#15803d",
    });
  }

  const baseEyebrow =
    tpl.format === "form-guide"
      ? "Hướng dẫn tờ khai tại Đức"
      : tpl.format === "email"
        ? "Mẫu E-Mail tiếng Đức"
        : "Mẫu thư chuẩn DIN 5008";
  const withLaw = tpl.laws[0] ? `${baseEyebrow} · ${tpl.laws[0]}` : baseEyebrow;
  const eyebrow = withLaw.length <= 46 ? withLaw : baseEyebrow;

  return renderOgImage({
    eyebrow,
    title: tpl.title,
    subtitle: tpl.seoDescription,
    accent: "#15803d",
  });
}
