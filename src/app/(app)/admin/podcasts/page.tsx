import { Suspense } from "react";
import ChannelList from "../_components/ChannelList";
import { AdminSkeleton } from "@/components/Skeleton";

export default function PodcastsPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <ChannelList kind="podcast" />
    </Suspense>
  );
}
