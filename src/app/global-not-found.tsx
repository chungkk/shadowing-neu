import type { Metadata } from "next";
import Link from "next/link";
import Mascot from "@/components/Mascot";
import NotFoundView from "@/components/NotFoundView";
import { Manrope } from "next/font/google";
import { FORCE_DARK, SEASONAL_THEME, THEME_INIT_SCRIPT } from "@/lib/theme";
import "./(app)/globals.css";

const body = Manrope({ variable: "--font-body", subsets: ["latin", "vietnamese"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = { title: "Không tìm thấy trang | HalloVN", robots: { index: false, follow: true } };

export default function GlobalNotFound() {
  return (
    <html
      lang="vi"
      data-season={SEASONAL_THEME ?? undefined}
      data-theme={FORCE_DARK ? "dark" : undefined}
      className={`${body.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col">
        <header className="site-header on-band">
          <div className="mx-auto flex h-14 w-full max-w-6xl items-center px-4 md:px-6">
            <Link href="/" aria-label="HalloVN — trang chủ" className="group flex shrink-0 items-center gap-1.5 rounded-lg">
              <Mascot className="size-7 transition-transform duration-200 group-hover:-rotate-6 motion-reduce:transition-none" />
              <span className="font-display text-[1.12rem] leading-none font-extrabold tracking-[-0.03em]">
                Hallo<span className="text-accent-text">VN</span>
              </span>
            </Link>
          </div>
        </header>
        <NotFoundView />
      </body>
    </html>
  );
}
