import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/company/seo';
import { WebsitePrivacy } from '@/components/company/ProductLegal';

export const metadata: Metadata = pageMetadata({
    title: 'Chính sách bảo mật',
    description:
        'Chính sách bảo mật của HalloVN (hallovn.de): dữ liệu tài khoản, tiến độ học, micro, dịch vụ AI, Google AdSense, cookie và quyền của bạn theo GDPR (DSGVO).',
    path: '/privacy',
});

export default function PrivacyPage() {
    return <WebsitePrivacy />;
}
