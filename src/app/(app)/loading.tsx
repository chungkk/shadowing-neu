import { ListSkeleton } from "@/components/Skeleton";

/** Dự phòng cho trang chưa có khung riêng. Trang mới: đặt <Suspense> trong trang với khung đúng dáng (components/Skeleton.tsx) */
export default function Loading() {
  return (
    <main className="page">
      <ListSkeleton />
    </main>
  );
}
