import { Suspense } from "react";
import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Geist_Mono, Manrope } from "next/font/google";
import AdsenseScript from "@/components/AdsenseScript";
import { HeaderNavFrame, SidebarSkeleton } from "@/components/Sidebar";
import LoginDialogSlot from "@/components/auth/LoginDialogSlot";
import KeepWarm from "@/components/KeepWarm";
import Mascot from "@/components/Mascot";
import NavProgress from "@/components/NavProgress";
import NoelAtmosphere, { NoelHeaderLights } from "@/components/NoelAtmosphere";
import ShareBar from "@/components/ShareBar";
import SiteFooter from "@/components/SiteFooter";
import ThemeToggle from "@/components/ThemeToggle";
import UserMenu, { HeaderNavWithUser, SidebarWithUser } from "@/components/UserMenu";
import { siteJsonLd, serializeJsonLd } from "@/lib/seo";
import { ADSENSE_CLIENT, SITE_URL } from "@/lib/site";
import { DEFAULT_THEME, FORCE_DARK, SEASONAL_THEME, THEME_COLOR, THEME_INIT_SCRIPT, ZONE_INIT_SCRIPT } from "@/lib/theme";
import QuietOnLeave from "@/components/QuietOnLeave";
import ZoneSync from "@/components/ZoneSync";
import { BackTracker } from "@/hooks/useBackHref";
import "./globals.css";

// Manrope: rõ nét, thân thiện chuẩn EdTech hiện đại, hỗ trợ đầy đủ dấu tiếng Việt và ký tự Đức (ä, ö, ü, ß)
const body = Manrope({
  variable: "--font-body",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
});

// Bricolage Grotesque: chỉ cho tiêu đề (--font-display) — nét có cá tính, ấm, đủ dấu tiếng Việt; font biến thiên nên chỉ 1 file
const display = Bricolage_Grotesque({
  variable: "--font-heading",
  subsets: ["latin", "vietnamese"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_TITLE = "HalloVN – Học tiếng Đức, thi lái xe & Leben in Deutschland cho người Việt";
const SITE_DESCRIPTION =
  "Học tiếng Đức qua video thật, ôn lý thuyết lái xe Đức và Leben in Deutschland có bản dịch tiếng Việt. Miễn phí cho người Việt tại Đức.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: "%s | HalloVN" },
  description: SITE_DESCRIPTION,
  applicationName: "HalloVN",
  authors: [{ name: "HalloVN", url: SITE_URL }],
  creator: "HalloVN",
  publisher: "HalloVN",
  keywords: [
    "HalloVN",
    "học tiếng Đức",
    "học tiếng Đức qua video",
    "tiếng Đức cho người Việt",
    "lý thuyết lái xe Đức",
    "thi bằng lái xe ở Đức",
    "Führerschein tiếng Việt",
    "Leben in Deutschland tiếng Việt",
    "Einbürgerungstest",
    "thi quốc tịch Đức",
    "từ vựng tiếng Đức",
    "Deutsch lernen",
  ],
  formatDetection: { telephone: false, address: false, email: false },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  openGraph: { type: "website", siteName: "HalloVN", locale: "vi_VN", alternateLocale: ["de_DE"] },
  twitter: { card: "summary_large_image" },
  other: { "google-adsense-account": ADSENSE_CLIENT },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: THEME_COLOR[DEFAULT_THEME],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="vi"
      data-season={SEASONAL_THEME ?? undefined}
      data-theme={FORCE_DARK ? "dark" : undefined}
      className={`${body.variable} ${display.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: ZONE_INIT_SCRIPT }} />
        <link rel="prefetch" href="/mascot-animated.svg" as="image" />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(siteJsonLd()) }} />
      </head>
      <body className="flex min-h-full">
        <a href="#noi-dung" className="skip-link">
          Bỏ qua tới nội dung chính
        </a>
        <NoelAtmosphere />
        <Suspense>
          <ZoneSync />
        </Suspense>
        <Suspense>
          <QuietOnLeave />
        </Suspense>
        <Suspense>
          <BackTracker />
        </Suspense>
        <Suspense>
          <NavProgress />
        </Suspense>
        <KeepWarm />
        <Suspense fallback={<SidebarSkeleton />}>
          <SidebarWithUser />
        </Suspense>
        <div className="app-shell flex min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))] lg:pb-0">
          {/* Lời chúc năm mới — hết dịp Tết thì xoá khối này */}
          <p className="site-notice on-band bg-(--band) px-4 py-3 text-center font-display text-2xl leading-tight font-extrabold tracking-[-0.03em] text-balance sm:py-4 sm:text-4xl">
            Chúc mừng năm mới <span className="text-accent-text">2027</span>
          </p>
          <p className="site-notice bg-accent-soft px-4 py-1.5 text-center text-xs leading-5 font-semibold text-accent-text sm:text-[13px]">
            <span className="sm:hidden">Miễn phí · Nội dung mới và tốt hơn mỗi ngày</span>
            <span className="max-sm:hidden">HalloVN miễn phí, và chúng tôi vẫn cập nhật mỗi ngày để nội dung tốt hơn cho bạn.</span>
          </p>
          <header className="site-header sticky top-0 z-40">
            <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-3 px-4 md:gap-8 md:px-6">
              <Link href="/" aria-label="HalloVN — trang chủ" className="group flex shrink-0 items-center gap-1.5 rounded-lg">
                <Mascot className="size-7 shrink-0 transition-transform duration-200 group-hover:-rotate-6 motion-reduce:transition-none" />
                <span className="font-display text-[1.12rem] leading-none font-extrabold tracking-[-0.03em]">
                  Hallo<span className="text-accent-text">VN</span>
                </span>
              </Link>
              <Suspense fallback={<HeaderNavFrame />}>
                <HeaderNavWithUser />
              </Suspense>
              <div className="ml-auto flex items-center gap-1 sm:gap-2">
                {!FORCE_DARK && <ThemeToggle />}
                <Suspense>
                  <UserMenu />
                </Suspense>
              </div>
            </div>
            <NoelHeaderLights />
          </header>
          <div id="noi-dung" className="share-gutter flex min-w-0 flex-1 flex-col scroll-mt-14">
            {children}
          </div>
          <SiteFooter />
        </div>
        <Suspense>
          <ShareBar />
        </Suspense>
        <Suspense>
          <AdsenseScript />
        </Suspense>
        <Suspense>
          <LoginDialogSlot />
        </Suspense>
      </body>
    </html>
  );
}
