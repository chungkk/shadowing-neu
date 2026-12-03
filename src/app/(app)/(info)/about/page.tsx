import type { Metadata } from 'next';
import HomeContent from '@/components/company/HomeContent';
import { SITE } from '@/lib/company/site';
import { pageMetadata } from '@/lib/company/seo';
import { productAppNode, productJsonLdId, withFileOgImage } from '@/lib/company/productSeo';
import { ORGANIZATION_ID, WEBSITE_ID, serializeJsonLd } from '@/lib/seo';

const TITLE = 'Giới thiệu HalloVN – Nền tảng học miễn phí cho người Việt tại Đức';
const DESCRIPTION =
  'HalloVN là nền tảng học miễn phí cho người Việt tại Đức: luyện nghe nói tiếng Đức qua video thật, ngữ pháp A1–B2, từ vựng Goethe, lý thuyết lái xe và Leben in Deutschland bằng tiếng Việt.';

// Ảnh OG: src/app/(app)/(info)/about/opengraph-image.tsx
export const metadata: Metadata = withFileOgImage(
  pageMetadata({
    title: TITLE,
    description: DESCRIPTION,
    path: '/about',
    absolute: true,
  }),
);

export default function AboutPage() {
  // Organization + WebSite đã chèn ở layout (src/lib/seo.ts); ở đây là trang giới thiệu + nền tảng học, tham chiếu theo @id
  const url = `${SITE.url}/about`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        '@id': `${url}#webpage`,
        url,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: 'vi',
        isPartOf: { '@id': WEBSITE_ID },
        about: { '@id': ORGANIZATION_ID },
        mainEntity: { '@id': productJsonLdId('shadowing') },
      },
      productAppNode('shadowing'),
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }} />
      <HomeContent />
    </>
  );
}
