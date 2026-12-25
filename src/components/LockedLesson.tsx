"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import type { LockInfo } from "@/lib/lesson-lock";
import { lessonThumb } from "@/lib/media";
import { emitPoints } from "@/lib/points";
import { lessonPath } from "@/lib/slug";
import { LoginLink } from "./auth/LoginDialog";
import { useConfirm } from "./ConfirmDialog";
import LevelBadge from "./LevelBadge";
import { ExpIcon } from "./PointsBadge";
import { Button, buttonVariants } from "./ui/Button";

const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Trang bài đang khoá: ảnh bìa mờ + đổi Exp để mở (khách → đăng nhập) + vài bài đang mở để học và kiếm Exp */
export default function LockedLesson({
  lesson,
  lock,
  openLessons,
}: {
  lesson: { id: number; title: string; level: string; videoId: string; coverUrl: string | null; description: string };
  lock: LockInfo;
  openLessons: { title: string; slug: string }[];
}) {
  const router = useRouter();
  const [ask, dialog] = useConfirm();
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");
  const missing = lock.price - lock.points;

  const unlock = async () => {
    const ok = await ask({
      title: `Đổi ${fmt(lock.price)} Exp để mở bài này?`,
      text: `Bạn đang có ${fmt(lock.points)} Exp, mở xong còn ${fmt(lock.points - lock.price)}. Bài đã mở thì học mãi.`,
      ok: `Đổi ${fmt(lock.price)} Exp`,
      icon: <Lock className="size-5" />,
    });
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      const r = await clientApi<{ lock: LockInfo }>(`/lessons/${lesson.id}/unlock`, { method: "POST" });
      emitPoints({ total: r.lock.points });
      startRefresh(() => router.refresh()); // server trả lại chính trang này với màn học
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page page-narrow" data-sec="de">
      <div className="card relative aspect-video overflow-hidden bg-card-2 p-0">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={lessonThumb(lesson, "hq")} alt="" className="size-full object-cover opacity-50 saturate-50" />
        <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
          <span className="flex size-14 items-center justify-center rounded-full border border-line bg-card text-foreground shadow-sm">
            <Lock className="size-6" />
          </span>
        </span>
      </div>

      <div className="flex items-start gap-3">
        <h1 className="page-title min-w-0 flex-1">{lesson.title}</h1>
        <LevelBadge level={lesson.level} className="mt-1.5 shrink-0" />
      </div>
      {lesson.description && <p className="text-sm whitespace-pre-line text-muted">{lesson.description}</p>}

      <section className="card flex flex-col gap-3 p-5 sm:p-6" aria-labelledby="lock-h">
        <h2 id="lock-h" className="section-title flex flex-wrap items-center gap-1.5">
          Bài này đang khoá · mở bằng <ExpIcon className="size-5" /> {fmt(lock.price)} Exp
        </h2>
        {!lock.loggedIn ? (
          <>
            <p className="text-sm text-muted">Đăng nhập để tích Exp khi chép chính tả, rồi dùng Exp mở bài bạn thích.</p>
            <LoginLink href="/login" className={buttonVariants({ variant: "primary", size: "lg", className: "self-start max-sm:w-full" })}>
              Đăng nhập / Đăng ký
            </LoginLink>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">
              Bạn đang có <b className="text-foreground tabular-nums">{fmt(lock.points)} Exp</b>.{" "}
              {missing > 0 ? "Chép đúng mỗi từ được ít nhất +1 Exp, luyện thêm ở các bài đang mở để đủ." : "Bài đã mở thì học mãi."}
            </p>
            <Button variant="primary" size="lg" disabled={busy || refreshing || missing > 0} onClick={unlock} className="self-start max-sm:w-full">
              {refreshing ? "Đang vào bài…" : busy ? "Đang mở…" : missing > 0 ? `Cần thêm ${fmt(missing)} Exp` : `Đổi ${fmt(lock.price)} Exp`}
            </Button>
          </>
        )}
        {error && (
          <p role="alert" className="alert alert-err">
            {error}
          </p>
        )}
      </section>

      {openLessons.length > 0 && (
        <section className="flex flex-col gap-2" aria-labelledby="lock-open-h">
          <h2 id="lock-open-h" className="label">
            Bài đang mở, học được ngay
          </h2>
          <div className="flex flex-wrap gap-2">
            {openLessons.map((l) => (
              <Link key={l.slug} href={lessonPath(l.slug)} className="chip hit-44 max-w-full">
                <span className="truncate">{l.title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {dialog}
    </div>
  );
}
