import type { CSSProperties } from "react";
import { Crown } from "lucide-react";
import Avatar from "@/components/Avatar";
import { ExpIcon } from "@/components/PointsBadge";
import type { LeaderboardEntry, User } from "@/lib/db";

/** Người khác: từ đầu của tên + *** mờ (server chỉ gửi từ đầu, số dấu * không theo độ dài tên thật). Mình: tên đầy đủ */
export function RankName({ name, mine, className = "" }: { name: string; mine: boolean; className?: string }) {
  return (
    <span className={`flex min-w-0 items-baseline gap-1 ${className}`}>
      <span className="truncate">{name}</span>
      {!mine && (
        <span className="shrink-0 font-normal tracking-widest text-muted opacity-60" aria-hidden>
          ***
        </span>
      )}
    </span>
  );
}

/** Bục 3 người đứng đầu: hạng 1 ở giữa và cao nhất. Trong HTML vẫn theo thứ tự 1 → 2 → 3 cho trình đọc màn hình */
export default function RankPodium({ top, user }: { top: LeaderboardEntry[]; user: User }) {
  return (
    <ol className="g-podium">
      {top.slice(0, 3).map((r, i) => {
        const mine = r.id === user.id;
        return (
          <li key={r.id} data-place={i + 1} aria-current={mine ? "true" : undefined} className="g-podium-col rise-in" style={{ "--i": i } as CSSProperties}>
            {i === 0 && <Crown className="g-podium-crown" aria-hidden />}
            <Avatar user={{ id: r.id, name: r.name, avatarAt: mine ? user.avatarAt : null }} className={i === 0 ? "size-16 text-2xl" : "size-12 text-lg"} />
            <RankName name={r.name} mine={mine} className="mt-2 max-w-full text-sm font-bold sm:text-base" />
            <span className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-gem tabular-nums">
              <ExpIcon className="size-4" /> {r.total.toLocaleString("vi-VN")}
              <span className="sr-only"> Exp</span>
            </span>
            {mine && <span className="badge badge-accent mt-1">Bạn</span>}
            <span className="g-podium-step">
              <span className="sr-only">Hạng </span>
              {r.rank}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
