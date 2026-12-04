"use client";

import { useSyncExternalStore } from "react";
import { CheckCircle2, Circle, ListChecks, RotateCcw, Scale } from "lucide-react";
import type { CamNangStep } from "@/lib/cam-nang";

const EVENT = "camnang-steps-change";
const keyFor = (id: string) => `camnang:steps:${id}`;

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

function readRaw(id: string): string {
  try {
    return localStorage.getItem(keyFor(id)) ?? "";
  } catch {
    return "";
  }
}

function parseDone(raw: string): Set<number> {
  if (!raw) return new Set();
  try {
    const arr = JSON.parse(raw) as unknown;
    return new Set(Array.isArray(arr) ? arr.filter((n): n is number => typeof n === "number") : []);
  } catch {
    return new Set();
  }
}

function writeDone(id: string, done: Set<number>) {
  try {
    if (done.size === 0) localStorage.removeItem(keyFor(id));
    else localStorage.setItem(keyFor(id), JSON.stringify([...done].sort((a, b) => a - b)));
    window.dispatchEvent(new Event(EVENT));
  } catch {}
}

/**
 * Checklist các bước làm thủ tục: đánh dấu bước đã xong, lưu trên máy (localStorage), không cần tài khoản.
 * Mỗi bước có căn cứ pháp lý (nếu có) hiển thị cạnh tiêu đề.
 */
export default function GuideChecklist({ articleId, steps }: { articleId: string; steps: CamNangStep[] }) {
  const raw = useSyncExternalStore(subscribe, () => readRaw(articleId), () => "");
  if (steps.length === 0) return null;
  const done = parseDone(raw);
  const count = steps.filter((_, i) => done.has(i)).length;
  const pct = Math.round((count / steps.length) * 100);

  const toggle = (i: number) => {
    const next = new Set(done);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    writeDone(articleId, next);
  };

  return (
    <section id="cac-buoc" aria-labelledby="checklist-title" className="card flex scroll-mt-20 flex-col gap-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="checklist-title" className="section-title flex items-center gap-2 text-lg">
          <ListChecks className="size-5 text-accent-text" aria-hidden />
          Các bước cần làm
        </h2>
        <span className="badge badge-muted font-mono tabular-nums" aria-live="polite">
          {count}/{steps.length} bước
        </span>
      </div>

      <div className="h-1.5 overflow-hidden rounded-full bg-card-2" aria-hidden>
        <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>

      <ol className="flex flex-col gap-2">
        {steps.map((s, i) => {
          const checked = done.has(i);
          return (
            <li key={i}>
              <label
                className={`surface flex cursor-pointer items-start gap-3 p-3.5 transition-colors hover:border-accent ${
                  checked ? "opacity-70" : ""
                }`}
              >
                <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggle(i)} />
                {checked ? (
                  <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-ok-text" aria-hidden />
                ) : (
                  <Circle className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
                )}
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-bold text-foreground ${checked ? "line-through decoration-1" : ""}`}>
                    <span className="mr-1.5 font-mono text-xs text-muted tabular-nums">{i + 1}.</span>
                    {s.title}
                  </span>
                  {s.detail && <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{s.detail}</span>}
                  {s.law && (
                    <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-muted">
                      <Scale className="size-3" aria-hidden />
                      Cơ sở pháp lý:
                      <span lang="de" className="rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-foreground">
                        {s.law}
                      </span>
                    </span>
                  )}
                </span>
              </label>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
        <span>Tiến độ lưu trên trình duyệt này, không cần đăng nhập.</span>
        {count > 0 && (
          <button
            type="button"
            onClick={() => writeDone(articleId, new Set())}
            className="inline-flex items-center gap-1 font-semibold text-link hover:underline"
          >
            <RotateCcw className="size-3.5" aria-hidden /> Làm lại từ đầu
          </button>
        )}
      </div>
    </section>
  );
}
