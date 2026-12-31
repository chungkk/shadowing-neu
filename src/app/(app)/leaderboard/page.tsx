import { Suspense } from "react";
import { ArrowRight, Keyboard, LogIn, TrendingDown, TrendingUp } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { getLeaderboard, weeklyPoints } from "@/lib/db";
import { berlinOffset } from "@/lib/tz";
import Avatar from "@/components/Avatar";
import { LoginLink } from "@/components/auth/LoginDialog";
import RankPodium, { RankName } from "@/components/RankPodium";
import Mascot from "@/components/Mascot";
import { ExpIcon } from "@/components/PointsBadge";
import { LeaderboardSkeleton } from "@/components/Skeleton";
import { ButtonLink, buttonVariants } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Bảng xếp hạng", robots: { index: false, follow: false } };

const fmt = (n: number) => n.toLocaleString("vi-VN");
/** Bảng chung chỉ mở khi có đủ người — ít hơn thì "xếp hạng" không có nghĩa, chỉ so với chính mình */
const MIN_PLAYERS = 10;

/** So với chính mình: Exp tuần này / tuần trước + 8 tuần gần nhất dạng cột */
function WeekCard({ userId }: { userId: number }) {
  const weeks = weeklyPoints(userId, berlinOffset(), 8);
  const now = weeks[weeks.length - 1];
  const prev = weeks[weeks.length - 2];
  const max = Math.max(1, ...weeks);
  const diff = now - prev;
  return (
    <section className="card flex flex-col gap-4 p-4 sm:p-5" aria-labelledby="lb-week">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 id="lb-week" className="text-sm font-semibold text-muted">
            Tuần này của bạn
          </h2>
          <p className="font-display text-3xl leading-none font-bold tracking-[-0.03em] tabular-nums">{fmt(now)} Exp</p>
        </div>
        {prev > 0 || now > 0 ? (
          <p className={`flex items-center gap-1.5 text-sm font-semibold ${diff >= 0 ? "text-ok-text" : "text-muted"}`}>
            {diff >= 0 ? <TrendingUp className="size-4" aria-hidden /> : <TrendingDown className="size-4" aria-hidden />}
            {diff === 0 ? "Bằng tuần trước" : `${diff > 0 ? "+" : "−"}${fmt(Math.abs(diff))} so với tuần trước`}
          </p>
        ) : (
          <p className="text-sm text-muted">Chép chính tả hoặc làm bài ngữ pháp để có Exp đầu tiên.</p>
        )}
      </div>
      {weeks.some((w) => w > 0) && (
        <>
          <div className="flex h-20 items-end gap-1.5" role="img" aria-label={`Exp 8 tuần gần nhất: ${weeks.join(", ")}`}>
            {weeks.map((w, i) => (
              <span
                key={i}
                className={`flex-1 rounded-t-md ${i === weeks.length - 1 ? "bg-accent" : "bg-[var(--card-2)]"}`}
                style={{ height: `${Math.max(6, (Math.max(0, w) / max) * 100)}%` }}
              />
            ))}
          </div>
          <p className="-mt-2 flex justify-between text-xs text-muted">
            <span>8 tuần trước</span>
            <span>Tuần này</span>
          </p>
        </>
      )}
    </section>
  );
}

