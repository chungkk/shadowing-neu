import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { lockInfo } from "@/lib/access";
import type { User } from "@/lib/auth";

/** Trang chủ: nhắc người còn lượt chọn bài miễn phí */
export default function PicksNotice({ user }: { user: User }) {
  const { picksLeft } = lockInfo(user);
  if (!picksLeft) return null;
  return (
    <Link href="/tieng-duc/kho" data-sec="de" className="card card-link flex items-center gap-3.5 p-4 sm:px-5">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="font-semibold">Chọn {picksLeft} bài tiếng Đức miễn phí</span>
        <span className="text-sm text-muted">Lưu vào thư viện của bạn rồi học mãi</span>
      </span>
      <ArrowRight className="size-4 shrink-0 text-sec-text" aria-hidden />
    </Link>
  );
}
