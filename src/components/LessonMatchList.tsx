"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import { Button } from "@/components/ui/Button";
import type { LessonMatch, LessonMatches } from "@/hooks/useLessonSearch";
import { clientApi } from "@/lib/client-api";
import { lessonPath } from "@/lib/slug";

/** Câu có từ tìm được bọc **…** → tô đậm */
function Sentence({ de }: { de: string }) {
  return de.split(/\*\*(.+?)\*\*/g).map((part, i) =>
    i % 2 ? (
      <b key={i} className="font-extrabold text-accent-text">
        {part}
      </b>
    ) : (
      part
    ),
  );
}

/** 1 bài: câu tiêu biểu + tên bài; có nhiều câu thì mở ra xem hết. Bấm câu nào → mở bài đúng câu đó (?cau=, đếm từ 1) */
function Row({ m, onOpen }: { m: LessonMatch; onOpen?: () => void }) {
  const [open, setOpen] = useState(false);
  const href = (idx: number) => `${lessonPath(m.slug)}?cau=${idx + 1}`;
  return (
    <li>
      <Link href={href(m.idx)} prefetch={false} onClick={onOpen} className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-card-2/60">
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span lang="de" className="text-[15px] leading-[22px] font-semibold text-foreground">
            <Sentence de={m.de} />
          </span>
          <span className="flex items-center gap-2 text-xs text-muted">
            <LevelBadge level={m.level} />
            <span className="min-w-0 truncate">{m.title}</span>
          </span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
      </Link>
      {m.more.length > 0 && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="-mt-1.5 flex min-h-9 cursor-pointer items-center gap-1 px-3.5 pb-2 text-xs font-bold text-link hover:underline"
        >
          {open ? "Thu gọn" : `Thêm ${m.count - 1} câu trong bài này`}
          <ChevronDown className={`size-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}
      {open && (
        <ul className="flex flex-col pb-2">
          {m.more.map((s) => (
            <li key={s.idx}>
              <Link href={href(s.idx)} prefetch={false} onClick={onOpen} className="flex gap-3 px-3.5 py-2 text-sm leading-relaxed transition-colors hover:bg-card-2/60">
                <span className="w-7 shrink-0 pt-px text-right font-mono text-xs leading-[inherit] text-muted tabular-nums">{s.idx + 1}</span>
                <span lang="de" className="min-w-0">
                  <Sentence de={s.de} />
                </span>
              </Link>
            </li>
          ))}
          {m.count - 1 > m.more.length && <li className="px-3.5 py-1 text-xs text-muted">… và {m.count - 1 - m.more.length} câu nữa trong bài.</li>}
        </ul>
      )}
    </li>
  );
}

/** Mọi bài có từ vừa tra trong lời thoại; hiện `first` bài đầu, bấm "Xem thêm" để mở dần tới hết */
export default function LessonMatchList({ matches, first = 5, onOpen }: { matches: LessonMatches; first?: number; onOpen?: () => void }) {
  const [limit, setLimit] = useState(first);
  const [extra, setExtra] = useState<LessonMatch[]>([]); // các trang sau (server trả 20 bài mỗi lần)
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const items = [...matches.items, ...extra];
  const left = matches.lessons - Math.min(limit, items.length);

  const more = async () => {
    const next = limit + 20;
    if (items.length < Math.min(next, matches.lessons)) {
      setBusy(true);
      setError("");
      try {
        const r = await clientApi<LessonMatches>(`/lessons/search?${matches.params}&offset=${items.length}`);
        setExtra((x) => [...x, ...r.items]);
      } catch (e) {
        setError((e as Error).message);
        return;
      } finally {
        setBusy(false);
      }
    }
    setLimit(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-background/60">
        {items.slice(0, limit).map((m) => (
          <Row key={m.lessonId} m={m} onOpen={onOpen} />
        ))}
      </ul>
      {error && <p className="text-center text-xs text-red-400">{error}</p>}
      {left > 0 && (
        <Button size="sm" className="self-center" disabled={busy} onClick={more}>
          Xem thêm (còn {left} bài)
        </Button>
      )}
    </div>
  );
}
