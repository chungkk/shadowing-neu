'use client';

import Link from 'next/link';
import type { ComponentType } from 'react';
import { ArrowRight, BookMarked, Car, Check, Database, Info, Landmark, Languages, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { COMPANY, SITE } from '@/lib/company/site';
import { LEARN_AREAS, PLATFORM } from '@/lib/company/services';
import type { LearnArea } from '@/lib/company/services';
import { PRODUCT_PAGES } from '@/lib/company/productPages';
import { useLocale, useT } from '@/components/company/LocaleContext';
import { Shot, StartButton } from '@/components/company/ProductParts';
import PageHeader from '@/components/PageHeader';
import { ButtonLink, buttonVariants } from "@/components/ui/Button";

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;

const COPY = {
    de: {
        h1a: 'Deutsch lernen.',
        h1b: 'In Deutschland ankommen.',
        lead: 'HalloVN ist die kostenlose Lernplattform für Vietnamesen in Deutschland. Mit Erklärungen auf Vietnamesisch.',
        freeNote: 'HalloVN nutzt kostenlose KI-Dienste – deshalb ist es auch für euch kostenlos.',
        cta: 'Jetzt lernen',
        ctaGrammar: 'Grammatik A1–B2',
        sheetNote: 'Kostenlos · ein Konto für alles · Oberfläche auf Vietnamesisch',
        forTitle: 'Gemacht für Vietnamesen in Deutschland.',
        forDesc:
            'Ob Studium, Ausbildung, Arbeit oder Familiennachzug: Wer neu in Deutschland ist, braucht Deutsch, oft einen Führerschein und irgendwann den Test Leben in Deutschland. HalloVN bündelt das an einem Ort.',
        appNote: 'Läuft im Browser, auch auf dem Handy. Eine App für iOS und Android mit demselben Konto ist in Arbeit.',
        details: 'Grammatik A1–B2 ansehen',
        support: 'Support',
        privacy: 'Datenschutz',
        sourcesTitle: 'Offizielle Grundlagen & Qualitätsstandards',
        sourcesDesc: 'Alle Lernbereiche auf HalloVN orientieren sich an offiziellen Prüfungs- und Lehrplangrundlagen in Deutschland und werden speziell für Vietnamesinnen und Vietnamesen aufbereitet.',
        principles: [
            { title: 'Amtliche Fragenkataloge (TÜV | DEKRA & BAMF)', from: 'Über 1.700 Führerschein-Theoriefragen für 13 Klassen sowie 460 Fragen zum Test Leben in Deutschland (300 allgemein + 10 je Bundesland).' },
            { title: 'Goethe-Wortschatz & strukturierte Grammatik', from: 'Wortschatzlisten von A1 bis B2 (Goethe, Aspekte neu, Pflege) und 58 systematische Grammatiklektionen mit klarer 4-Fälle-Farbcodierung.' },
            { title: 'Unabhängig, transparent & kostenlos', from: 'HalloVN ist keine Behörde. Alle Kernfunktionen sind kostenlos ohne versteckte Abos; die Website finanziert sich transparent über Google AdSense.' },
        ],
        contactTitle: 'Kontakt',
        contactDesc: 'Fragen zu HalloVN, Fehlerhinweise oder Verbesserungsvorschläge: Wir melden uns in der Regel innerhalb von 1–2 Werktagen.',
        supportCenter: 'Zum Support-Center',
    },
    en: {
        h1a: 'Learn German.',
        h1b: 'Settle in Germany.',
        lead: 'HalloVN is the free learning platform for Vietnamese people in Germany. With explanations in Vietnamese.',
        freeNote: 'HalloVN runs on free AI services, so it stays free for you too.',
        cta: 'Start learning',
        ctaGrammar: 'Grammar A1–B2',
        sheetNote: 'Free · one account for everything · interface in Vietnamese',
        forTitle: 'Made for Vietnamese people in Germany.',
        forDesc:
            'Whether you come to study, train, work or join family: if you are new to Germany, you need German, often a driving licence and at some point the Leben in Deutschland test. HalloVN brings it all together in one place.',
        appNote: 'Runs in the browser, on your phone too. An app for iOS and Android using the same account is in the works.',
        details: 'Explore Grammar A1–B2',
        support: 'Support',
        privacy: 'Privacy',
        sourcesTitle: 'Official curricula & editorial standards',
        sourcesDesc: 'Every learning area on HalloVN follows official German exam and curriculum catalogues, carefully explained in Vietnamese for learners living in Germany.',
        principles: [
            { title: 'Official exam catalogues (TÜV | DEKRA & BAMF)', from: '1,700+ driving theory questions across 13 licence classes and 460 Leben in Deutschland questions (300 general + 10 per state).' },
            { title: 'Goethe vocabulary & structured grammar', from: 'Curated A1–B2 word lists (Goethe, Aspekte neu, nursing) plus 58 structured Vietnamese grammar lessons with colour-coded cases.' },
            { title: 'Independent, transparent & free', from: 'HalloVN is an independent learning platform, not a government agency. Core learning features are free with no hidden subscriptions, funded transparently by Google AdSense.' },
        ],
        contactTitle: 'Contact',
        contactDesc: 'Questions about HalloVN, bug reports or feedback: we usually reply within 1–2 working days.',
        supportCenter: 'Go to the support center',
    },
    vi: {
        h1a: 'Học tiếng Đức.',
        h1b: 'Sống tốt ở Đức.',
        lead: 'HalloVN là nền tảng học miễn phí cho người Việt ở Đức, có giải thích bằng tiếng Việt.',
        freeNote: 'Mình dùng các dịch vụ AI miễn phí để làm HalloVN, nên các bạn cũng được dùng miễn phí.',
        cta: 'Học ngay',
        ctaGrammar: 'Ngữ pháp A1–B2',
        sheetNote: 'Miễn phí · một tài khoản cho tất cả · giao diện tiếng Việt',
        forTitle: 'Làm cho người Việt ở Đức.',
        forDesc:
            'Du học, học nghề, đi làm hay đoàn tụ gia đình: mới sang Đức thì cần tiếng Đức, thường cần bằng lái xe và đến lúc nào đó là bài thi Leben in Deutschland. HalloVN gom tất cả vào một chỗ.',
        appNote: 'Dùng ngay trên trình duyệt, kể cả trên điện thoại. App cho iOS và Android dùng chung tài khoản đang được phát triển.',
        details: 'Xem Ngữ pháp A1–B2',
        support: 'Hỗ trợ',
        privacy: 'Bảo mật',
        sourcesTitle: 'Nguồn dữ liệu chính thống & nguyên tắc biên soạn',
        sourcesDesc: 'Mọi học phần trên HalloVN đều bám sát danh mục thi và giáo trình chuẩn tại Đức, được dịch và giải thích rõ ràng bằng tiếng Việt để người học hiểu bản chất thay vì học vẹt.',
        principles: [
            { title: 'Bộ đề chuẩn thức từ TÜV | DEKRA & BAMF', from: 'Hơn 1.700 câu lý thuyết lái xe cho 13 hạng bằng (riêng hạng B 1.169 câu) và 460 câu Leben in Deutschland (300 câu chung + 10 câu cho từng bang).' },
            { title: 'Từ vựng Goethe & 58 bài Ngữ pháp A1–B2', from: '6 bộ từ vựng chuẩn (Goethe A1–B1, Aspekte neu B2, cụm danh–động từ, điều dưỡng) kèm 9 chương ngữ pháp tô màu 4 Cách và bài tập kiểm tra nhanh.' },
            { title: 'Độc lập, minh bạch & miễn phí', from: 'HalloVN là nền tảng hỗ trợ học tập độc lập, không phải cơ quan nhà nước. Toàn bộ nội dung học cốt lõi đều mở miễn phí, duy trì minh bạch qua Google AdSense trên web.' },
        ],
        contactTitle: 'Liên hệ',
        contactDesc: 'Thắc mắc về HalloVN, báo lỗi câu hỏi hay góp ý tính năng: chúng tôi thường trả lời trong 1–2 ngày làm việc.',
        supportCenter: 'Đến trung tâm hỗ trợ',
    },
};

/** Icon và màu khu vực (data-sec → màu bìa vở) của từng phần — cùng màu với ba cuốn vở trên trang chủ app */
const AREA_LOOK: Record<LearnArea['id'], { icon: Icon; sec: string }> = {
    deutsch: { icon: Languages, sec: 'de' },
    vocab: { icon: BookMarked, sec: 'de' },
    fuehrerschein: { icon: Car, sec: 'laixe' },
    lid: { icon: Landmark, sec: 'lid' },
};

/** Icon cho 3 nguyên tắc biên soạn (t.principles, cùng thứ tự) */
const PRINCIPLE_ICONS: Icon[] = [Database, BookMarked, ShieldCheck];

/** Tiêu đề khối + câu dẫn, như "HalloVN có gì?" trên trang chủ */
function SectionHead({ id, title, text }: { id: string; title: string; text?: string }) {
    return (
        <div className="flex flex-col gap-1">
            <h2 id={id} className="section-title text-2xl text-balance sm:text-3xl">
                {title}
            </h2>
            {text && <p className="max-w-3xl text-muted">{text}</p>}
        </div>
    );
}

function AreaCard({ area }: { area: LearnArea }) {
    const { locale } = useLocale();
    const copy = area.copy[locale];
    const look = AREA_LOOK[area.id];
    return (
        <Link href={area.href} data-sec={look.sec} className="group card card-link flex flex-col gap-3 p-4">
            <span className="flex items-center justify-between">
                <span className="icon-bubble tint-sec size-9">
                    <look.icon className="size-[18px]" strokeWidth={2} aria-hidden="true" />
                </span>
                <ArrowRight className="size-4 text-muted transition-transform duration-(--dur) group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none" aria-hidden="true" />
            </span>
            <span className="flex flex-1 flex-col gap-1">
                <span className="text-sm leading-snug font-semibold">{copy.title}</span>
                <span className="font-display text-2xl leading-none font-bold tracking-[-0.025em] tabular-nums">{copy.fact}</span>
                <span className="text-xs leading-relaxed text-muted sm:text-sm">{copy.text}</span>
            </span>
        </Link>
    );
}

/** Giới thiệu nền tảng học: cho ai, có gì, bắt đầu ở đâu */
function PlatformSection() {
    const { locale } = useLocale();
    const t = useT(COPY);
    const service = PLATFORM;
    const page = PRODUCT_PAGES[service.id];
    const hero = page.hero[0];
    return (
        <section id="lernen" aria-labelledby="lernen-title" className="flex scroll-mt-20 flex-col gap-4">
            <SectionHead id="lernen-title" title={t.forTitle} text={t.forDesc} />
            <div className="card grid items-center gap-6 p-5 sm:p-6 lg:grid-cols-2">
                <div className="flex min-w-0 flex-col gap-4">
                    <ul className="flex flex-col gap-2">
                        {service.copy[locale].features.map((feature) => (
                            <li key={feature} className="flex gap-2">
                                <Check className="mt-0.5 size-5 shrink-0 text-ok-text" /> {feature}
                            </li>
                        ))}
                    </ul>
                    <StartButton service={service} />
                    <p className="text-sm text-muted">{t.appNote}</p>
                    <div className="flex flex-wrap items-center gap-2">
                        <ButtonLink href="/ngu-phap">
                            {t.details} <ArrowRight className="size-4" />
                        </ButtonLink>
                        <ButtonLink href="/support" size="sm">
                            {t.support}
                        </ButtonLink>
                        <ButtonLink href="/privacy" size="sm">
                            {t.privacy}
                        </ButtonLink>
                    </div>
                </div>
                <Shot screen={page.screens[hero]} alt={page.copy[locale].alts[hero]} sizes="(min-width: 1024px) 34rem, 100vw" />
            </div>
        </section>
    );
}

export default function HomeContent() {
    const t = useT(COPY);
    return (
        <div className="page gap-10 md:gap-14">
            {/* Mở đầu: bìa vở mực + nhãn vở (PageHeader) có linh vật — trang tổng quan của khu thông tin */}
            <section id="start" className="scroll-mt-20">
                <PageHeader
                    sec="ink"
                    icon={Info}
                    mascot
                    title={
                        <span id="home-title" className="text-balance">
                            {t.h1a} <span className="text-accent-text">{t.h1b}</span>
                        </span>
                    }
                    sub={
                        <>
                            {t.lead} <span className="mt-1 block">{t.freeNote}</span>
                            <span className="mt-1 block text-sm">{t.sheetNote}</span>
                        </>
                    }
                    actions={
                        <>
                            <ButtonLink href={PLATFORM.href} variant="primary" size="lg" className="max-sm:w-full">
                                {t.cta} <ArrowRight className="size-5" />
                            </ButtonLink>
                            <ButtonLink href="/ngu-phap" size="lg" className="max-sm:w-full">
                                {t.ctaGrammar}
                            </ButtonLink>
                        </>
                    }
                />
            </section>

            {/* Các phần học: thẻ số liệu bấm được */}
            <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                {LEARN_AREAS.map((area) => (
                    <li key={area.id} className="flex *:flex-1">
                        <AreaCard area={area} />
                    </li>
                ))}
            </ul>

            <PlatformSection />

            {/* Nguồn dữ liệu chính thống & nguyên tắc biên soạn */}
            <section id="standards" aria-labelledby="standards-title" className="flex scroll-mt-20 flex-col gap-4">
                <SectionHead id="standards-title" title={t.sourcesTitle} text={t.sourcesDesc} />
                <ul className="grid gap-4 lg:grid-cols-3">
                    {t.principles.map((item, i) => {
                        const PrincipleIcon = PRINCIPLE_ICONS[i] ?? Check;
                        return (
                            <li key={item.title} className="card flex flex-col gap-3 p-5">
                                <span className="icon-bubble tint-muted size-10">
                                    <PrincipleIcon className="size-5" aria-hidden="true" />
                                </span>
                                <h3 className="text-base font-bold text-foreground">{item.title}</h3>
                                <p className="text-sm leading-relaxed text-muted">{item.from}</p>
                            </li>
                        );
                    })}
                </ul>
            </section>

            <section
                id="contact"
                aria-labelledby="contact-title"
                className="card flex scroll-mt-20 flex-col items-start gap-4 p-6 sm:p-8"
            >
                <h2 id="contact-title" className="font-display text-[clamp(1.75rem,1.3rem+1.6vw,2.4rem)] leading-[1.1] font-extrabold tracking-[-0.03em] text-balance">
                    {t.contactTitle}
                </h2>
                <p className="lead max-w-xl">{t.contactDesc}</p>
                <div className="flex w-full max-w-full flex-col gap-3 sm:w-auto sm:flex-row sm:flex-wrap">
                    <a href={`mailto:${SITE.contactEmail}`} className={buttonVariants({ variant: "primary", size: "lg", className: "max-w-full break-all" })}>
                        <Mail className="size-5 shrink-0" /> {SITE.contactEmail}
                    </a>
                    <ButtonLink href="/support" size="lg">
                        {t.supportCenter} <ArrowRight className="size-5" />
                    </ButtonLink>
                </div>
                <p className="flex items-center gap-1.5 text-sm text-muted">
                    <MapPin className="size-4" /> {COMPANY.postalCity}
                </p>
            </section>
        </div>
    );
}
