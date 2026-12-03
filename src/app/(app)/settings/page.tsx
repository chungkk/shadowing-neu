import { Suspense } from "react";
import type { Metadata } from "next";
import { ChristmasSettingsIcon as SettingsIcon } from "@/components/FestiveIcons";
import PageHeader from "@/components/PageHeader";
import { envAdminEmail, requireUser } from "@/lib/auth";
import { accountStats } from "@/lib/account-stats";
import AccountStats from "@/components/AccountStats";
import SettingsForms from "@/components/SettingsForms";
import { SettingsSkeleton } from "@/components/Skeleton";
import { DrivingSettings, QuizPrefRows } from "@/components/laixe/Settings";
import { LidStateRow } from "@/components/lid/StatePicker";
import { classGroups, prefs } from "@/lib/laixe";
import { STATES, prefs as lidPrefs } from "@/lib/lid";

export const metadata: Metadata = {
  title: "Hồ sơ & cài đặt",
  robots: { index: false, follow: false },
};

async function Settings() {
  const user = await requireUser("/settings");
  const { cls } = await prefs();
  const lid = await lidPrefs();
  const stats = accountStats(user.id);
  return (
    <SettingsForms
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        admin: user.role === "admin",
        createdAt: user.createdAt,
        avatarAt: user.avatarAt,
        hasPassword: user.hasPassword,
      }}
      fixedAdmin={user.email === envAdminEmail()}
      points={stats.points}
      progress={<AccountStats stats={stats} />}
      driving={
        <>
          <DrivingSettings groups={classGroups()} current={cls} />
          <QuizPrefRows scope="lx" userId={user.id} />
        </>
      }
      lid={
        <>
          <LidStateRow states={STATES} current={lid.state.code} chosen={lid.chosen} />
          <QuizPrefRows scope="lid" userId={user.id} />
        </>
      }
    />
  );
}

export default function SettingsPage() {
  return (
    <main className="page max-w-5xl">
      <PageHeader sec="ink" compact icon={SettingsIcon} title="Hồ sơ & cài đặt" sub="Hồ sơ, tiến độ học, bảo mật tài khoản và dữ liệu của bạn." />
      <Suspense fallback={<SettingsSkeleton />}>
        <Settings />
      </Suspense>
    </main>
  );
}
