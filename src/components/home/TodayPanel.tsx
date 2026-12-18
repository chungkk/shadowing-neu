import Link from "next/link";
import { ArrowRight, Flame, Sparkles } from "lucide-react";
import Mascot from "@/components/Mascot";
import { buttonVariants } from "@/components/ui/Button";
import { getPoints, streakInfo, type User } from "@/lib/db";
import { listReminders, type Reminder, type ReminderSection } from "@/lib/reminders";

const SECTION: Record<ReminderSection, string> = {
  de: "Tiếng Đức",
  laixe: "Lái xe",
  lid: "Leben in DE",
};

/** Lệch giờ Đức so với UTC theo quy ước Date.getTimezoneOffset() (giờ đông: -60, giờ hè: -120) — người học ở Đức */
function berlinOffset(now = new Date()): number {
  const name = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Berlin",
    timeZoneName: "shortOffset",
  })
    .formatToParts(now)
    .find((p) => p.type === "timeZoneName")?.value;
  const m = name?.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!m) return 0;
  const mins = Number(m[2]) * 60 + Number(m[3] ?? 0);
  return m[1] === "+" ? -mins : mins;
}

/** Tên gọi: chữ cuối của họ tên (tên riêng trong tên tiếng Việt) */
const callName = (name: string) => name.trim().split(/\s+/).pop() || name;

type Task = Pick<Reminder, "section" | "title" | "detail" | "href" | "percent">;

/** Chưa có việc nào đang chờ: gợi ý 3 lối vào đầu tiên */
const STARTERS: (Task & { id: string })[] = [
  { id: "s-de", section: "de", title: "Chọn một video theo trình độ", detail: "Nghe từng câu, nói theo, chép chính tả", href: "/tieng-duc" },
  { id: "s-laixe", section: "laixe", title: "Học lý thuyết theo chủ đề", detail: "Câu hỏi chính thức, có tiếng Việt", href: "/lai-xe/hoc" },
  { id: "s-lid", section: "lid", title: "Ôn 300 câu chung", detail: "Có bản dịch và giải thích", href: "/leben-in-deutschland/chu-de" },
];

function TaskRow({ r }: { r: Task }) {
  return (
    <li>
      <Link
        href={r.href}
        className="group flex min-h-14 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--card)] motion-reduce:transition-none"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-xs font-semibold tracking-wide text-accent-text uppercase">{SECTION[r.section]}</span>
          <span className="truncate text-[0.9375rem] font-semibold">{r.title}</span>
          {r.percent ? (
            <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-[var(--card-2)]">
              <span className="block h-full rounded-full bg-[var(--band-accent)]" style={{ width: `${r.percent}%` }} />
            </span>
          ) : (
            <span className="truncate text-sm text-muted">{r.detail}</span>
          )}
        </span>
        <ArrowRight className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
      </Link>
    </li>
  );
}

/**
 * Trang chủ của người đã đăng nhập: thay khối giới thiệu bằng "Hôm nay" — chuỗi ngày, Exp hôm nay,
 * một nút Tiếp tục (việc gấp nhất trong danh sách nhắc) và tối đa 3 việc đang chờ. Linh vật đổi dáng theo trạng thái.
 */
export default function TodayPanel({ user }: { user: User }) {
  const tz = berlinOffset();
  const { streak, studiedToday } = streakInfo(user.id, tz);
  const points = getPoints(user.id, tz);
  const { reminders, started } = listReminders(user.id, tz);
  const [next, ...rest] = reminders.filter((r) => r.kind !== "streak");
  const others: (Task & { id: string })[] = rest.slice(0, 3);
  const fresh = !others.length;
  const list = fresh ? STARTERS : others;

  const sub = studiedToday
    ? streak > 1
      ? `Hôm nay bạn đã học, chuỗi ${streak} ngày vẫn giữ.`
      : "Hôm nay bạn đã học rồi. Giỏi lắm!"
    : streak > 0
      ? `Học một chút để giữ chuỗi ${streak} ngày.`
      : started
        ? "Hôm nay học gì nào?"
        : "Bắt đầu bài đầu tiên nhé.";
  const mood = studiedToday ? "mascot-wow" : streak > 0 ? "mascot-think" : "";

  return (
    <section aria-labelledby="sec-today" className="home-hero on-band relative isolate overflow-hidden">
      <div className="relative z-10 grid gap-8 px-6 py-8 sm:px-10 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
        <div className="flex flex-col items-start gap-5">
          <div className="flex items-center gap-4">
            <Mascot animated className={`size-20 sm:size-24 ${mood}`} />
            <div className="flex flex-col gap-1">
              <h1 id="sec-today" className="home-title text-white">
                Chào {callName(user.name)}
              </h1>
              <p className="text-base text-muted">{sub}</p>
            </div>
          </div>

          <ul className="flex flex-wrap gap-2 text-sm font-semibold">
            {streak > 0 && (
              <li className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card)] px-3 py-1.5 tabular-nums">
                <Flame className="size-4 text-[var(--band-accent)]" aria-hidden /> {streak} ngày liên tiếp
              </li>
            )}
            {points.today > 0 && (
              <li className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card)] px-3 py-1.5 tabular-nums">
                <Sparkles className="size-4 text-[var(--band-accent)]" aria-hidden /> +{points.today} Exp hôm nay
              </li>
            )}
            {points.total > 0 && (
              <li className="inline-flex items-center gap-1.5 rounded-full bg-[var(--card)] px-3 py-1.5 tabular-nums">
                {points.total.toLocaleString("vi-VN")} Exp
              </li>
            )}
          </ul>

          {next ? (
            <Link
              href={next.href}
              className={buttonVariants({
                variant: "primary",
                size: "lg",
                className: "h-auto min-h-12 max-w-full py-2.5",
              })}
            >
              <span className="flex min-w-0 flex-col items-start text-left">
                <span className="text-xs font-semibold opacity-75">Tiếp tục · {SECTION[next.section]}</span>
                <span className="truncate">{next.title}</span>
              </span>
              <ArrowRight className="size-4 shrink-0" aria-hidden />
            </Link>
          ) : (
            <Link href="/tieng-duc" className={buttonVariants({ variant: "primary", size: "lg" })}>
              Bắt đầu học <ArrowRight className="size-4" aria-hidden />
            </Link>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h2 className="px-3 text-sm font-semibold text-muted">{fresh ? "Bắt đầu từ đây" : "Đang chờ bạn"}</h2>
          <ul className="flex flex-col gap-1">
            {list.map((r) => (
              <TaskRow key={r.id} r={r} />
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
