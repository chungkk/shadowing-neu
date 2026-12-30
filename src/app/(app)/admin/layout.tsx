import { Suspense, type ReactNode } from "react";
import type { Metadata } from "next";
import { crawlAlertCount } from "@/lib/access-log";
import { getCurrentUser } from "@/lib/auth";
import { adminSidebarCounts } from "@/lib/db";
import { addingIds } from "@/lib/lesson-adding";
import AdminSidebar, { AdminSidebarSkeleton } from "./_components/AdminSidebar";

export const metadata: Metadata = {
  title: "Quản trị — HalloVN",
  robots: { index: false, follow: false },
};

async function AdminSidebarData() {
  const user = await getCurrentUser();
  if (user?.role !== "admin") return null;
  const counts = adminSidebarCounts();
  const adding = addingIds().size;
  return <AdminSidebar counts={{ ...counts, draftLessons: Math.max(0, counts.draftLessons - adding), addingLessons: adding, crawlAlerts: await crawlAlertCount() }} />;
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div data-sec="ink" className="theme-admin admin-shell flex w-full flex-1 flex-col text-foreground lg:flex-row">
      <Suspense fallback={<AdminSidebarSkeleton />}>
        <AdminSidebarData />
      </Suspense>
      <main className="mx-auto flex w-full max-w-[1320px] min-w-0 flex-1 flex-col gap-6 px-4 py-5 md:px-6 md:py-7 lg:px-8">
        {children}
      </main>
    </div>
  );
}
