import Link from "next/link";
import type { Metadata } from "next";
import { withFileOgImage } from "@/lib/company/productSeo";
import { ArrowRight, ChevronDown, Compass, MonitorPlay, Pin, Puzzle, Smartphone } from "lucide-react";
import {
  ChristmasCarIcon as Car,
  ChristmasDeutschIcon as Languages,
  ChristmasLidIcon as Landmark,
} from "@/components/FestiveIcons";
import type { ComponentType } from "react";
import Mascot from "@/components/Mascot";
import { NoelHeroBeams } from "@/components/NoelAtmosphere";
import { pageMeta } from "@/lib/page-meta";
import { faqLd, JsonLd } from "@/lib/laixe/seo";
import { SEASONAL_THEME } from "@/lib/theme";
import { APP_STORE_URL, CHROME_EXTENSION_URL } from "@/lib/site";
import { ButtonLink, buttonVariants } from "@/components/ui/Button";

// Trang chủ TĨNH: không đọc DB / cookie → dựng sẵn lúc build.
// Gọn 3 phần: giới thiệu ngắn → tải app → tiện ích thuyết minh YouTube (kèm hướng dẫn cài).

// Ảnh OG: opengraph-image.tsx cùng thư mục (bỏ ảnh mặc định của helper để ảnh file được dùng)
export const metadata: Metadata = withFileOgImage(pageMeta({
  title: { absolute: "HalloVN – Học tiếng Đức, ôn bằng lái và Leben in Deutschland" },
  description:
    "Học tiếng Đức qua video, ôn thi lý thuyết lái xe và Leben in Deutschland bằng tiếng Việt. Có app iPhone và tiện ích xem YouTube thuyết minh. Miễn phí.",
  path: "/",
}));

type Icon = ComponentType<{ className?: string; strokeWidth?: number }>;

const SECTIONS: { href: string; icon: Icon; title: string; sub: string }[] = [
  { href: "/tieng-duc", icon: Languages, title: "Học tiếng Đức", sub: "Video bản xứ có phụ đề, shadowing, chép chính tả, ngữ pháp A1–B2 và từ vựng Goethe." },
  { href: "/lai-xe", icon: Car, title: "Thi bằng lái xe Đức", sub: "Hơn 1.700 câu lý thuyết cho 13 hạng bằng, dịch tiếng Việt, thi thử 30 câu." },
  { href: "/leben-in-deutschland", icon: Landmark, title: "Leben in Deutschland", sub: "300 câu chung + 10 câu theo bang (BAMF), thi thử 33 câu." },
  { href: "/cam-nang", icon: Compass, title: "Cẩm nang tại Đức", sub: "Anmeldung, đổi bằng lái, định cư, nhập quốc tịch — dẫn luật gốc." },
];

const INSTALL_STEPS: { icon: Icon; title: string; text: string }[] = [
  {
    icon: Puzzle,
    title: "Mở Chrome Web Store",
    text: "Bấm nút “Cài tiện ích Chrome” ở trên (dùng được trên Chrome, Edge, Brave, Cốc Cốc trên máy tính).",
  },
  {
    icon: ArrowRight,
    title: "Bấm “Thêm vào Chrome”",
    text: "Chọn “Thêm tiện ích” trong hộp thoại xác nhận. Chỉ mất vài giây.",
  },
  {
    icon: Pin,
    title: "Ghim biểu tượng HalloVN",
    text: "Bấm hình mảnh ghép 🧩 trên thanh công cụ → bấm ghim cạnh HalloVN để luôn thấy và chỉnh giọng đọc, tốc độ.",
  },
  {
    icon: MonitorPlay,
    title: "Mở YouTube, bấm nút VI",
    text: "Mở video bất kỳ → bấm nút VI trên thanh điều khiển (cạnh nút CC) để nghe thuyết minh tiếng Việt.",
  },
];

