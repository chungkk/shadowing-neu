import Avatar from "@/components/Avatar";
import { ExpIcon } from "@/components/PointsBadge";
import { getLeaderboard, type User } from "@/lib/db";

const PODIUM = ["g-rank-1", "g-rank-2", "g-rank-3"];

/** 3 người nhiều Exp nhất (không tính admin). Chỉ đặt ở chỗ đã đăng nhập: chính sách bảo mật hứa tên và điểm chỉ người đăng nhập thấy */
export default function TopThree({ user }: { user: User }) {
  const { top } = getLeaderboard(user.id, 3);
  if (!top.length) return null;
  return (
    <section aria-labelledby="sec-top" className="flex flex-col gap-6">
      <h2 id="sec-top" className="home-title">
        Bảng xếp hạng
      </h2>
      <ol className="card divide-y divide-line overflow-hidden p-0">
        {top.map((r) => {
          const mine = r.id === user.id;
          return (
            <li key={r.id} aria-current={mine ? "true" : undefined} className={`flex min-h-14 items-center gap-3 px-4 py-2.5 ${mine ? "g-rank-me" : ""}`}>
              <span className={`g-rank ${PODIUM[r.rank - 1]}`}>{r.rank}</span>
              <Avatar user={{ id: r.id, name: r.name, avatarAt: mine ? user.avatarAt : null }} className="size-9 text-sm" />
              <span className="flex min-w-0 flex-1 items-center gap-2 font-semibold">
                <span className="truncate">{r.name}</span>
                {mine && <span className="badge badge-accent shrink-0">Bạn</span>}
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-gem tabular-nums">
                <ExpIcon className="size-4" /> {r.total.toLocaleString("vi-VN")} Exp
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
