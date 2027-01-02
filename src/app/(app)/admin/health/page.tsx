import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { alignFailures } from "@/lib/db";
import { lastHealthReport } from "@/lib/health";
import { AdminSkeleton } from "@/components/Skeleton";
import HealthClient from "./HealthClient";

async function HealthContent() {
  await requireAdmin();
  return <HealthClient initial={lastHealthReport()} initialFailed={alignFailures()} />;
}

export default function AdminHealthPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <HealthContent />
    </Suspense>
  );
}