const HOME_FAQ = [
  {
    q: "HalloVN có miễn phí không?",
    a: "Có. Bài học tiếng Đức, câu hỏi lý thuyết lái xe, Leben in Deutschland, app iPhone và tiện ích thuyết minh đều dùng miễn phí. Tài khoản chỉ cần khi bạn muốn lưu tiến độ.",
  },
  {
    q: "App HalloVN có trên Android không?",
    a: "Hiện app có trên iPhone/iPad qua App Store. Trên Android bạn vẫn dùng đầy đủ tính năng trên trình duyệt tại hallovn.de, cùng một tài khoản.",
  },
  {
    q: "Tiện ích Chrome HalloVN làm được gì?",
    a: "Tiện ích thêm nút VI vào trình phát YouTube để đọc thuyết minh tiếng Việt và hiện phụ đề song ngữ, xem được cả toàn màn hình. Dùng trên Chrome, Edge, Brave và Cốc Cốc trên máy tính.",
  },
  {
    q: "Bộ câu hỏi lái xe và Leben in Deutschland có đúng đề chính thức không?",
    a: "Có. Lái xe dùng bộ câu hỏi lý thuyết chính thức của Đức (hơn 1.700 câu, 13 hạng bằng). Leben in Deutschland theo danh mục BAMF gồm 300 câu chung và 10 câu riêng mỗi bang, tất cả có bản dịch tiếng Việt.",
  },
];

const wrap = "mx-auto w-full max-w-6xl px-4 md:px-6";

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.08-.52 2.72-1.3" />
    </svg>
  );
}

