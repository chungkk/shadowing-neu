"use client";

import { useActionState, useState, useTransition } from "react";
import { Star } from "lucide-react";
import { deleteReviewAction, reviewAction, type DirFormState } from "@/app/(app)/cam-nang/danh-ba/actions";
import { Button } from "@/components/ui/Button";

type Own = { rating: number; text: string; status: "pending" | "published" | "rejected" } | null;

const STATUS: Record<NonNullable<Own>["status"], string> = {
  pending: "Đánh giá của bạn đang chờ kiểm duyệt.",
  published: "Đánh giá của bạn đang hiển thị.",
  rejected: "Đánh giá trước của bạn không được duyệt (vi phạm quy tắc). Bạn có thể viết lại.",
};

/** Viết / sửa đánh giá (đã đăng nhập) — chờ admin duyệt trước khi hiện */
export default function ReviewForm({ providerId, own }: { providerId: number; own: Own }) {
  const [state, action, saving] = useActionState<DirFormState, FormData>(reviewAction, {});
  const [rating, setRating] = useState(own?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const [deleting, startDelete] = useTransition();
  const shown = hover || rating;

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="providerId" value={providerId} />
      <input type="hidden" name="rating" value={rating || ""} />
      {own && !state.ok && <p className="alert alert-info text-xs sm:text-sm">{STATUS[own.status]}</p>}

      <fieldset className="flex flex-col gap-1.5">
        <legend className="text-sm font-medium text-foreground">Bạn chấm mấy sao?</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              className="hit-44 inline-flex items-center justify-center rounded-md p-1"
              aria-label={`${i} sao`}
              aria-pressed={rating === i}
              onMouseEnter={() => setHover(i)}
              onClick={() => setRating(i)}
            >
              <Star className={`size-6 ${i <= shown ? "fill-gold text-gold" : "text-border"}`} aria-hidden />
            </button>
          ))}
        </div>
      </fieldset>

      <label className="field">
        Trải nghiệm của bạn
        <textarea
          name="text"
          rows={4}
          minLength={20}
          maxLength={2000}
          defaultValue={own?.text ?? ""}
          required
          className="input min-h-24 py-2"
          placeholder="Bạn đã dùng dịch vụ gì, nói tiếng Việt có dễ trao đổi không, có đúng hẹn không…"
        />
        <span className="field-hint">
          Chỉ viết trải nghiệm thật của chính bạn. Không đăng thông tin cá nhân, sức khỏe của người khác hay lời lẽ xúc phạm — đánh giá được kiểm duyệt trước khi hiện.
        </span>
      </label>

      {state.error && <p className="field-error">{state.error}</p>}
      {state.ok && <p className="alert alert-ok text-sm">{state.ok}</p>}

      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={saving || !rating}>
          {saving ? "Đang gửi…" : own ? "Cập nhật đánh giá" : "Gửi đánh giá"}
        </Button>
        {own && (
          <Button variant="ghost" disabled={deleting} onClick={() => startDelete(() => deleteReviewAction(providerId))}>
            Xóa đánh giá của tôi
          </Button>
        )}
      </div>
    </form>
  );
}
