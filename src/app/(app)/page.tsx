import Link from "next/link";
import type { Metadata } from "next";
import { withFileOgImage } from "@/lib/company/productSeo";
import { ArrowRight, ArrowUpRight, Check, ChevronDown } from "lucide-react";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import Mascot from "@/components/Mascot";
import type { Sec } from "@/components/PageHeader";
import { NoelHeroBeams } from "@/components/NoelAtmosphere";
import { pageMeta } from "@/lib/page-meta";
import { faqLd, JsonLd } from "@/lib/laixe/seo";
import AppleLogo from "@/components/AppleLogo";
import { APP_STORE_URL, CHROME_EXTENSION_URL, SHOW_CAM_NANG } from "@/lib/site";
import { buttonVariants } from "@/components/ui/Button";
import { getCurrentUser } from "@/lib/auth";
import { todayGreeting } from "@/lib/greeting";
import { teaserQuestions } from "@/lib/lid";
import BlogTeaser from "@/components/blog/BlogTeaser";
import PicksNotice from "@/components/home/PicksNotice";
import { HomeSkeleton } from "@/components/Skeleton";
import TodayDate from "@/components/home/TodayDate";
import TodayPanel from "@/components/home/TodayPanel";
import TopThree from "@/components/home/TopThree";
import TryQuestion from "@/components/home/TryQuestion";

// Trang chủ dựng theo từng lượt xem (đọc cookie đăng nhập):
// · khách (cả Googlebot): khối giới thiệu → trả lời thử 1 câu LiD → chọn nội dung học → công cụ → câu hỏi thường gặp
// · đã đăng nhập: khối "Hôm nay" (chuỗi ngày, Exp, Tiếp tục, việc đang chờ) → chọn nội dung học → công cụ

// Ảnh OG: opengraph-image.tsx cùng thư mục (bỏ ảnh mặc định của helper để ảnh file được dùng)
export const metadata: Metadata = withFileOgImage(pageMeta({
  title: { absolute: "HalloVN – Học tiếng Đức, ôn bằng lái và Leben in Deutschland" },
  description:
    "Học tiếng Đức qua video, ôn thi lý thuyết lái xe và Leben in Deutschland bằng tiếng Việt. Có app iPhone và tiện ích xem YouTube thuyết minh. Miễn phí.",
  path: "/",
}));

/** Hình minh hoạ của từng mục: chính nội dung học thu nhỏ, vẽ bằng HTML/SVG nên nét ở mọi cỡ và đổi theo sáng / tối */
const chip = "rounded-xl border border-line bg-card px-3 py-1.5 font-display font-bold tracking-[-0.02em]";

function GermanArt() {
  return (
    <div className="flex flex-col items-center gap-2.5">
      <span className={`${chip} -rotate-3 text-lg`}>
        <span className="text-accent-text">der</span> Apfel
      </span>
      <span className={`${chip} translate-x-5 rotate-2 text-lg`}>
        <span className="text-coral-text">die</span> Sonne
      </span>
      <span className={`${chip} -translate-x-3 -rotate-1 text-lg`}>
        <span className="text-grape-text">das</span> Buch
      </span>
    </div>
  );
}

/** Ba biển báo thật của Đức: nhường đường (205), đường ưu tiên (306), giới hạn 30 (274) */
function DrivingArt() {
  return (
    <svg viewBox="0 0 244 120" className="h-auto w-[82%] max-w-60">
      <path d="M12 26h68L46 86z" fill="#fff" stroke="#c81e1e" strokeWidth="9" strokeLinejoin="round" />
      <rect x="96" y="34" width="52" height="52" rx="5" transform="rotate(45 122 60)" fill="#fff" stroke="#10291d" strokeWidth="2" />
      <rect x="106" y="44" width="32" height="32" rx="2" transform="rotate(45 122 60)" fill="#facc15" />
      <circle cx="206" cy="60" r="29" fill="#fff" stroke="#c81e1e" strokeWidth="8" />
      <text x="206" y="69" textAnchor="middle" fontSize="25" fontWeight="800" fill="#10291d">
        30
      </text>
    </svg>
  );
}

function LidArt() {
  return (
    <div className="flex w-[78%] max-w-52 flex-col gap-2 text-sm font-semibold">
      {["Bonn", "Berlin", "München"].map((city) => {
        const right = city === "Berlin";
        return (
          <span
            key={city}
            className={`flex items-center justify-between rounded-xl border px-3 py-2 ${right ? "border-accent bg-card text-accent-text" : "border-line bg-card text-muted"}`}
          >
            {city}
            {right && <Check className="size-4" strokeWidth={3} />}
          </span>
        );
      })}
    </div>
  );
}

