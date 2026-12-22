import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { lastHealthReport } from "@/lib/health";
import { ListSkeleton } from "@/components/Skeleton";
import HealthClient from "./HealthClient";

async function HealthContent() {
  await requireAdmin();
  return <HealthClient initial={lastHealthReport()} />;
}

export default function AdminHealthPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <HealthContent />
    </Suspense>
  );
}
