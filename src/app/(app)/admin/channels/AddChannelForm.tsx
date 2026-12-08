"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { addChannel } from "../actions";
import { Button } from "@/components/ui/Button";

/** Dán link / @handle kênh YouTube hoặc link RSS / Apple Podcasts → lưu kênh rồi chuyển sang trang video / tập của kênh.
 *  podcast: ô dán ở mục Podcast (chỉ đổi chữ — server nhận cả 2 loại, tự chuyển đúng mục) */
export default function AddChannelForm({ podcast = false }: { podcast?: boolean }) {
  const [state, action, pending] = useActionState(addChannel, {});
  return (
    <form action={action} className="card flex flex-col gap-2">
      <label className="field text-sm">
        {podcast ? "Thêm podcast" : "Thêm kênh"}
        <div className="flex gap-2 max-sm:flex-col">
          <input
            name="channel"
            className="input min-w-0 flex-1 text-foreground"
            placeholder={podcast ? "podcasts.apple.com/…/id1064423527 · link RSS" : "@EasyGerman · youtube.com/@…"}
            inputMode="url"
            required
          />
          <Button type="submit" variant="primary" className="shrink-0" disabled={pending}>
            <Plus className="size-4" aria-hidden />
            {pending ? (podcast ? "Đang đọc podcast…" : "Đang lấy kênh…") : podcast ? "Thêm podcast" : "Thêm kênh"}
          </Button>
        </div>
      </label>
      {state.error && (
        <p role="alert" className="alert alert-err">
          {state.error}
        </p>
      )}
    </form>
  );
}
