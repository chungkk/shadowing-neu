"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, LoaderCircle, Plus } from "lucide-react";
import { LIBRARY_PREVIEW } from "@/lib/lesson-lock";
import { type LessonItem, VideoCard } from "./LessonGrid";
import Mascot from "./Mascot";
import { Button, ButtonLink } from "./ui/Button";

const STORE = "/tieng-duc/kho";

/** Thư viện của riêng người này (bài đã chọn, đã mở bằng Exp, tạo từ YouTube). Muốn thêm thì sang kho bài */
export default function MyLibrary({ lessons, picksLeft, making }: { lessons: LessonItem[]; picksLeft: number; making: number }) {
  const [all, setAll] = useState(false);
  return (
    <section className="flex flex-col gap-4" aria-labelledby="sec-library">
      <div className="flex items-center justify-between gap-3">
        <h2 id="sec-library" className="section-title flex items-center gap-2">
          Thư viện của bạn
          {lessons.length > 0 && <span className="badge badge-muted font-mono tabular-nums">{lessons.length}</span>}
        </h2>
        <ButtonLink href={STORE} variant="primary" className="shrink-0">
          <Plus className="size-4" aria-hidden /> Thêm bài
        </ButtonLink>
      </div>

      {picksLeft > 0 && (
        <Link href={STORE} className="card card-link flex items-center gap-3 p-4">
          <span className="min-w-0 flex-1 font-semibold">Bạn còn được chọn {picksLeft} bài miễn phí</span>
          <ArrowRight className="size-4 shrink-0 text-sec-text" aria-hidden />
        </Link>
      )}
      {making > 0 && (
        <Link href={STORE} className="inline-flex min-h-11 items-center gap-2 self-start text-sm text-muted hover:text-foreground">
          <LoaderCircle className="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden />
          {making} bài từ YouTube đang được làm
        </Link>
      )}

      {lessons.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
          {(all ? lessons : lessons.slice(0, LIBRARY_PREVIEW)).map((l) => (
            <VideoCard key={l.id} l={l} />
          ))}
        </div>
      ) : (
        <div className="card empty">
          <Mascot className="size-20 opacity-90" />
          <p className="font-semibold">Thư viện còn trống</p>
          <p className="text-sm text-muted">Bấm “Thêm bài” để chọn bài trong kho.</p>
        </div>
      )}
      {!all && lessons.length > LIBRARY_PREVIEW && (
        <Button className="self-center" onClick={() => setAll(true)}>
          Xem cả {lessons.length} bài
        </Button>
      )}
    </section>
  );
}
