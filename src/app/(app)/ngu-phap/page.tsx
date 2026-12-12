import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Languages } from "lucide-react";
import { ChristmasGrammarIcon as GraduationCap } from "@/components/FestiveIcons";
import PageHeader from "@/components/PageHeader";
import GrammarCatalog from "@/components/grammar/GrammarCatalog";
import { ALL_GRAMMAR_SUMMARIES, GRAMMAR_CATEGORIES } from "@/lib/grammar";
import { grammarSummaries } from "@/lib/grammar-exercises";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Ngữ pháp tiếng Đức A1–B2 – 9 chương chi tiết dễ hiểu bằng tiếng Việt",
  description:
    "Hệ thống ngữ pháp tiếng Đức từ A1 đến B2 chia thành 9 chương, 58 bài chuyên sâu: 4 Cách, mạo từ, đại từ, động từ, các thì, tính từ, giới từ, trạng từ & tiểu từ và cấu trúc câu kèm phát âm & bài tập nhanh.",
  path: "/ngu-phap",
});

const GRAMMAR_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "CollectionPage",
      name: "Ngữ pháp tiếng Đức A1–B2",
      description:
        "Trọn bộ 9 chương, 58 bài ngữ pháp tiếng Đức A1–B2 giải thích bằng tiếng Việt kèm bảng tra cứu 4 Cách, phát âm và bài tập nhanh.",
      url: `${SITE_URL}/ngu-phap`,
      inLanguage: ["vi", "de"],
      isPartOf: { "@id": WEBSITE_ID },
      publisher: { "@id": ORGANIZATION_ID },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: ALL_GRAMMAR_SUMMARIES.length,
        itemListElement: ALL_GRAMMAR_SUMMARIES.map((l, i) => ({
          "@type": "ListItem",
          position: i + 1,
          url: `${SITE_URL}/ngu-phap/${l.slug}`,
          name: l.title,
        })),
      },
    },
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Trang chủ", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Ngữ pháp tiếng Đức", item: `${SITE_URL}/ngu-phap` },
      ],
    },
  ],
};

export default function GrammarIndexPage() {
  return (
    <main className="page gap-7" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(GRAMMAR_JSON_LD) }} />

      <PageHeader
        sec="de"
        icon={GraduationCap}
        mascot
        title="Ngữ pháp tiếng Đức A1–B2"
        sub="Chắt lọc trọn bộ 9 chủ điểm cốt lõi từ căn bản đến nâng cao bằng tiếng Việt dễ hiểu — đánh màu 4 Cách, có phát âm câu ví dụ tiếng Đức, lỗi người Việt hay mắc và bài tập sau mỗi bài."
        meta={
          <>
            <span className="badge border border-line bg-sidebar font-semibold text-foreground">
              {GRAMMAR_CATEGORIES.length} chương
            </span>
            <span className="badge border border-line bg-sidebar font-semibold text-foreground">
              {ALL_GRAMMAR_SUMMARIES.length} bài học
            </span>
            <span className="badge border border-ok/25 bg-ok-soft font-semibold text-ok-text">
              Miễn phí
            </span>
          </>
        }
      />

      <GrammarCatalog categories={GRAMMAR_CATEGORIES} lessons={grammarSummaries()} />

      {/* Hướng dẫn cách học ngữ pháp hiệu quả & liên kết sang 2 trụ tiếng Đức còn lại */}
      <section aria-labelledby="grammar-guide-title" className="card flex flex-col gap-5 p-5 sm:p-6">
        <div className="flex flex-col gap-1.5">
          <h2 id="grammar-guide-title" className="section-title">
            Cách học ngữ pháp tiếng Đức không bị quá tải
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            Ngữ pháp tiếng Đức thường gây nản ở 4 Cách (Nominativ, Akkusativ, Dativ, Genitiv), trật tự động từ và bảng chia đuôi tính từ. Thay vì học thuộc bảng khô khan, bạn nên kết hợp đọc hiểu quy tắc ngắn với nghe – nói thực tế:
          </p>
        </div>

        <ol className="grid gap-4 sm:grid-cols-3">
          <li className="surface flex flex-col gap-1.5 p-4">
            <span className="font-mono text-xs font-bold text-accent-text">01 · Học theo màu 4 Cách</span>
            <h3 className="text-sm font-bold text-foreground">Nhìn câu là nhận ra chức năng</h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Mọi ví dụ trên HalloVN đều tô màu nhất quán theo 4 Cách để bạn nhận diện ngay chủ ngữ, tân ngữ trực tiếp (Akkusativ) hay gián tiếp (Dativ) thay vì đoán mò.
            </p>
          </li>
          <li className="surface flex flex-col gap-1.5 p-4">
            <span className="font-mono text-xs font-bold text-accent-text">02 · Nghe câu mẫu &amp; làm bài ngay</span>
            <h3 className="text-sm font-bold text-foreground">Biến quy tắc thành phản xạ miệng</h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Bấm nút loa nghe phát âm từng câu ví dụ (bình thường hoặc chậm) rồi đọc to theo. Sau đó làm ngay bài tập ở cuối bài để chốt những bẫy hay nhầm.
            </p>
          </li>
          <li className="surface flex flex-col gap-1.5 p-4">
            <span className="font-mono text-xs font-bold text-accent-text">03 · Gặp lại trong video &amp; từ vựng</span>
            <h3 className="text-sm font-bold text-foreground">Nhớ lâu qua ngữ cảnh thật</h3>
            <p className="text-xs leading-relaxed text-muted sm:text-sm">
              Học xong một chủ điểm (ví dụ Perfekt hay mệnh đề weil/dass), hãy mở ngay video cùng trình độ để nghe người bản xứ dùng cấu trúc đó trong hội thoại thật.
            </p>
          </li>
        </ol>

        <div className="grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
          <Link href="/tieng-duc" className="surface card-link flex items-center gap-3 p-3.5">
            <span className="icon-bubble tint-accent size-9 shrink-0">
              <Languages className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Luyện nghe nói qua video (A1–C2)</span>
              <span className="block text-xs text-muted">Shadowing &amp; chép chính tả từ hội thoại bản xứ</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
          </Link>
          <Link href="/vocab" className="surface card-link flex items-center gap-3 p-3.5">
            <span className="icon-bubble tint-sec size-9 shrink-0">
              <BookOpen className="size-4" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-foreground">Kho từ vựng Goethe &amp; SRS</span>
              <span className="block text-xs text-muted">Học danh từ kèm der/die/das, số nhiều &amp; câu ví dụ</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
          </Link>
        </div>
      </section>
    </main>
  );
}
