"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import LevelBadge from "@/components/LevelBadge";
import { Button } from "@/components/ui/Button";
import type { LessonMatches } from "@/hooks/useLessonSearch";
import { lessonPath } from "@/lib/slug";

/** Các bài có từ vừa tra trong lời thoại: câu chứa từ + tên bài; bấm → mở bài đúng câu đó (?cau=, đếm từ 1) */
export default function LessonMatchList({ matches, first = 5, onOpen }: { matches: LessonMatches; first?: number; onOpen?: () => void }) {
  const [all, setAll] = useState(false);
  const shown = all ? matches.items : matches.items.slice(0, first);
  const hidden = matches.items.length - shown.length;
  return (
    <div className="flex flex-col gap-2">
      <ul className="divide-y divide-line overflow-hidden rounded-[var(--radius)] border border-line bg-background/60">
        {shown.map((m) => (
          <li key={m.lessonId}>
            <Link
              href={`${lessonPath(m.slug)}?cau=${m.idx + 1}`}
              prefetch={false}
              onClick={onOpen}
              className="flex items-center gap-3 px-3.5 py-3 transition-colors hover:bg-card-2/60"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span lang="de" className="text-[15px] leading-[22px] font-semibold text-foreground">
                  {m.de.split(/\*\*(.+?)\*\*/g).map((part, i) =>
                    i % 2 ? (
                      <b key={i} className="font-extrabold text-accent-text">
                        {part}
                      </b>
                    ) : (
                      part
                    ),
                  )}
                </span>
                <span className="flex items-center gap-2 text-xs text-muted">
                  <LevelBadge level={m.level} />
                  <span className="min-w-0 truncate">{m.title}</span>
                  {m.count > 1 && <span className="shrink-0 tabular-nums">· {m.count} câu</span>}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <Button size="sm" className="self-center" onClick={() => setAll(true)}>
          Xem thêm {hidden} bài
        </Button>
      )}
      {all && matches.lessons > matches.items.length && (
        <p className="text-center text-xs text-muted">
          Hiện {matches.items.length} trong {matches.lessons} bài có từ này.
        </p>
      )}
    </div>
  );
}
