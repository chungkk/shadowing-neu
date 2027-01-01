"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronLeft, ExternalLink, Library, Lock } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import { FREE_PICKS, type LockInfo } from "@/lib/lesson-lock";
import { isPodcastId, lessonThumb } from "@/lib/media";
import { emitPoints } from "@/lib/points";
import { lessonPath } from "@/lib/slug";
import { LoginLink } from "./auth/LoginDialog";
import { useConfirm } from "./ConfirmDialog";
import LevelBadge from "./LevelBadge";
import { ExpIcon } from "./PointsBadge";
import { Button, buttonVariants } from "./ui/Button";

const fmt = (n: number) => n.toLocaleString("vi-VN");

/** Trang bài chưa có trong thư viện: ảnh bìa mờ + chọn miễn phí / đổi Exp để thêm (khách → đăng ký) + vài bài học được ngay để kiếm Exp */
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
  const free = lock.picksLeft > 0;
  const missing = lock.price - lock.points;

  const unlock = async () => {
    const ok = await ask(
      free
        ? {
            title: "Chọn bài này làm bài miễn phí?",
            text: `Bạn còn ${lock.picksLeft} lượt chọn. Chọn rồi thì không đổi sang bài khác được.`,
            ok: "Thêm vào thư viện",
            icon: <Library className="size-5" />,
          }
        : {
            title: `Dùng ${fmt(lock.price)} Exp thêm bài này?`,
            text: `Bạn đang có ${fmt(lock.points)} Exp, thêm xong còn ${fmt(lock.points - lock.price)}. Bài trong thư viện thì học mãi.`,
            ok: `Dùng ${fmt(lock.price)} Exp`,
            icon: <Library className="size-5" />,
          },
    );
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
      <Link href={lock.loggedIn ? "/tieng-duc/kho" : "/tieng-duc"} className="hit-44 inline-flex items-center gap-1 self-start text-sm font-bold text-muted hover:text-foreground">
        <ChevronLeft className="size-4" /> Kho bài
      </Link>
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
      {!isPodcastId(lesson.videoId) && (
        <a
          href={`https://www.youtube.com/watch?v=${lesson.videoId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="hit-44 inline-flex items-center gap-1.5 self-start text-sm font-semibold text-link hover:underline"
        >
          Xem thử trên YouTube <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}

      <section className="card flex flex-col gap-3 p-5 sm:p-6" aria-labelledby="lock-h">
        <h2 id="lock-h" className="section-title flex flex-wrap items-center gap-1.5">
          Bài này chưa có trong thư viện
        </h2>
        {!lock.loggedIn ? (
          <>
            <p className="text-sm text-muted">Đăng ký miễn phí để chọn {FREE_PICKS} bài vào thư viện của bạn. Sau đó tích Exp khi học để thêm bài khác.</p>
            <LoginLink href="/login" className={buttonVariants({ variant: "primary", size: "lg", className: "self-start max-sm:w-full" })}>
              Đăng nhập / Đăng ký
            </LoginLink>
          </>
        ) : free ? (
          <>
            <p className="text-sm text-muted">
              Bạn còn <b className="text-foreground tabular-nums">{lock.picksLeft} lượt</b> chọn bài miễn phí.
            </p>
            <Button variant="primary" size="lg" disabled={busy || refreshing} onClick={unlock} className="self-start max-sm:w-full">
              {refreshing ? "Đang vào bài…" : busy ? "Đang thêm…" : "Thêm miễn phí vào thư viện"}
            </Button>
          </>
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-1 text-sm text-muted">
              <ExpIcon className="size-4" /> Giá {fmt(lock.price)} Exp.
            </p>
            <p className="text-sm text-muted">
              Bạn đang có <b className="text-foreground tabular-nums">{fmt(lock.points)} Exp</b>.{" "}
              {missing > 0 ? "Chép đúng mỗi từ được ít nhất +1 Exp, luyện thêm ở các bài bạn đang có để đủ." : "Thêm rồi thì học mãi."}
            </p>
            <Button variant="primary" size="lg" disabled={busy || refreshing || missing > 0} onClick={unlock} className="self-start max-sm:w-full">
              {refreshing ? "Đang vào bài…" : busy ? "Đang thêm…" : missing > 0 ? `Cần thêm ${fmt(missing)} Exp` : `Thêm vào thư viện · ${fmt(lock.price)} Exp`}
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
            Bài học được ngay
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