function GuideArt() {
  return (
    <ul className="flex w-[78%] max-w-52 flex-col gap-2.5 rounded-xl border border-line bg-card p-4 text-sm font-semibold">
      {["Anmeldung", "Steuer-ID", "Krankenkasse"].map((step, i) => (
        <li key={step} className="flex items-center gap-2.5">
          <span
            className={`inline-flex size-5 items-center justify-center rounded-md ${i < 2 ? "bg-accent-dark text-on-accent" : "border border-border"}`}
          >
            {i < 2 && <Check className="size-3.5" strokeWidth={3} />}
          </span>
          {step}
        </li>
      ))}
    </ul>
  );
}

type Section = { href: string; art: ReactNode; sec: Sec; title: string; sub: string };
const GUIDE_SECTION: Section = { href: "/cam-nang", art: <GuideArt />, sec: "guide", title: "Cẩm nang tại Đức", sub: "Thủ tục, cư trú, việc làm, nhà ở." };
const SECTIONS: Section[] = [
  { href: "/tieng-duc", art: <GermanArt />, sec: "de", title: "Học tiếng Đức", sub: "Video, ngữ pháp A1–B2 và từ vựng." },
  { href: "/lai-xe", art: <DrivingArt />, sec: "laixe", title: "Thi bằng lái xe", sub: "Hơn 1.700 câu, 13 hạng bằng." },
  { href: "/leben-in-deutschland", art: <LidArt />, sec: "lid", title: "Leben in Deutschland", sub: "300 câu chung và 10 câu của bang." },
  ...(SHOW_CAM_NANG ? [GUIDE_SECTION] : []),
];

