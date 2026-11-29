"use client";

import { useActionState, useState } from "react";
import { saveTranscript } from "../actions";
import { Button, ButtonLink } from "@/components/ui/Button";

export default function TranscriptForm({
  videoId,
  storageKey,
  title,
  srt,
}: {
  videoId: string;
  storageKey: string;
  title: string;
  srt: string;
}) {
  const [state, action, saving] = useActionState(saveTranscript.bind(null, videoId, storageKey), {});
  // Giữ trong state: React 19 reset form sau khi gửi → lưu lỗi sẽ mất toàn bộ phần đã sửa
  const [titleValue, setTitle] = useState(title);
  const [srtValue, setSrt] = useState(srt);
  return (
    <form action={action} className="flex flex-col gap-4">
      <label className="field card text-sm">
        Tiêu đề
        <input name="title" className="input text-foreground" value={titleValue} onChange={(e) => setTitle(e.target.value)} required />
      </label>
      <label className="field card text-sm">
        Phụ đề (SRT) — sửa nội dung hoặc thời gian từng dòng
        <textarea name="srt" rows={20} className="input font-mono text-base text-foreground md:text-xs" value={srtValue} onChange={(e) => setSrt(e.target.value)} spellCheck={false} />
      </label>
      {state.error && (
        <p role="alert" className="alert alert-err">
          {state.error}
        </p>
      )}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 -mx-4 flex gap-2 border-t border-line bg-background/95 px-4 py-3 max-sm:*:flex-1 md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button type="submit" variant="primary" size="lg" disabled={saving}>
          {saving ? "Đang lưu…" : "Lưu phụ đề"}
        </Button>
        <ButtonLink href="/admin/transcripts" size="lg">
          Huỷ
        </ButtonLink>
      </div>
    </form>
  );
}
