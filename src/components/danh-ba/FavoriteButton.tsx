"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { toggleFavoriteAction } from "@/app/(app)/cam-nang/danh-ba/actions";
import { Button } from "@/components/ui/Button";

/** Lưu hồ sơ vào danh sách của tôi (chưa đăng nhập → sang trang đăng nhập rồi quay lại) */
export default function FavoriteButton({ providerId, initial, loginHref }: { providerId: number; initial: boolean; loginHref: string }) {
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant={saved ? "primary" : "default"}
      aria-pressed={saved}
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await toggleFavoriteAction(providerId);
          if (r.login) router.push(loginHref);
          else if (r.saved !== undefined) setSaved(r.saved);
        })
      }
    >
      {saved ? <BookmarkCheck className="size-4" aria-hidden /> : <Bookmark className="size-4" aria-hidden />}
      {saved ? "Đã lưu" : "Lưu"}
    </Button>
  );
}
