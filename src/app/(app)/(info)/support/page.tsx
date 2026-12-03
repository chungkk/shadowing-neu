import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/company/seo';
import { SupportHub } from '@/components/company/ProductLegal';

export const metadata: Metadata = pageMetadata({
    title: 'Trung tâm hỗ trợ – Giải đáp & Liên hệ',
    description:
        'Trợ giúp sử dụng HalloVN: tài khoản, học tiếng Đức qua video, ngữ pháp A1–B2, sổ từ vựng, ôn lý thuyết lái xe và Leben in Deutschland. Liên hệ qua biểu mẫu hoặc email.',
    path: '/support',
});

export default function SupportPage() {
    return <SupportHub />;
}
