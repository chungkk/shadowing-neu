"use client";

import { useState, useTransition } from "react";
import { postComment, removeOwnComment, reportComment } from "@/app/(app)/blog/actions";
import { useConfirm } from "@/components/ConfirmDialog";
import { Button, buttonVariants } from "@/components/ui/Button";
import { LoginLink } from "@/components/auth/LoginDialog";
import { blogPath } from "@/lib/blog-meta";

const MAX = 2000; // = COMMENT_MAX (lib/blog-comments.ts, chỉ server)

function CommentForm({ slug, parentId, label, onDone }: { slug: string; parentId: number | null; label: string; onDone?: () => void }) {
  const [body, setBody] = useState("");
  const [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  const [pending, start] = useTransition();
  const id = `binh-luan-moi-${parentId ?? "goc"}`;

  const send = () =>
    start(async () => {
      const r = await postComment({ slug, parentId, body }).catch(() => ({ error: "Không gửi được, kiểm tra mạng rồi thử lại nhé." }));
      setMsg(r);
      if ("error" in r && r.error) return;
      setBody("");
      onDone?.();
    });

  return (
    <form
      className="flex flex-col gap-2.5"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <label htmlFor={id} className="text-sm font-semibold text-foreground">
        {label}
      </label>
      <textarea id={id} value={body} onChange={(e) => setBody(e.target.value)} maxLength={MAX} rows={3} required autoFocus={parentId !== null} className="input w-full resize-y leading-relaxed" />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="primary" disabled={pending || body.trim().length < 2}>
          {pending ? "Đang gửi…" : "Gửi bình luận"}
        </Button>
        {onDone && (
          <Button variant="ghost" onClick={onDone}>
            Huỷ
          </Button>
        )}
        <p aria-live="polite" className={`text-sm ${msg.error ? "text-red-400" : "text-ok-text"}`}>
          {msg.error ?? msg.ok}
        </p>
      </div>
    </form>
  );
}

/** Ô viết bình luận mới; khách thấy lời mời đăng nhập */
export default function CommentBox({ slug, userName }: { slug: string; userName: string | null }) {
  if (userName === null)
    return (
      <p className="surface flex flex-wrap items-center justify-between gap-3 p-4 text-[0.9375rem] text-foreground">
        Đăng nhập để hỏi hoặc bình luận.
        <LoginLink href={`/login?next=${encodeURIComponent(blogPath(slug))}`} className={buttonVariants({ variant: "primary" })}>
          Đăng nhập
        </LoginLink>
      </p>
    );
  return (
    <div className="flex flex-col gap-2">
      <CommentForm slug={slug} parentId={null} label="Bạn muốn hỏi hay góp ý gì?" />
      <p className="text-sm text-muted">
        Mọi người sẽ thấy tên <b className="font-semibold text-foreground">{userName}</b> cạnh bình luận. Bạn xoá được bình luận của mình bất cứ lúc nào.
      </p>
    </div>
  );
}

const TOOL = "inline-flex min-h-10 cursor-pointer items-center font-semibold text-muted transition-colors hover:text-foreground disabled:opacity-60";

export function CommentTools({ id, slug, canReply, canDelete, canReport }: { id: number; slug: string; canReply: boolean; canDelete: boolean; canReport: boolean }) {
  const [open, setOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  const [ask, dialog] = useConfirm();

  const run = (action: (id: number) => Promise<{ error?: string; ok?: string }>) =>
    start(async () => {
      const r = await action(id).catch(() => ({ error: "Không làm được, thử lại nhé.", ok: undefined }));
      setMsg(r.error ?? r.ok ?? "");
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 text-sm">
        {canReply && (
          <button type="button" className={TOOL} aria-expanded={open} onClick={() => setOpen(!open)}>
            Trả lời
          </button>
        )}
        {canDelete && (
          <button
            type="button"
            className={TOOL}
            disabled={pending}
            onClick={async () => {
              if (await ask({ title: "Xoá bình luận?", text: "Bình luận sẽ mất hẳn, không lấy lại được.", ok: "Xoá", tone: "red" })) run(removeOwnComment);
            }}
          >
            Xoá
          </button>
        )}
        {canReport && !msg && (
          <button
            type="button"
            className={TOOL}
            disabled={pending}
            onClick={async () => {
              if (await ask({ title: "Báo cáo bình luận?", text: "HalloVN sẽ xem lại bình luận này. Dùng khi nó xúc phạm, lừa đảo hoặc là quảng cáo rác.", ok: "Báo cáo" })) run(reportComment);
            }}
          >
            Báo cáo
          </button>
        )}
        <span aria-live="polite" className="text-muted">
          {msg}
        </span>
      </div>
      {open && canReply && <CommentForm slug={slug} parentId={id} label="Câu trả lời của bạn" onDone={() => setOpen(false)} />}
      {dialog}
    </>
  );
}
