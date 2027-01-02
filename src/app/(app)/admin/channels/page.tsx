import { Suspense } from "react";
import ChannelList from "../_components/ChannelList";
import { AdminSkeleton } from "@/components/Skeleton";

export default function ChannelsPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ChannelList kind="youtube" />
    </Suspense>
  );
}
