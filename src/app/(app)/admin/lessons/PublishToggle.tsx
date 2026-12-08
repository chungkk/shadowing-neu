"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { Circle, CircleCheck, Loader2 } from "lucide-react";
import { useConfirm } from "@/components/ConfirmDialog";

function SubmitButton({
  published,
  onUnpublish,
}: {
  published: boolean;
  onUnpublish: () => void;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type={published ? "button" : "submit"}
      disabled={pending}
      onClick={published ? onUnpublish : undefined}
      title={published ? "Bấm để chuyển về bản nháp" : "Bấm để đăng công khai"}
      aria-pressed={published}
      className={`badge hit-44 min-h-7 cursor-pointer gap-1 px-2.5 transition-shadow hover:ring-1 hover:ring-current/40 disabled:cursor-wait disabled:opacity-70 ${
        published ? "badge-ok" : "badge-muted"
      }`}
    >
      {pending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden />
      ) : published ? (
        <CircleCheck className="size-3.5" aria-hidden />
      ) : (
        <Circle className="size-3.5" aria-hidden />
      )}
      {pending ? "Đang lưu…" : published ? "Đã đăng" : "Nháp"}
    </button>
  );
}

/** Nút bật/tắt trạng thái Đã đăng / Nháp: có trạng thái đang gửi và hỏi xác nhận trước khi gỡ bài đang đăng */
export default function PublishToggle({
  action,
  published,
  lessonTitle,
}: {
  action: () => Promise<void>;
  published: boolean;
  lessonTitle: string;
}) {
  const form = useRef<HTMLFormElement>(null);
  const [ask, dialog] = useConfirm();

  return (
    <form ref={form} action={action}>
      <SubmitButton
        published={published}
        onUnpublish={async () => {
          if (
            await ask({
              title: "Chuyển về bản nháp?",
              text: `Bài “${lessonTitle}” sẽ ẩn với người học cho tới khi đăng lại.`,
              ok: "Chuyển nháp",
            })
          ) {
            form.current?.requestSubmit();
          }
        }}
      />
      {dialog}
    </form>
  );
}
