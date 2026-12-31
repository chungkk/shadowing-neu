import Link from "next/link";
import { ArrowRight } from "lucide-react";
import RankPodium from "@/components/RankPodium";
import { getLeaderboard, type User } from "@/lib/db";

/** 3 người nhiều Exp nhất (không tính admin). Chỉ đặt ở chỗ đã đăng nhập: chính sách bảo mật hứa tên và điểm chỉ người đăng nhập thấy */
export default function TopThree({ user }: { user: User }) {
  const { top } = getLeaderboard(user.id, 3);
  if (!top.length) return null;
  return (
    <section aria-labelledby="sec-top" className="flex flex-col gap-6">
      <div className="flex items-end justify-between gap-4">
        <h2 id="sec-top" className="home-title">
          Bảng xếp hạng
        </h2>
        <Link href="/leaderboard" className="inline-flex min-h-10 shrink-0 items-center gap-1.5 text-sm font-semibold text-accent-text underline-offset-4 hover:underline">
          Xem top 10 <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <div className="card overflow-hidden p-0">
        <RankPodium top={top} user={user} />
      </div>
    </section>
  );
}
