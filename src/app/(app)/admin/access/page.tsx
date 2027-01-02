import { Suspense } from "react";
import Link from "next/link";
import { Coins, Lock, LockOpen, Sparkles, Trophy, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { earnableFreePoints } from "@/lib/access";
import { POINTS_CORRECT } from "@/lib/dictation";
import { getLeaderboard, lessonSalesStats, listLessons, ownLessonCount } from "@/lib/db";
import { FREE_PICKS, LESSON_PRICE } from "@/lib/lesson-lock";
import LevelBadge from "@/components/LevelBadge";
import { AdminSkeleton } from "@/components/Skeleton";
import AdminPageHeader from "../_components/AdminPageHeader";
import KpiCard from "../_components/KpiCard";
import SectionCard from "../_components/SectionCard";
import { ButtonLink } from "@/components/ui/Button";
import { ExpIcon } from "@/components/PointsBadge";

const fmt = (n: number) => n.toLocaleString("vi-VN");

async function AccessContent() {
  const admin = await requireAdmin();
  const lessons = listLessons({ includeDrafts: false });
  const earnable = earnableFreePoints();
  const openCount = lessons.filter((l) => l.open).length;
  const sales = lessonSalesStats();
  const board = getLeaderboard(admin.id, 10, true);

  const sorted = [...lessons].sort((a, b) => (b.wordCount ?? 0) - (a.wordCount ?? 0));

  return (
    <>
      <AdminPageHeader
        crumbs={[{ label: "Vận hành & Hệ thống" }, { label: "Khoá bài & Exp" }]}
        title="Khoá bài & Exp"
        description={`Người mới chọn ${FREE_PICKS} bài miễn phí vào thư viện, muốn thêm thì trả ${fmt(LESSON_PRICE)} Exp mỗi bài. Bài học thử thì ai cũng học được, kể cả khách. Bảng xếp hạng tính theo Exp kiếm được, mua bài không tụt hạng.`}
        actions={
          <ButtonLink href="/leaderboard" size="sm">
            <Trophy className="size-4" aria-hidden /> Xem bảng xếp hạng
          </ButtonLink>
        }
      />

      <SectionCard
        title="Bài học thử"
        aside={
          <ButtonLink href="/admin/lessons?f=locked" size="sm">
            <LockOpen className="size-4" aria-hidden /> Chọn bài học thử
          </ButtonLink>
        }
        description="Exp kiếm được khi chép chính tả: đúng 1 từ +1, chuỗi đúng liên tiếp thưởng tới +4/từ (3–4: +2, 5–9: +3, 10+: +4), sai hoặc bấm xem từ sẽ reset chuỗi, từ đã xem không được Exp. Shadowing không tính Exp."
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="badge badge-ok gap-1.5">
            <LockOpen className="size-3.5" aria-hidden /> {fmt(openCount)} bài học thử
          </span>
          <span className="badge badge-gold gap-1.5">
            <Lock className="size-3.5" aria-hidden /> {fmt(lessons.length - openCount)} bài trong kho
          </span>
          <span className="badge badge-muted">{fmt(sales.count)} lượt mua · {fmt(sales.spent)} Exp đã tiêu</span>
        </div>
      </SectionCard>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard tone="gem" label="Exp cơ bản từ bài học thử" value={earnable} sub={`Đủ thêm ${fmt(Math.floor(earnable / LESSON_PRICE))} bài`} icon={<Coins className="size-4" aria-hidden />} />
        <KpiCard tone="de" label="Học viên có hạng" value={board.players} sub="Có điểm chính tả > 0" icon={<Users className="size-4" aria-hidden />} href="/leaderboard" />
        <KpiCard tone="ink" label="Dẫn đầu hiện tại" value={board.top[0]?.total ?? 0} sub={board.top[0] ? board.top[0].name : "Chưa có ai"} icon={<Trophy className="size-4" aria-hidden />} href="/leaderboard" />
        <KpiCard tone="laixe" label="Bài riêng tự tạo" value={ownLessonCount()} sub="Không tính điểm xếp hạng" icon={<Sparkles className="size-4" aria-hidden />} />
      </div>

      <SectionCard
        title="Exp cơ bản theo từng bài học (chưa tính thưởng combo)"
        description={`Tổng cộng ${fmt(lessons.length)} bài đã đăng, sắp xếp theo lượng Exp cơ bản từ cao xuống thấp.`}
        aside={
          <Link href="/admin/lessons" className="text-xs font-semibold text-link hover:underline">
            Về danh sách bài học →
          </Link>
        }
        flush
      >
        {sorted.length ? (
          <ul className="divide-y divide-line">
            {sorted.map((l) => {
              const pts = (l.wordCount ?? 0) * POINTS_CORRECT;
              return (
                <li key={l.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5 transition-colors hover:bg-card-2/50">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <Link href={`/admin/${l.id}`} className="truncate text-sm font-semibold text-foreground hover:text-sec-text">
                      {l.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                      <LevelBadge level={l.level} className="text-[11px]" />
                      {l.channel && <span className="truncate">{l.channel}</span>}
                      <span className="font-mono tabular-nums">{l.sentenceCount} câu</span>
                    </div>
                  </div>
                  <span className="badge badge-gem font-mono tabular-nums">+{fmt(pts)} <ExpIcon className="size-3.5" /></span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="p-4 text-sm text-muted">Chưa có bài học nào đã đăng.</p>
        )}
      </SectionCard>
    </>
  );
}

export default function AdminAccessPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <AccessContent />
    </Suspense>
  );
}
