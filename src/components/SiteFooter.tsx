import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import ConsentSettings from "@/components/company/ConsentSettings";
import { SITE } from "@/lib/company/site";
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
