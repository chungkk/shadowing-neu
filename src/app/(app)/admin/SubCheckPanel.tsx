"use client";

import { useState } from "react";
import { formatTime } from "@/lib/subtitles";
import type { SubCheck, SubFix } from "@/lib/sub-check";
import { Button } from "@/components/ui/Button";

/** Kết quả đối chiếu phụ đề (với bản khác lúc thêm bài, hoặc với các máy nghe lại): chỗ đã tự sửa (xem lại) và chỗ còn nghi ngờ (bấm để dùng chữ của bản kia) */
export default function SubCheckPanel({ checks, onUse }: { checks: SubCheck[]; onUse: (f: SubFix) => boolean }) {
  const [done, setDone] = useState<Record<string, "ok" | "gone">>({});
  const fixes = checks.flatMap((c) => c.fixes);
  const doubts = checks.flatMap((c) => c.doubts);
  const byEars = checks.some((c) => c.ref === "ears");
  if (!fixes.length && !doubts.length) return <p className="field-hint">Đã đối chiếu {byEars ? "với các máy nghe lại" : "với phụ đề có sẵn"}: không thấy chỗ nào nghe sai.</p>;
  return (
    <div className="flex flex-col gap-2 text-sm">
      {fixes.length > 0 && (
        <details>
          <summary className="cursor-pointer font-semibold text-foreground">Đã tự sửa {fixes.length} chỗ {byEars ? "" : "Whisper "}nghe sai</summary>
          <ul className="mt-2 flex max-h-60 flex-col gap-1 overflow-y-auto">
            {fixes.map((f, i) => (
              <li key={i} className="text-muted">
                <span className="tabular-nums">{formatTime(f.time)}</span> · <s>{f.heard}</s> → <b className="text-foreground">{f.now}</b>
              </li>
            ))}
          </ul>
        </details>
      )}
      {doubts.length > 0 && (
        <details open>
          <summary className="cursor-pointer font-semibold text-foreground">{doubts.length} chỗ chưa chắc, nên nghe lại</summary>
          <ul className="mt-2 flex max-h-72 flex-col gap-1 overflow-y-auto">
            {doubts.map((f) => {
              const key = `${f.time}:${f.heard}:${f.now}`;
              return (
                <li key={key} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    <span className="tabular-nums text-muted">{formatTime(f.time)}</span> · đang ghi <b>{f.heard}</b>, {byEars ? "máy khác nghe" : "bản kia ghi"} <b>{f.now}</b>
                  </span>
                  {done[key] ? (
                    <span className="field-hint">{done[key] === "ok" ? "Đã thay" : "Không còn thấy chữ này"}</span>
                  ) : (
                    <Button type="button" variant="soft" size="sm" onClick={() => setDone((d) => ({ ...d, [key]: onUse(f) ? "ok" : "gone" }))}>
                      Dùng “{f.now}”
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </div>
  );
}