export default function Home() {
  return (
    <main className="flex flex-col">
      <JsonLd data={faqLd(HOME_FAQ)} />
      {/* ── 1. Giới thiệu ngắn ── */}
      <section className="noel-hero relative overflow-hidden border-b border-line bg-sidebar">
        <NoelHeroBeams />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.035] [background-image:radial-gradient(var(--foreground)_1px,transparent_1px)] [background-size:22px_22px]"
        />
        <div className={`${wrap} relative z-10 flex flex-col gap-8 py-10 sm:py-14 lg:py-16`}>
          <div className="flex flex-col items-start gap-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold text-foreground shadow-[var(--shadow-xs)]">
              <span className="size-2 rounded-full bg-accent" aria-hidden />
              {SEASONAL_THEME === "noel"
                ? "Giáng Sinh an lành · Dành cho người Việt tại Đức · Miễn phí"
                : "Dành cho người Việt tại Đức · Miễn phí"}
            </span>

            <h1 className="noel-headline display max-w-[22ch]">
              Học tiếng Đức, thi bằng lái &amp; Leben in Deutschland{" "}
              <span className="text-accent-text">bằng tiếng Việt.</span>
            </h1>

            <p className="lead max-w-[56ch]">
              HalloVN giúp người Việt tại Đức học tiếng, ôn thi và làm thủ tục dễ hơn — mọi câu đều có tiếng Việt. Dùng
              trên web, app iPhone, và xem YouTube có thuyết minh tiếng Việt.
            </p>

            <p className="font-display text-lg font-bold tracking-[-0.01em] text-foreground sm:text-xl">
              Tôi dùng miễn phí, <span className="text-accent-text">bạn cũng thế.</span>
            </p>

            <div className="flex w-full flex-col gap-2.5 pt-1 sm:w-auto sm:flex-row">
              <a href="#tai-app" className={buttonVariants({ variant: "primary", size: "lg" })}>
                <Smartphone className="size-4" /> Tải app
              </a>
              <a href="#thuyet-minh" className={buttonVariants({ size: "lg", className: "border-foreground/25" })}>
                <Puzzle className="size-4" /> Thuyết minh YouTube
              </a>
            </div>
          </div>

          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Các mục trên HalloVN">
            {SECTIONS.map((s) => (
              <li key={s.href} className="flex">
                <Link href={s.href} className="group card card-link flex w-full flex-col gap-1.5 p-4">
                  <h2 className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
                    <span className="icon-bubble tint-accent size-7 rounded-md">
                      <s.icon className="size-4" />
                    </span>
                    {s.title}
                  </h2>
                  <span className="text-xs leading-relaxed text-muted">{s.sub}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── 2. Tải app ── */}
      <section id="tai-app" aria-labelledby="sec-app" className={`${wrap} scroll-mt-20 pt-12 sm:pt-14`}>
        <div className="card flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div className="flex items-start gap-4">
            <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl border border-line bg-card-2 p-1.5">
              <Mascot className="size-11" />
            </span>
            <div className="flex max-w-[52ch] flex-col gap-1.5">
              <h2 id="sec-app" className="font-display text-xl font-bold tracking-[-0.02em] sm:text-2xl">
                Tải app HalloVN
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                Một app gồm Tiếng Đức, Lái xe và Leben in Deutschland. Đăng nhập cùng tài khoản để đồng bộ tiến độ với web.
              </p>
            </div>
          </div>
          <a
            href={APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Tải ứng dụng HalloVN trên Apple App Store"
            className="inline-flex min-h-12 shrink-0 items-center gap-3 rounded-xl bg-foreground px-4 py-2 text-background transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:w-full max-sm:justify-center"
          >
            <AppleLogo className="size-6 shrink-0 fill-current" />
            <span className="flex flex-col leading-tight">
              <span className="text-[10px] font-medium tracking-wide opacity-75">Tải về trên</span>
              <span className="font-display text-base font-bold tracking-[-0.01em]">App Store</span>
            </span>
          </a>
        </div>
      </section>

      {/* ── 3. Tiện ích thuyết minh YouTube + hướng dẫn cài ── */}
      <section id="thuyet-minh" aria-labelledby="sec-ext" className={`${wrap} scroll-mt-20 py-6`}>
        <div className="card flex flex-col gap-6 p-6 sm:p-8">
          <div className="flex flex-col items-start gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex max-w-[60ch] flex-col gap-1.5">
              <span className="badge badge-accent self-start">
                <Puzzle className="size-3.5" aria-hidden /> Tiện ích Chrome · Miễn phí
              </span>
              <h2 id="sec-ext" className="mt-1 font-display text-xl font-bold tracking-[-0.02em] sm:text-2xl">
                Xem YouTube có thuyết minh tiếng Việt
              </h2>
              <p className="text-sm leading-relaxed text-muted">
                Cài tiện ích HalloVN để nghe thuyết minh và xem phụ đề song ngữ ngay trên YouTube — không cần rời trang,
                xem được cả toàn màn hình.
              </p>
            </div>
            <a
              href={CHROME_EXTENSION_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "primary", size: "lg", className: "max-sm:w-full" })}
            >
              <Puzzle className="size-4" aria-hidden /> Cài tiện ích Chrome
            </a>
          </div>

          <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {INSTALL_STEPS.map((s, i) => (
              <li key={s.title} className="surface flex flex-col gap-2 p-4">
                <span className="flex items-center gap-2">
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-accent-dark font-mono text-xs font-bold text-[var(--on-accent)] tabular-nums">
                    {i + 1}
                  </span>
                  <s.icon className="size-4 text-muted" aria-hidden />
                </span>
                <h3 className="text-sm font-bold text-foreground">{s.title}</h3>
                <p className="text-xs leading-relaxed text-muted">{s.text}</p>
              </li>
            ))}
          </ol>

          <p className="text-xs leading-relaxed text-muted">
            Đang dùng điện thoại hoặc không cài được tiện ích?{" "}
            <Link href="/thuyet-minh" className="font-semibold text-accent-text hover:underline">
              Dán link YouTube trên trang Thuyết minh
            </Link>{" "}
            để xem ngay trên HalloVN.
          </p>
        </div>
      </section>

      {/* ── Câu hỏi thường gặp (kèm FAQ JSON-LD ở đầu trang) ── */}
      <section aria-labelledby="sec-faq" className={`${wrap} pb-2`}>
        <div className="card p-6 sm:p-7">
          <h2 id="sec-faq" className="section-title mb-2">
            Câu hỏi thường gặp
          </h2>
          <div className="flex flex-col divide-y divide-line">
            {HOME_FAQ.map((f) => (
              <details key={f.q} className="faq-item group py-1">
                <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2 text-sm font-semibold text-foreground sm:text-[0.9375rem]">
                  <span>{f.q}</span>
                  <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
                </summary>
                <p className="max-w-[70ch] pb-3 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
          <ButtonLink href="/tieng-duc" variant="soft" className="mt-4">
            Học ngay trên web <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </section>
    </main>
  );
}
