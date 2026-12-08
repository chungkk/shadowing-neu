"use client";

import { useActionState, useState } from "react";
import { Bot, Save } from "lucide-react";
import type { AutoPostConfig } from "@/lib/db";
import type { AutoPostState } from "../../actions";
import { Button } from "@/components/ui/Button";

/** Cấu hình "Tự động đăng bài" của 1 kênh: bật/tắt, cấp độ, đăng ngay hay nháp, Chính tả, Whisper, giới hạn độ dài video */
export default function AutoPostForm({
  config,
  levels,
  action,
  podcast = false,
}: {
  config: AutoPostConfig;
  podcast?: boolean; // kênh podcast (RSS) → chữ "tập", phụ đề từ transcript trong RSS
  levels: readonly string[];
  action: (state: AutoPostState, formData: FormData) => Promise<AutoPostState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [enabled, setEnabled] = useState(config.enabled);
  const [dirty, setDirty] = useState(false);
  const mins = (s: number) => (s ? String(Math.round((s / 60) * 10) / 10) : "");

  return (
    <form action={formAction} onChange={() => setDirty(true)} onSubmit={() => setDirty(false)} className="flex flex-col gap-3">
      <label className="check text-sm font-bold text-foreground">
        <input type="checkbox" name="enabled" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
        <Bot className="size-4 text-muted" aria-hidden />
        Tự động đăng {podcast ? "tập" : "video"} mới của kênh thành bài học
      </label>

      <fieldset className={`flex flex-col gap-3 transition-opacity ${enabled ? "" : "opacity-55"}`}>
        <div className="flex flex-wrap items-end gap-3">
          <label className="field text-sm">
            Cấp độ
            <select name="level" defaultValue={config.level} className="input w-auto py-1.5">
              {levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="field text-sm">
            Dài tối thiểu (phút)
            <input name="minMin" type="number" min="0" step="0.5" inputMode="decimal" defaultValue={mins(config.minSec)} placeholder="không giới hạn" className="input w-36 py-1.5" />
          </label>
          <label className="field text-sm">
            Dài tối đa (phút)
            <input name="maxMin" type="number" min="0" step="0.5" inputMode="decimal" defaultValue={mins(config.maxSec)} placeholder="không giới hạn" className="input w-36 py-1.5" />
          </label>
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="check text-sm text-foreground">
            <input type="checkbox" name="published" defaultChecked={config.published} />
            Đăng công khai ngay (bỏ chọn = lưu nháp để mình duyệt trước)
          </label>
          <label className="check text-sm text-foreground">
            <input type="checkbox" name="dictation" defaultChecked={config.dictation} />
            Cho luyện Chính tả (Dictation)
          </label>
          <label className="check text-sm text-foreground">
            <input type="checkbox" name="whisper" defaultChecked={config.whisper} />
            {podcast
              ? "Tập chưa có transcript tiếng Đức trong RSS → tạo ngay bằng Whisper (tốn phí). Bỏ chọn = chờ RSS có transcript rồi mới đăng"
              : "Video chưa có phụ đề tiếng Đức → tạo ngay bằng Whisper (tốn phí). Bỏ chọn = chờ YouTube có phụ đề rồi mới đăng"}
          </label>
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" size="sm" disabled={pending}>
          <Save className="size-3.5" aria-hidden />
          {pending ? "Đang lưu…" : "Lưu cài đặt"}
        </Button>
        {state.error && (
          <p role="alert" className="text-sm text-red-400">
            {state.error}
          </p>
        )}
        {state.saved && !dirty && !state.error && <p className="text-sm text-ok-text">Đã lưu.</p>}
      </div>
    </form>
  );
}
