import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import ConsentSettings from "@/components/company/ConsentSettings";
import { SITE } from "@/lib/company/site";
import { activeLearners7d } from "@/lib/db";
import { APP_STORE_URL, CHROME_EXTENSION_URL, SHOW_CAM_NANG } from "@/lib/site";
import { SEASONAL_THEME } from "@/lib/theme";
import AppleLogo from "./AppleLogo";
import { ChristmasTreeIcon } from "./FestiveIcons";
import { buttonVariants } from "./ui/Button";

/** Lối vào chính đã có ở header; chân trang chỉ giữ thông tin & pháp lý (bắt buộc ở Đức) */
const CONTENT_LINKS = [
  { href: "/blog", label: "Góc tiếng Đức" },
  ...(SHOW_CAM_NANG ? [{ href: "/cam-nang", label: "Cẩm nang Đức" }] : []),
  { href: "/about", label: "Giới thiệu" },
  { href: "/support", label: "Hỗ trợ" },
];
const LEGAL_LINKS = [
  { href: "/terms", label: "Điều khoản" },
  { href: "/privacy", label: "Chính sách bảo mật" },
  { href: "/impressum", label: "Impressum" },
];

// min-h: vùng bấm ≥24px trên desktop, ≥40px trên điện thoại
const linkClass = "inline-flex min-h-6 items-center max-md:min-h-10 text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline";
const rowClass = "flex flex-wrap items-center gap-x-4 gap-y-0 md:gap-y-2";

async function CurrentYear() {
  await connection();
  return new Date().getFullYear();
}

/** Ít hơn mức này thì ẩn dòng "người học trong 7 ngày qua" */
const MIN_ACTIVE_LEARNERS = 10;

/** Số thật từ DB, không làm tròn lên */
async function ActiveLearners() {
  await connection();
  const n = activeLearners7d();
  if (n < MIN_ACTIVE_LEARNERS) return null;
  return (
    <p className="flex items-center gap-2 text-sm text-muted">
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-ok" />
      <span>
        <strong className="font-semibold text-foreground tabular-nums">{n.toLocaleString("vi-VN")}</strong> người học trong 7 ngày qua
      </span>
    </p>
  );
}

/** Chân trang: một khối xanh đậm bo góc nằm trong trang — tầng trên: câu thương hiệu + link app; tầng dưới: hai hàng liên kết (nội dung, pháp lý) + email, bản quyền */
export default function SiteFooter() {
  return (
    <footer className="site-footer mt-16 pb-6">
      <div className="footer-gutter">
        <div className="mx-auto w-full max-w-6xl px-4 md:px-6">
          <div className="site-footer-panel on-band flex flex-col gap-8 px-6 py-8 text-[13px] sm:px-10 sm:py-10">
            <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
              <div className="flex flex-col gap-3">
                <p className="font-display text-2xl leading-tight font-extrabold tracking-[-0.035em] text-foreground sm:text-3xl">
                  Tôi dùng miễn phí,
                  <br />
                  <span className="text-accent-text">bạn cũng thế.</span>
                </p>
                <Suspense>
                  <ActiveLearners />
                </Suspense>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold">
                <a href={APP_STORE_URL} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "primary", size: "lg" })}>
                  <AppleLogo className="size-6 shrink-0 fill-current" /> Tải trên App Store
                </a>
                <a href={CHROME_EXTENSION_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>
                  Tiện ích Chrome
                </a>
              </div>
            </div>
            <div className="flex flex-col gap-3 border-t border-line pt-5 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
              <nav aria-label="Thông tin & pháp lý" className="flex flex-col md:gap-y-2">
                <div className={rowClass}>
                  {CONTENT_LINKS.map((l) => (
                    <Link key={l.href} href={l.href} className={linkClass}>
                      {l.label}
                    </Link>
                  ))}
                </div>
                <div className={rowClass}>
                  {LEGAL_LINKS.map((l) => (
                    <Link key={l.href} href={l.href} className={linkClass}>
                      {l.label}
                    </Link>
                  ))}
                  <ConsentSettings label="Cài đặt quảng cáo" className={`${linkClass} cursor-pointer text-left`} />
                </div>
              </nav>
              <div className="flex shrink-0 flex-col items-start md:gap-y-2 lg:items-end">
                <a href={`mailto:${SITE.contactEmail}`} className={`${linkClass} break-all`}>
                  {SITE.contactEmail}
                </a>
                <p className="flex min-h-6 flex-wrap items-center gap-1.5 text-muted">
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
        </div>
      </div>
    </footer>
  );
}
