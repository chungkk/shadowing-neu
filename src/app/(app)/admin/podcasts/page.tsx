import { Suspense } from "react";
import ChannelList from "../_components/ChannelList";
import { ListSkeleton } from "@/components/Skeleton";

export default function PodcastsPage() {
  return (
    <Suspense fallback={<ListSkeleton />}>
      <ChannelList kind="podcast" />
    </Suspense>
  );
}
