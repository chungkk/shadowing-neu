// Ảnh chia sẻ 1200×630 (Open Graph / Twitter), render lúc build bằng next/og.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ImageResponse } from 'next/og';

export const OG_SIZE = { width: 1200, height: 630 };
/** Cột an toàn ở giữa = ô vuông Facebook cắt làm ảnh nhỏ */
const SAFE = 630;

interface OgProps {
    eyebrow: string;
    title: string;
    /** Không vẽ lên ảnh (Facebook đã hiện og:description ngay dưới) — giữ để các trang ghi rõ ý */
    subtitle: string;
    /** Màu dải nhấn (hex) */
    accent: string;
}

export async function renderOgImage({ eyebrow, title, accent }: OgProps) {
    const mark = await readFile(path.join(process.cwd(), 'src/components/company/icon.svg'));
    const markSrc = `data:image/svg+xml;base64,${mark.toString('base64')}`;
    // Manrope tĩnh (font của web) — next/og mặc định chỉ có Geist thường, không đậm
    const font = (file: string) => readFile(path.join(process.cwd(), 'src/lib/company/og-fonts', file));
    const [l7, l8, v7, v8] = await Promise.all([
        font('manrope-latin-700-normal.woff'),
        font('manrope-latin-800-normal.woff'),
        font('manrope-vietnamese-700-normal.woff'),
        font('manrope-vietnamese-800-normal.woff'),
    ]);
    const fonts = [
        { name: 'Manrope', data: l7, weight: 700 as const },
        // Cùng tên + độ đậm thì Satori chỉ giữ 1 font → bộ chữ có dấu tiếng Việt mang tên riêng
        { name: 'ManropeVi', data: v7, weight: 700 as const },
        { name: 'Manrope', data: l8, weight: 800 as const },
        { name: 'ManropeVi', data: v8, weight: 800 as const },
    ];

    // Facebook (bình luận, Messenger) cắt ô vuông chính giữa làm ảnh nhỏ → mọi nội dung nằm gọn trong cột giữa
    // rộng SAFE px; hai dải bên chỉ là hoạ tiết, bị cắt cũng không mất gì. Mô tả (subtitle) đã có ở og:description.
    const side = (OG_SIZE.width - SAFE) / 2;
    const long = title.length > 48;
    const titleSize = title.length > 68 ? 36 : title.length > 48 ? 42 : title.length > 34 ? 50 : title.length > 22 ? 60 : 64;
    const iconSize = long ? 96 : 128;
    // Hoạ tiết chấm ở hai dải bên (Satori không lặp nền gradient → vẽ từng chấm)
    const Dots = () => (
        <div style={{ width: side, height: '100%', display: 'flex', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: 22, padding: 20 }}>
            {Array.from({ length: 70 }, (_, i) => (
                <div key={i} style={{ width: 8, height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.28)' }} />
            ))}
        </div>
    );

    return new ImageResponse(
        (
            <div style={{ width: '100%', height: '100%', display: 'flex', background: accent, color: '#17151a', fontFamily: 'Manrope, ManropeVi' }}>
                <Dots />
                <div
                    style={{
                        width: SAFE,
                        height: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '0 44px',
                        background: '#f6f5f2',
                        textAlign: 'center',
                    }}
                >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={markSrc} width={iconSize} height={iconSize} alt="" style={{ borderRadius: long ? 22 : 28 }} />
                    <div style={{ marginTop: long ? 20 : 26, fontSize: 19, textTransform: 'uppercase', letterSpacing: 1.5, color: accent, fontWeight: 700 }}>{eyebrow}</div>
                    <div style={{ marginTop: 14, fontSize: titleSize, fontWeight: 800, lineHeight: long ? 1.12 : 1.05, letterSpacing: long ? -1 : -2 }}>{title}</div>
                    <div style={{ marginTop: long ? 24 : 30, display: 'flex', alignItems: 'center', gap: 10, fontSize: 26, fontWeight: 700, color: '#3d3a42' }}>
                        <div style={{ width: 10, height: 10, borderRadius: 5, background: accent }} />
                        hallovn.de
                    </div>
                </div>
                <Dots />
            </div>
        ),
        { ...OG_SIZE, fonts },
    );
}
