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
  { href: "/about?lang=vi", label: "Giới thiệu" },
  { href: "/support?lang=vi", label: "Hỗ trợ" },
  { href: "/terms?lang=vi", label: "Điều khoản" },
  { href: "/privacy?lang=vi", label: "Bảo mật" },
  { href: "/impressum?lang=vi", label: "Impressum" },
];

const linkClass = "text-muted underline-offset-4 transition-colors hover:text-foreground hover:underline";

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

/** Chân trang tối giản: một dòng liên kết pháp lý + bản quyền, đồng bộ sáng & tối */
export default function SiteFooter() {
  return (
    <footer className="site-footer mt-16 border-t border-line">
      <div className="share-gutter">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-[13px] md:flex-row md:items-center md:justify-between md:gap-6 md:px-6">
          <nav aria-label="Thông tin & pháp lý" className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className={linkClass}>
                {l.label}
              </Link>
            ))}
            <ConsentSettings label="Quyền riêng tư" className={`${linkClass} cursor-pointer text-left`} />
            <Contact />
          </nav>
          <p className="flex shrink-0 items-center gap-1.5 text-muted">
            <Mascot className="size-5" />©{" "}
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
    </footer>
  );
}
