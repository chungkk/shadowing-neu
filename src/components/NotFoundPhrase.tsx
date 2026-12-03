"use client";

import { Volume2 } from "lucide-react";
import { speakGerman } from "@/lib/speak";
import { IconButton } from "@/components/ui/Button";

const PHRASE = "Die Seite wurde nicht gefunden.";

/** Trang 404 tranh thủ dạy 1 câu tiếng Đức: bấm loa để nghe (Shift + bấm: đọc chậm) */
export default function NotFoundPhrase() {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius)] border border-line bg-card-2 py-2.5 pr-4 pl-2.5 text-left">
      <IconButton
        aria-label={`Nghe câu: ${PHRASE}`}
        title="Nghe phát âm (Shift + bấm để nghe chậm)"
        className="shrink-0 text-accent-text"
        onClick={(e) => void speakGerman(PHRASE, { slow: e.shiftKey })}
      >
        <Volume2 className="size-5" aria-hidden />
      </IconButton>
      <p className="min-w-0 text-sm leading-snug">
        <span lang="de" className="block font-semibold text-foreground">
          {PHRASE}
        </span>
        <span className="text-muted">Trang này không được tìm thấy.</span>
      </p>
    </div>
  );
}