const INSTALL_STEPS: { title: string; text: string }[] = [
  { title: "Mở Chrome Web Store", text: "Bấm “Cài tiện ích” ở trên. Dùng được trên Chrome, Edge, Brave, Cốc Cốc trên máy tính." },
  { title: "Bấm “Thêm vào Chrome”", text: "Chọn “Thêm tiện ích” trong hộp thoại xác nhận." },
  { title: "Ghim biểu tượng HalloVN", text: "Bấm hình mảnh ghép trên thanh công cụ rồi bấm ghim cạnh HalloVN để chỉnh giọng đọc, tốc độ." },
  { title: "Mở YouTube, bấm nút VI", text: "Nút VI nằm trên thanh điều khiển video, cạnh nút CC." },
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

export default function Home() {
  return (
    <main className={`${wrap} flex flex-col gap-14 pt-3 sm:gap-20 sm:pt-5`}>
      <JsonLd data={faqLd(HOME_FAQ)} />
      <Suspense fallback={<HomeSkeleton />}>
        <HomeContent />
      </Suspense>
    </main>
  );
}

async function HomeContent() {
  const user = await getCurrentUser();
  return (
    <>
      {user ? (
        <>
          <TodayPanel user={user} />
          <PicksNotice user={user} />
          <TopThree user={user} />
        </>
      ) : (
        <GuestIntro />
      )}

      <HomeRest showFaq={!user} />
    </>
  );
}

function GuestIntro() {
  const { hello, vi, de } = todayGreeting();
  return (
    <>
      {/* ── 1. Khối giới thiệu ── */}
      <section className="home-hero noel-hero on-band relative isolate overflow-hidden">
        <NoelHeroBeams />
        <div className="relative z-10 flex flex-col gap-9 px-6 py-9 sm:px-12 sm:py-12 lg:max-w-[64%] lg:gap-12 lg:py-14">
          <div className="flex flex-col items-start gap-5">
            <p className="text-sm leading-relaxed text-muted sm:text-base">
              <b className="block font-semibold text-foreground">{hello}, bạn!</b>
              <TodayDate vi={vi} de={de} />
            </p>
            <h1 className="noel-headline display">
              Học tiếng Đức <br />
              <span className="text-accent-text">bằng tiếng Việt.</span>
            </h1>
            <p className="max-w-[46ch] text-base leading-relaxed text-muted sm:text-lg">
              Học qua video thật, ôn bằng lái và Leben in Deutschland. Miễn phí.
            </p>
            <Link href="/tieng-duc" className={buttonVariants({ variant: "primary", size: "lg", className: "mt-1" })}>
              Bắt đầu học <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
        <div className="home-hero-art" aria-hidden>
          <span className="home-hero-disc" />
          <Mascot animated className="home-hero-mascot" />
          <span className="home-hero-word" data-n="1">Hallo!</span>
          <span className="home-hero-word" data-n="2">Xin chào!</span>
          <span className="home-hero-word" data-n="3">der Apfel</span>
        </div>
      </section>

      {/* ── 1b. Trả lời thử một câu thật ── */}

      <TryQuestion questions={teaserQuestions(5)} />
    </>
  );
}

function HomeRest({ showFaq }: { showFaq: boolean }) {
  return (
    <>
      {/* ── 2. Chọn nội dung học ── */}
      <section aria-labelledby="sec-learn" className="flex flex-col gap-6">
        <h2 id="sec-learn" className="home-title">
          Chọn nội dung học
        </h2>
        <ul className={`grid gap-4 ${SHOW_CAM_NANG ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}>
          {SECTIONS.map((s, i) => (
            <li key={s.href} className="rise-in flex" style={{ "--i": i } as CSSProperties}>
              <Link href={s.href} data-sec={s.sec} className="group card card-link flex w-full flex-col p-2.5">
                <span className="flex h-44 items-center justify-center overflow-hidden rounded-xl bg-sec-tile text-foreground" aria-hidden>
                  {s.art}
                </span>
                <span className="flex flex-1 flex-col gap-1.5 px-2.5 pt-4 pb-2">
                  <h3 className="font-display text-lg leading-snug font-bold tracking-[-0.025em]">{s.title}</h3>
                  <span className="text-sm leading-relaxed text-muted">{s.sub}</span>
                  <ArrowRight
                    className="mt-auto ml-auto size-5 text-sec-text transition-transform duration-200 group-hover:translate-x-1 motion-reduce:transition-none"
                    aria-hidden
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* ── 2b. Bài mới của Góc tiếng Đức ── */}
      <BlogTeaser titleClass="home-title" />

      {/* ── 3. Công cụ: app iPhone + tiện ích thuyết minh YouTube ── */}
      <section aria-labelledby="sec-tools" className="flex flex-col gap-6">
        <h2 id="sec-tools" className="home-title">
          Công cụ
        </h2>
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <div id="tai-app" className="card flex scroll-mt-20 flex-col items-start gap-5 p-6 sm:p-8 lg:self-stretch">
            <div className="flex flex-col gap-2">
              <h3 className="section-title">App HalloVN cho iPhone</h3>
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                Học tiếng Đức, lái xe và Leben in Deutschland trong một app.
              </p>
            </div>
            <a
              href={APP_STORE_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Tải ứng dụng HalloVN trên Apple App Store"
              className={buttonVariants({ variant: "ink", size: "lg", className: "mt-auto" })}
            >
              <AppleLogo className="size-5 shrink-0 fill-current" /> Tải trên App Store
            </a>
          </div>

          <div id="thuyet-minh" className="card flex scroll-mt-20 flex-col items-start gap-5 p-6 sm:p-8">
            <div className="flex flex-col gap-2">
              <h3 className="section-title">Xem YouTube có thuyết minh tiếng Việt</h3>
              <p className="text-[0.9375rem] leading-relaxed text-muted">
                Tiện ích Chrome cho máy tính. Trên điện thoại thì{" "}
                <Link href="/thuyet-minh" className="font-semibold text-accent-text underline-offset-4 hover:underline">
                  dán link tại đây
                </Link>
                .
              </p>
            </div>
            <a
              href={CHROME_EXTENSION_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "primary", size: "lg" })}
            >
              Cài tiện ích <ArrowUpRight className="size-4" aria-hidden />
            </a>
            <details className="group w-full">
              <summary className="flex min-h-10 w-fit cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-muted hover:text-foreground [&::-webkit-details-marker]:hidden">
                Cách cài
                <ChevronDown className="size-4 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none" aria-hidden />
              </summary>
              <ol className="flex flex-col gap-4 pt-3">
                {INSTALL_STEPS.map((s, i) => (
                  <li key={s.title} className="flex gap-3">
                    <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-bold text-accent-text tabular-nums">
                      {i + 1}
                    </span>
                    <span className="flex flex-col gap-0.5 text-sm leading-relaxed">
                      <b className="font-bold">{s.title}</b>
                      <span className="text-muted">{s.text}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </details>
          </div>
        </div>
      </section>

      {/* ── 4. Câu hỏi thường gặp (kèm FAQ JSON-LD ở đầu trang) ── */}
      {showFaq && (
        <section aria-labelledby="sec-faq" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-10">
          <h2 id="sec-faq" className="home-title">
            Câu hỏi thường gặp
          </h2>
          <div className="card flex flex-col divide-y divide-line px-5 pt-1 pb-2">
            {HOME_FAQ.map((f) => (
              <details key={f.q} className="faq-item group py-1.5">
                <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2 text-base font-semibold text-foreground">
                  <span>{f.q}</span>
                  <ChevronDown className="size-4 shrink-0 text-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
                </summary>
                <p className="max-w-[70ch] pb-4 text-[0.9375rem] leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
