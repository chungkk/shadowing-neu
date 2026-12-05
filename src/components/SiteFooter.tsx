import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Puzzle } from "lucide-react";
import ConsentSettings from "@/components/company/ConsentSettings";
import { SITE } from "@/lib/company/site";
import { APP_STORE_URL, CHROME_EXTENSION_URL } from "@/lib/site";
import { SEASONAL_THEME } from "@/lib/theme";
import Mascot from "./Mascot";
import { ChristmasTreeIcon } from "./FestiveIcons";

/** Lối vào chính đã có ở header; chân trang chỉ giữ thông tin & pháp lý (bắt buộc ở Đức) */
const LINKS = [
  { href: "/cam-nang", label: "Cẩm nang Đức" },
  { href: "/about", label: "Giới thiệu" },
  { href: "/support", label: "Hỗ trợ" },
  { href: "/terms", label: "Điều khoản" },
  { href: "/privacy", label: "Bảo mật" },
  { href: "/impressum", label: "Impressum" },
];

// min-h: vùng bấm ≥24px trên desktop, ≥40px trên điện thoại
const linkClass = "inline-flex min-h-6 items-center max-md:min-h-10 text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline";

function Contact() {
  return (
    <a href={`mailto:${SITE.contactEmail}`} className={`${linkClass} break-all`}>
      {SITE.contactEmail}
    </a>
  );
}

async function CurrentYear() {
  await connection();
  return new Date().getFullYear();
}

/** Chân trang: dải tối tách hẳn khỏi nội dung — thương hiệu + 3 mảng học, rồi một dòng thông tin/pháp lý + bản quyền */
export default function SiteFooter() {
  return (
    <footer className="site-footer on-band mt-16">
      <div className="share-gutter">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pt-9 pb-7 text-[13px] md:px-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1.5">
              <Link href="/" className="flex w-fit items-center gap-2 rounded-lg">
                <Mascot className="size-8" />
                <span className="font-display text-lg leading-none font-extrabold tracking-[-0.03em]">
                  Hallo<span className="text-accent-text">VN</span>
                </span>
              </Link>
              <p className="max-w-[48ch] text-sm leading-relaxed text-muted">
                Tiếng Đức, lý thuyết lái xe và Leben in Deutschland — có tiếng Việt cho từng câu.
              </p>
              <p className="font-display text-sm font-bold text-foreground">
                Tôi dùng miễn phí, <span className="text-accent-text">bạn cũng thế.</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href={APP_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Tải ứng dụng HalloVN trên Apple App Store"
                className="inline-flex min-h-11 w-fit shrink-0 items-center gap-2.5 rounded-xl border border-border bg-card px-3.5 py-2 text-foreground transition-colors hover:bg-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <svg viewBox="0 0 24 24" className="size-5 shrink-0 fill-current" aria-hidden="true">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.08-.52 2.72-1.3" />
                </svg>
                <span className="flex flex-col leading-tight">
                  <span className="text-[10px] font-medium tracking-wide text-muted">Tải ứng dụng trên</span>
                  <span className="font-display text-sm font-bold tracking-[-0.01em] text-foreground">App Store</span>
                </span>
              </a>
              <a
                href={CHROME_EXTENSION_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Cài tiện ích HalloVN trên Chrome Web Store"
                title="Thuyết minh tiếng Việt ngay trên YouTube và các trang video khác"
                className="inline-flex min-h-11 w-fit shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-foreground transition-colors hover:bg-card-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                <Puzzle className="size-4 shrink-0" aria-hidden="true" />
                <span className="font-display text-sm font-semibold tracking-[-0.01em] text-foreground">
                  Cài tiện ích Chrome
                </span>
              </a>
            </div>
          </div>
          <div className="flex flex-col gap-3 border-t border-line pt-5 md:flex-row md:items-center md:justify-between md:gap-6">
            <nav aria-label="Thông tin & pháp lý" className="flex flex-wrap items-center gap-x-4 gap-y-0 md:gap-y-2">
              {LINKS.map((l) => (
                <Link key={l.href} href={l.href} className={linkClass}>
                  {l.label}
                </Link>
              ))}
              <ConsentSettings label="Quyền riêng tư" className={`${linkClass} cursor-pointer text-left`} />
              <Contact />
            </nav>
            <p className="flex shrink-0 flex-wrap items-center gap-1.5 text-muted">
              ©{" "}
              <Suspense>
                <CurrentYear />
              </Suspense>{" "}
              HalloVN · Video thuộc về tác giả trên YouTube
              {SEASONAL_THEME === "noel" && (
                <span className="ml-1 inline-flex items-center gap-1">
                  <ChristmasTreeIcon className="size-3.5" /> Giáng Sinh an lành
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
