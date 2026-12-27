"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Star } from "lucide-react";
import { rateBlogPost } from "@/app/(app)/blog/actions";
import { formatStars } from "@/lib/blog-meta";

export default function RatingStars({ slug, mine, rating }: { slug: string; mine: number | null; rating: { avg: number; count: number } }) {
  const [picked, setPicked] = useOptimistic(mine);
  const [hover, setHover] = useState(0);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const lit = hover || picked || 0;

  const rate = (stars: number) =>
    start(async () => {
      setPicked(stars);
      const r = await rateBlogPost(slug, stars).catch(() => ({ error: "Không gửi được, kiểm tra mạng rồi thử lại nhé." }));
      setError(r.error ?? "");
    });

  return (
    <section id="danh-gia" aria-labelledby="tieu-de-danh-gia" className="surface flex scroll-mt-20 flex-wrap items-center justify-between gap-x-6 gap-y-2 p-4 sm:px-6">
      <div className="flex flex-col gap-0.5">
        <h2 id="tieu-de-danh-gia" className="text-base font-bold text-foreground">
          Bạn chấm bài này mấy sao?
        </h2>
        <p aria-live="polite" className={`text-sm ${error ? "text-red-400" : "text-muted"}`}>
          {error || (picked ? `Bạn chấm ${picked} sao. ` : "")}
          {!error && (rating.count ? `Trung bình ${formatStars(rating.avg)} / 5 từ ${rating.count.toLocaleString("vi-VN")} lượt chấm` : picked ? "" : "Chưa ai chấm, không cần đăng nhập")}
        </p>
      </div>
      <div role="group" aria-labelledby="tieu-de-danh-gia" className="-mx-2 flex" onPointerLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} sao`}
            aria-pressed={picked === n}
            disabled={pending}
            onClick={() => rate(n)}
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(n)}
            className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full"
          >
            <Star className={`size-7 transition-colors ${n <= lit ? "fill-gold text-gold" : "text-muted"}`} strokeWidth={1.75} aria-hidden />
          </button>
        ))}
      </div>
    </section>
  );
}
