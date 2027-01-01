"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Library } from "lucide-react";
import { clientApi } from "@/lib/client-api";
import { isPodcastId, lessonThumb } from "@/lib/media";
import { useConfirm } from "./ConfirmDialog";
import { formatDuration, type LessonItem, SectionHeader } from "./LessonGrid";
import LevelBadge from "./LevelBadge";
import { Button } from "./ui/Button";

const PAGE = 12;

/** Người mới chọn `left` bài miễn phí từ kho vào thư viện. Chọn rồi không đổi được nên có bước xác nhận */
export default function LibraryPicker({ lessons, left }: { lessons: LessonItem[]; left: number }) {
  const router = useRouter();
  const [ask, dialog] = useConfirm();
  const levels = [...new Set(lessons.map((l) => l.level))].sort();
  const [level, setLevel] = useState(levels[0]);
  const [limit, setLimit] = useState(PAGE);
  const [picked, setPicked] = useState<LessonItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");

  const shown = lessons.filter((l) => l.level === level);
  const full = picked.length >= left;
  const toggle = (l: LessonItem) => {
    setError("");
    setPicked((p) => (p.some((x) => x.id === l.id) ? p.filter((x) => x.id !== l.id) : p.length < left ? [...p, l] : p));
  };

  const save = async () => {
    const ok = await ask({
      title: `Thêm ${picked.length} bài vào thư viện?`,
      text: `${picked.map((l) => `“${l.title}”`).join(" và ")}. Lưu rồi thì không đổi sang bài khác được.`,
      ok: "Thêm vào thư viện",
      icon: <Library className="size-5" />,
    });
    if (!ok) return;
    setBusy(true);
    setError("");
    try {
      await clientApi("/library/picks", { method: "POST", body: { ids: picked.map((l) => l.id) } });
      setPicked([]);
      // Chọn xong thì về thư viện (có thể đang ở sẵn đó)
      startRefresh(() => {
        router.push("/tieng-duc");
        router.refresh();
      });
      window.scrollTo({ top: 0 });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="flex flex-col gap-4" aria-labelledby="sec-pick">
      <SectionHeader
        id="sec-pick"
        title={`Chọn ${left} bài miễn phí cho thư viện của bạn`}
        sub="Bài đã chọn thì học mãi. Muốn thêm bài khác thì dùng Exp bạn tích được khi học."
      />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Trình độ">
        {levels.map((lv) => (
          <button
            key={lv}
            type="button"
            className="chip hit-44"
            aria-pressed={lv === level}
            onClick={() => {
              setLevel(lv);
              setLimit(PAGE);
            }}
          >
            {lv}
          </button>
        ))}
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {shown.slice(0, limit).map((l) => {
          const on = picked.some((x) => x.id === l.id);
          return (
            <li key={l.id} className={`card flex flex-col overflow-hidden p-0 ${on ? "border-accent ring-2 ring-accent" : ""}`}>
              <button
                type="button"
                aria-pressed={on}
                disabled={!!l.ownSlug || (!on && full)}
                onClick={() => toggle(l)}
                className={`flex flex-1 cursor-pointer flex-col text-left disabled:cursor-not-allowed disabled:opacity-50 ${l.ownSlug ? "grayscale" : ""}`}
              >
                <span className="relative block aspect-video w-full overflow-hidden bg-card-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={lessonThumb(l, "hq")} alt="" loading="lazy" className="size-full object-cover" />
                  <LevelBadge level={l.level} className="absolute top-2 right-2 bg-card/95" />
                  {on && (
                    <span className="absolute top-2 left-2 flex size-7 items-center justify-center rounded-full bg-accent-dark text-on-accent" aria-hidden>
                      <Check className="size-4" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="flex flex-col gap-1 p-3">
                  <span className="line-clamp-3 text-sm leading-snug font-semibold">{l.title}</span>
                  <span className="text-xs text-muted tabular-nums">
                    {l.sentences} câu{l.duration > 0 ? ` · ${formatDuration(l.duration)}` : ""}
                  </span>
                  {l.ownSlug && <span className="text-xs font-semibold">Đã có trong thư viện</span>}
                </span>
              </button>
              {!isPodcastId(l.videoId) && (
                <a
                  href={`https://www.youtube.com/watch?v=${l.videoId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Xem thử “${l.title}” trên YouTube`}
                  className="inline-flex min-h-11 items-center gap-1.5 border-t border-line px-3 text-xs font-semibold text-link hover:underline"
                >
                  Xem thử <ExternalLink className="size-3.5" aria-hidden />
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {shown.length > limit && (
        <Button className="self-center" onClick={() => setLimit((n) => n + PAGE)}>
          Xem thêm bài {level}
        </Button>
      )}
      <div className="card sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex flex-col gap-2 p-3 shadow-lg lg:bottom-4">
        {error && (
          <p role="alert" className="alert alert-err">
            {error}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold tabular-nums" aria-live="polite">
            Đã chọn {picked.length}/{left} bài
          </p>
          <Button variant="primary" disabled={!picked.length || busy || refreshing} onClick={save}>
            {busy || refreshing ? "Đang lưu…" : "Thêm vào thư viện"}
          </Button>
        </div>
      </div>
      {dialog}
    </section>
  );
}
