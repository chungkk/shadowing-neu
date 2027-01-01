"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Link2, LoaderCircle } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import type { OwnPending } from "@/lib/own-lesson";
import type { LessonAccess } from "@/lib/lesson-lock";
import { emitPoints } from "@/lib/points";
import { lessonPath } from "@/lib/slug";
import { extractVideoId } from "@/lib/youtube-id";
import { useConfirm } from "./ConfirmDialog";
import { Button, ButtonLink } from "./ui/Button";

const fmt = (n: number) => n.toLocaleString("vi-VN");
const POLL_MS = 20_000;
const STATE_TEXT = { working: "Đang lấy phụ đề…", polish: "Đang soát phụ đề và khớp giờ từng từ…" } as const;

type Status = { pending: OwnPending[]; points: number };
type Made = { started?: true; creatable?: true; slug?: string; title?: string; access?: LessonAccess };

/** Ô dán link YouTube + các bài đang được làm (tự hỏi lại server tới khi xong) */
export default function OwnLessonForm({ price, points, pending }: { price: number; points: number; pending: OwnPending[] }) {
  const router = useRouter();
  const [ask, dialog] = useConfirm();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [found, setFound] = useState<Made | null>(null);

  const key = JSON.stringify(pending);
  const keyRef = useRef(key);
  useEffect(() => {
    keyRef.current = key;
  }, [key]);
  const waiting = pending.some((p) => p.state !== "error");
  useEffect(() => {
    if (!waiting) return;
    const t = setInterval(() => {
      if (document.hidden) return;
      clientApi<Status>("/lessons/own")
        .then((s) => {
          if (JSON.stringify(s.pending) === keyRef.current) return;
          emitPoints({ total: s.points });
          router.refresh();
        })
        .catch(() => {});
    }, POLL_MS);
    return () => clearInterval(t);
  }, [waiting, router]);

  const submit = async (link: string) => {
    setError("");
    setFound(null);
    if (!extractVideoId(link)) return setError("Link YouTube không hợp lệ");
    setBusy(true);
    try {
      // Video đã có bài thì chỉ tới bài đó luôn, không hỏi dùng Exp
      if (price > 0) {
        const c = await clientApi<Made>("/lessons/own", { method: "POST", body: { url: link, check: true } });
        if (c.slug) return setFound(c);
        const ok = await ask({
          title: `Dùng ${fmt(price)} Exp tạo bài từ video này?`,
          text: `Bạn đang có ${fmt(points)} Exp. Chỉ trừ khi tạo được bài, và bài này chỉ mình bạn thấy.`,
          ok: `Dùng ${fmt(price)} Exp`,
          icon: <Link2 className="size-5" />,
        });
        if (!ok) return;
      }
      const r = await clientApi<Made>("/lessons/own", { method: "POST", body: { url: link } });
      if (r.slug) setFound(r);
      else {
        setUrl("");
        router.refresh();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const missing = price - points;
  return (
    <div className="card flex flex-col gap-3 p-4 sm:p-5">
      <form
        className="flex flex-col gap-2.5 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(url);
        }}
      >
        <div className="input-group min-w-0 flex-1">
          <input
            aria-label="Link video YouTube"
            aria-invalid={error ? true : undefined}
            aria-describedby="own-url-note"
            placeholder="Dán link video YouTube tiếng Đức"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setError("");
              setFound(null);
            }}
          />
        </div>
        <Button type="submit" variant="primary" disabled={busy || !url.trim()}>
          {busy ? "Đang kiểm tra…" : missing > 0 ? "Kiểm tra video" : price > 0 ? `Tạo bài · ${fmt(price)} Exp` : "Tạo bài"}
        </Button>
      </form>
      <p id="own-url-note" className="text-sm text-muted">
        Video dài tối đa 15 phút. Bài có Shadowing và Chính tả, chỉ mình bạn thấy. Học bài riêng không được cộng Exp.
        {missing > 0 && ` Tạo bài cần ${fmt(price)} Exp, bạn còn thiếu ${fmt(missing)}. Bạn vẫn kiểm tra được video đã có trong kho chưa.`}
      </p>
      {error && (
        <p role="alert" className="alert alert-err">
          {error}
        </p>
      )}
      {found?.slug && (
        <div role="status" className="alert alert-info flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p>{found.access === "unlocked" ? "Bài này có trong thư viện của bạn rồi" : "Video này có sẵn trong kho"}</p>
            <p className="font-semibold break-words">{found.title}</p>
          </div>
          <ButtonLink href={lessonPath(found.slug)} size="sm" variant="primary">
            {found.access === "locked" ? "Xem bài" : "Học ngay"}
          </ButtonLink>
        </div>
      )}
      {pending.length > 0 && (
        <ul className="flex flex-col divide-y divide-line border-t border-line" aria-live="polite">
          {pending.map((p) => (
            <li key={p.videoId} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-3 text-sm last:pb-0">
              {p.state !== "error" && <LoaderCircle className="size-4 shrink-0 animate-spin text-muted motion-reduce:animate-none" aria-hidden />}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{p.title}</p>
                <p className={p.state === "error" ? "text-red-400" : "text-muted"}>{p.state === "error" ? `${p.error} Chưa trừ Exp.` : STATE_TEXT[p.state]}</p>
              </div>
              {p.state === "error" && (
                <Button size="sm" disabled={busy || missing > 0} onClick={() => void submit(p.videoId)}>
                  Thử lại
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {waiting && <p className="text-sm text-muted">Thường mất khoảng 10 phút, lúc đông có thể lâu hơn. Bạn cứ học bài khác, xong sẽ có thông báo ở chuông.</p>}
      {dialog}
    </div>
  );
}
