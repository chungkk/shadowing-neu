"use client";

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";

export type TocItem = { id: string; label: string };

/** Máy tính: mục lục dính bên phải bài, tô đậm phần đang đọc */
export function TocRail({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState("");

  useEffect(() => {
    const sections = items.map((t) => document.getElementById(t.id)).filter((el) => el !== null);
    let frame = 0;
    const update = () => {
      frame = 0;
      const passed = sections.filter((el) => el.getBoundingClientRect().top < 160);
      setActive(passed.at(-1)?.id ?? "");
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [items]);

  return (
    <nav aria-labelledby="muc-luc" className="sticky top-20 hidden max-h-[calc(100dvh-6.5rem)] flex-col gap-3 overflow-y-auto pt-2 lg:flex lg:max-xl:pr-6">
      <h2 id="muc-luc" className="text-sm font-bold text-foreground">
        Trong bài này
      </h2>
      <ul className="flex flex-col border-l border-border text-sm">
        {items.map((t) => (
          <li key={t.id}>
            <a
              href={`#${t.id}`}
              aria-current={active === t.id ? "location" : undefined}
              className={`-ml-px block border-l py-1.5 pl-4 leading-snug transition-colors ${active === t.id ? "border-accent-text font-semibold text-foreground" : "border-transparent text-muted hover:text-foreground"}`}
            >
              {t.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Điện thoại, máy tính bảng: một hàng gập lại, bấm mới mở */
export function TocFold({ items }: { items: TocItem[] }) {
  return (
    <details className="group border-y border-line lg:hidden">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 text-base font-bold text-foreground [&::-webkit-details-marker]:hidden">
        Trong bài này
        <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="flex flex-col pb-3 text-[0.9375rem]">
        {items.map((t) => (
          <li key={t.id}>
            <a href={`#${t.id}`} className="flex min-h-11 items-center leading-snug text-accent-text">
              {t.label}
            </a>
          </li>
        ))}
      </ul>
    </details>
  );
}
