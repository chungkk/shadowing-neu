import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import GrammarCatalog from "@/components/grammar/GrammarCatalog";
import { ROADMAP_ORDER } from "@/content/grammar/roadmap";
import { ALL_GRAMMAR_SUMMARIES, GRAMMAR_CATEGORIES } from "@/lib/grammar";
import { pageMeta } from "@/lib/page-meta";
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "Ngữ pháp tiếng Đức A1–B2: 58 bài bằng tiếng Việt",
  description:
    "58 bài ngữ pháp tiếng Đức từ A1 đến B2 giải thích bằng tiếng Việt: 4 Cách, mạo từ, động từ, các thì, giới từ, trật tự câu. Có phát âm và bài tập. Miễn phí.",
  path: "/ngu-phap",
});

// Cùng thứ tự với danh sách mặc định trên trang (lộ trình A1 → B2)
const LESSONS_IN_ORDER = [...ALL_GRAMMAR_SUMMARIES].sort((a, b) => ROADMAP_ORDER.indexOf(a.slug) - ROADMAP_ORDER.indexOf(b.slug));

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
        itemListElement: LESSONS_IN_ORDER.map((l, i) => ({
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
        title="Ngữ pháp tiếng Đức A1–B2"
        sub={`${ALL_GRAMMAR_SUMMARIES.length} bài giải thích bằng tiếng Việt, có bài tập.`}
      />

      <GrammarCatalog categories={GRAMMAR_CATEGORIES} lessons={ALL_GRAMMAR_SUMMARIES} />

        <p className="text-sm text-muted">
          Luyện thêm với{" "}
          <Link href="/tieng-duc" className="font-semibold text-accent-text underline-offset-4 hover:underline">
            video tiếng Đức
          </Link>{" "}
          và{" "}
          <Link href="/vocab" className="font-semibold text-accent-text underline-offset-4 hover:underline">
            kho từ vựng
          </Link>
          .
        </p>
    </main>
  );
}
