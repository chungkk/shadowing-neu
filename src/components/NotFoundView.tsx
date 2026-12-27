import Link from "next/link";
import { ArrowRight, BookMarked, Car, Compass, GraduationCap, Landmark, Languages, MessageCircle } from "lucide-react";
import Mascot from "@/components/Mascot";
import NotFoundPhrase from "@/components/NotFoundPhrase";
import { SHOW_CAM_NANG } from "@/lib/site";
import { ButtonLink } from "@/components/ui/Button";

const PLACES = [
  { href: "/tieng-duc", label: "Tiếng Đức – bài học video", icon: Languages },
  { href: "/ngu-phap", label: "Ngữ pháp tiếng Đức A1–B2", icon: GraduationCap },
  { href: "/vocab", label: "Kho từ vựng A1–C1", icon: BookMarked },
  { href: "/blog", label: "Góc tiếng Đức", icon: MessageCircle },
  { href: "/lai-xe", label: "Lý thuyết lái xe Đức", icon: Car },
  { href: "/leben-in-deutschland", label: "Leben in Deutschland", icon: Landmark },
  ...(SHOW_CAM_NANG ? [{ href: "/cam-nang", label: "Cẩm nang cuộc sống tại Đức", icon: Compass }] : []),
];

/** Nội dung trang 404 dùng chung (app/(app)/not-found.tsx + app/global-not-found.tsx): tắc kè đứng thay số 0 */
export default function NotFoundView() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-10 text-center sm:py-14">
      <p
        aria-hidden
        className="flex items-center font-display text-[clamp(4.5rem,22vw,6rem)] leading-none font-extrabold tracking-[-0.04em] text-foreground tabular-nums"
      >
        4
        <span className="relative mx-[0.04em] inline-flex size-[1.05em] items-center justify-center">
          <span className="absolute inset-[8%] rounded-full bg-accent/12" />
          <Mascot animated className="relative size-full -translate-y-[4%]" />
        </span>
        4
      </p>

      <h1 className="page-title mt-6 text-balance">Ối, trang này lạc mất rồi!</h1>
      <p className="mt-2 text-sm leading-relaxed text-pretty text-muted sm:text-base">
        Tắc kè đã lục khắp nơi mà vẫn không thấy. Có thể đường dẫn đã đổi hoặc nội dung đã được chuyển đi.
      </p>

      <ButtonLink href="/" variant="primary" className="mt-6 sm:px-8 max-sm:w-full">
        Về trang chủ
      </ButtonLink>

      <nav aria-label="Đi tới khu học" className="mt-8 w-full text-left">
        <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-card">
          {PLACES.map((p) => (
            <li key={p.href}>
              <Link
                href={p.href}
                className="group flex min-h-12 items-center gap-3 px-4 py-2.5 text-sm font-medium transition-colors hover:bg-card-2 focus-visible:bg-card-2"
              >
                <p.icon className="size-4 shrink-0 text-muted group-hover:text-foreground" aria-hidden />
                <span className="flex-1">{p.label}</span>
                <ArrowRight
                  className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-foreground motion-reduce:transition-none"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-4 w-full">
        <NotFoundPhrase />
      </div>
    </main>
  );
}
