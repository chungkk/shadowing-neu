import { cache } from "react";
import { getCurrentUser } from "@/lib/auth";
import { dueCount, getPoints, streakInfo } from "@/lib/db";
import PointsBadge, { StreakBadge } from "./PointsBadge";
import NotificationBell from "./NotificationBell";
import { sqliteTime } from "@/lib/notifications";
import { LoginLink } from "./auth/LoginDialog";
import Sidebar, { DeutschOnly, HeaderNav, UserDropdown } from "./Sidebar";
import { ButtonLink, buttonVariants } from "@/components/ui/Button";

const getDueCount = cache((userId: number) => dueCount(userId));

/** Thanh dưới đáy (điện thoại) có thông tin người dùng */
export async function SidebarWithUser() {
  const user = await getCurrentUser();
  return <Sidebar user={user && { id: user.id, name: user.name, role: user.role, avatarAt: user.avatarAt }} due={user ? getDueCount(user.id) : 0} />;
}

/** Lối tắt thanh trên cùng (máy tính) */
export async function HeaderNavWithUser() {
  const user = await getCurrentUser();
  return <HeaderNav due={user ? getDueCount(user.id) : 0} />;
}

/** Góc phải thanh trên cùng */
export default async function UserMenu() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2">
        <LoginLink href="/login" className={buttonVariants({ variant: "ghost", size: "sm", className: "text-foreground" })}>
          Đăng nhập
        </LoginLink>
        <ButtonLink href="/tieng-duc" variant="inverse" size="sm" className="max-sm:hidden">
          Bắt đầu học
        </ButtonLink>
      </div>
    );
  }
  const due = getDueCount(user.id);
  return (
    <div className="flex items-center gap-1.5 sm:gap-2.5">
      <DeutschOnly>
        <StreakBadge userId={user.id} initial={streakInfo(user.id, 0).streak} />
        <PointsBadge initial={getPoints(user.id).total} />
      </DeutschOnly>
      <NotificationBell
        user={{ id: user.id, name: user.name, createdAt: sqliteTime(user.createdAt) }}
        due={due}
        day={new Date().toISOString().slice(0, 10)}
      />
      <UserDropdown user={{ id: user.id, name: user.name, role: user.role, avatarAt: user.avatarAt }} due={due} />
    </div>
  );
}
