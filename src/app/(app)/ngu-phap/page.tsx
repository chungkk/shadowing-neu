import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import GrammarCatalog from "@/components/grammar/GrammarCatalog";
import { ALL_GRAMMAR_SUMMARIES, GRAMMAR_CATEGORIES } from "@/lib/grammar";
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

const TIPS = [
  {
    title: "Nhìn màu để nhận ra Cách",
    text: "Nominativ, Akkusativ, Dativ và Genitiv luôn có màu riêng trong mọi ví dụ, nên nhìn câu là biết từ nào giữ vai trò gì.",
  },
  {
    title: "Nghe câu mẫu rồi làm bài ngay",
    text: "Bấm loa nghe từng câu, đọc to theo, rồi làm bài tập cuối bài. Đúng từ 80% thì bài tự tính là đã xong.",
  },
  {
    title: "Gặp lại trong câu thật",
    text: "Ngữ pháp nhớ lâu hơn khi nghe người Đức dùng nó. Mở một video cùng trình độ ngay sau khi học.",
  },
];

export default function GrammarIndexPage() {
  return (
    <main className="page gap-7" data-sec="de">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(GRAMMAR_JSON_LD) }} />

      <PageHeader
        sec="de"
        title="Ngữ pháp tiếng Đức"
        sub={`${ALL_GRAMMAR_SUMMARIES.length} bài từ A1 đến B2, giải thích bằng tiếng Việt. Học theo thứ tự hoặc mở thẳng bài bạn cần.`}
      />

      <GrammarCatalog categories={GRAMMAR_CATEGORIES} lessons={ALL_GRAMMAR_SUMMARIES} />

      <section aria-labelledby="grammar-guide-title" className="flex flex-col gap-6 pt-8 sm:pt-12">
        <h2 id="grammar-guide-title" className="section-title">
          Học sao cho khỏi quá tải
        </h2>
        <ol className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
          {TIPS.map((tip) => (
            <li key={tip.title} className="flex flex-col gap-1.5">
              <h3 className="text-base font-bold text-foreground">{tip.title}</h3>
              <p className="text-sm leading-relaxed text-muted">{tip.text}</p>
            </li>
          ))}
        </ol>
        <p className="text-sm text-muted">
          Học xong một bài, nghe lại trong{" "}
          <Link href="/tieng-duc" className="font-semibold text-accent-text underline-offset-4 hover:underline">
            video tiếng Đức
          </Link>{" "}
          hoặc học thêm từ ở{" "}
          <Link href="/vocab" className="font-semibold text-accent-text underline-offset-4 hover:underline">
            kho từ vựng
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
