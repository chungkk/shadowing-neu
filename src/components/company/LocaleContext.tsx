'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';

export type Locale = 'de' | 'en' | 'vi';

export const LOCALES: Locale[] = ['vi', 'de', 'en'];

const STORAGE_KEY = 'ckk-locale';

interface LocaleContextValue {
    locale: Locale;
    setLocale: (locale: Locale) => void;
}

const LocaleContext = createContext<LocaleContextValue>({
    locale: 'vi',
    setLocale: () => {},
});

function fromTag(tag: string): Locale {
    const lower = tag.toLowerCase();
    if (lower.startsWith('de')) return 'de';
    if (lower.startsWith('vi')) return 'vi';
    return 'en';
}

/**
 * Xác định ngôn ngữ hiển thị cho cụm trang thông tin/pháp lý: ?lang=… → lựa chọn đã lưu → Tiếng Việt (mặc định đồng bộ với toàn site).
 * Không dùng navigator.language để tránh lệch ngôn ngữ khi Googlebot thu thập dữ liệu.
 */
function detectLocale(): Locale {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param) return fromTag(param);
    try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        if (LOCALES.includes(stored as Locale)) return stored as Locale;
    } catch {
        // localStorage blockiert (privater Modus o. Ä.)
    }
    return 'vi';
}

export function LocaleProvider({ children }: { children: ReactNode }) {
    const [locale, setLocaleState] = useState<Locale>('vi');

    useEffect(() => {
        const detected = detectLocale();
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Sprache ist erst im Browser bekannt
        if (detected !== 'vi') setLocaleState(detected);
    }, []);

    // Chuyển trang trong cùng layout (vd. link "/privacy?lang=vi" ở SiteFooter) không gắn lại provider → đọc lại ?lang=
    const pathname = usePathname();
    useEffect(() => {
        const param = new URLSearchParams(window.location.search).get('lang');
        // eslint-disable-next-line react-hooks/set-state-in-effect -- Sprache aus der URL ist erst im Browser bekannt
        if (param) setLocaleState(fromTag(param));
    }, [pathname]);

    useEffect(() => {
        document.documentElement.lang = locale;
        // Rời trang thông tin sang trang học (cùng root layout, không tải lại) → trả lại lang="vi" của app
        return () => {
            document.documentElement.lang = 'vi';
        };
    }, [locale]);

    const setLocale = useCallback((next: Locale) => {
        setLocaleState(next);
        window.localStorage.setItem(STORAGE_KEY, next);
    }, []);

    return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}

export function useLocale() {
    return useContext(LocaleContext);
}

/** Wählt den passenden Eintrag aus einem { de, en, vi }-Wörterbuch. */
export function useT<T>(dict: Record<Locale, T>): T {
    const { locale } = useLocale();
    return dict[locale];
}

/** <main> của trang thông tin, gắn lang theo ngôn ngữ đang hiện (trang mặc định tiếng Đức trong khung <html lang="vi">) */
export function LocaleMain({ className, children }: { className?: string; children: ReactNode }) {
    const { locale } = useContext(LocaleContext);
    return (
        <main lang={locale} className={className}>
            {children}
        </main>
    );
}