async function Board() {
  const user = await getCurrentUser();
  const { top, me, players } = getLeaderboard(user?.id ?? 0);
  const open = players >= MIN_PLAYERS;
  // Người ngay trên mình trong danh sách; đang ngoài top → người cuối bảng
  const ahead = me.rank !== null ? top.findLast((r) => r.total > me.total) : undefined;
  return (
    <>
      {user && <WeekCard userId={user.id} />}

      {user ? (
        <section className="card flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:p-5" aria-label="Hạng của bạn">
          <Avatar user={user} className="size-12 text-lg" />
          <div className="min-w-0 flex-1">
            {!open ? (
              <>
                <p className="text-lg leading-tight font-bold">Tổng Exp của bạn</p>
                <p className="mt-0.5 text-sm text-muted">Bảng xếp hạng chung mở khi có đủ {MIN_PLAYERS} học viên.</p>
              </>
            ) : me.rank === null ? (
              <>
                <p className="text-lg leading-tight font-bold">Chưa có hạng</p>
                <p className="mt-0.5 text-sm text-muted">Chép chính tả đúng để tích Exp và lên bảng xếp hạng.</p>
              </>
            ) : (
              <>
                <p className="font-display text-3xl leading-none font-bold tracking-[-0.03em] tabular-nums">#{fmt(me.rank)}</p>
                <p className="mt-1 text-xs font-medium text-muted">Hạng hiện tại của bạn · trong {fmt(players)} học viên</p>
                {ahead && (
                  <p className="mt-1.5 text-sm font-semibold">
                    Còn {fmt(ahead.total - me.total + 1)} Exp nữa là vượt {ahead.name}
                    {(me.rank ?? 0) > top.length && `, vào top ${top.length}`}
                  </p>
                )}
              </>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            <span className="badge badge-gem shrink-0 gap-1.5 px-3 py-1.5 text-sm tabular-nums max-sm:justify-center">
              <ExpIcon className="size-4" /> {fmt(me.total)}
            </span>
            {me.rank === null && (
              <ButtonLink href="/tieng-duc" variant="primary" size="sm" className="max-sm:flex-1">
                Luyện chép chính tả ngay <ArrowRight className="size-4" />
              </ButtonLink>
            )}
          </div>
        </section>
      ) : (
        <section className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5" aria-label="Tham gia bảng xếp hạng">
          <div className="min-w-0 flex-1">
            <p className="text-base leading-snug font-bold text-foreground">
              Đăng nhập &amp; luyện chép chính tả để ghi tên lên bảng xếp hạng
            </p>
            <p className="mt-1 text-sm text-muted">
              Tích Exp qua từng câu tiếng Đức{open ? ` và đua Top cùng ${fmt(players)} học viên` : ""}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <LoginLink href="/login?next=/leaderboard" className={buttonVariants({ variant: "primary", className: "max-sm:flex-1" })}>
              <LogIn className="size-4" /> Đăng nhập
            </LoginLink>
            <ButtonLink href="/tieng-duc" variant="soft" className="max-sm:flex-1">
              <Keyboard className="size-4" /> Luyện chép chính tả ngay
            </ButtonLink>
          </div>
        </section>
      )}

      {!user ? null : !open ? (
        <div className="card empty">
          <Mascot className="size-16" />
          <p className="text-base font-semibold text-foreground">Bảng xếp hạng chung sắp mở</p>
          <p className="text-sm">Khi có đủ {MIN_PLAYERS} học viên tích Exp, bảng sẽ hiện ở đây. Trong lúc chờ, hãy vượt chính mình của tuần trước.</p>
        </div>
      ) : top.length === 0 ? (
        <div className="card empty">
          <Mascot className="size-16" />
          <p className="text-base font-semibold text-foreground">Chưa có ai trên bảng xếp hạng</p>
          <p className="text-sm">Chép chính tả đúng để tích Exp và trở thành người đầu tiên.</p>
          <ButtonLink href="/tieng-duc" variant="primary">
            Luyện chép chính tả ngay <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <RankPodium top={top} user={user} />
          <ol className="divide-y divide-line border-t border-line">
            {top.slice(3).map((r) => {
              const mine = r.id === user.id;
              return (
                <li
                  key={r.id}
                  aria-current={mine ? "true" : undefined}
                  className={`flex min-h-14 items-center gap-3 px-4 py-2.5 ${mine ? "g-rank-me" : ""}`}
                >
                  <span className="g-rank text-muted">{r.rank}</span>
                  <Avatar user={{ id: r.id, name: r.name, avatarAt: mine ? user.avatarAt : null }} className="size-9 text-sm" />
                  <span className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold sm:text-[0.9375rem]">
                    <RankName name={r.name} mine={mine} />
                    {mine && <span className="badge badge-accent shrink-0">Bạn</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-gem tabular-nums">
                    <ExpIcon className="size-4" /> {fmt(r.total)}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </>
  );
}

export default function LeaderboardPage() {
  return (
    <main className="page page-narrow" data-sec="de">
      <PageHeader
        sec="de"
        compact
        title="Bảng xếp hạng"
        sub="Xếp theo tổng Exp. Chép chính tả: đúng 1 từ +1, chuỗi đúng liên tiếp thưởng tới +4/từ, từ bấm xem không được Exp. Ngữ pháp: đạt 80% bài tập được +2 mỗi câu đúng, mỗi bài một lần."
      />
      <Suspense fallback={<LeaderboardSkeleton />}>
        <Board />
      </Suspense>
    </main>
  );
}
