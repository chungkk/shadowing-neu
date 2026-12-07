import Link from "next/link";
import { ArrowRight, Clock, Scale } from "lucide-react";
import type { CamNangSummary } from "@/lib/cam-nang-types";

export default function GuideCard({
  article,
  Heading = "h3",
}: {
  article: CamNangSummary;
  Heading?: "h2" | "h3";
}) {
  const primaryLaw = article.laws[0];

  return (
    <Link
      href={`/cam-nang/${article.id}`}
      className="group card card-link flex w-full flex-col gap-3 p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <Heading className="text-base leading-snug font-bold text-foreground transition-colors group-hover:text-accent-text">
          {article.title}
        </Heading>
        <ArrowRight
          className="mt-1 size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none"
          aria-hidden
        />
      </div>

      <p className="line-clamp-2 text-xs leading-relaxed text-muted sm:text-[13px]">{article.summary}</p>

      <div className="mt-auto flex flex-col gap-2 border-t border-line pt-3">
        {(primaryLaw || article.factShort) && (
          <div className="flex min-w-0 items-center gap-1.5">
            {primaryLaw && (
              <span
                lang="de"
                className="min-w-0 truncate rounded border border-line bg-sidebar px-1.5 py-0.5 font-mono text-[11px] font-medium text-muted"
              >
                {primaryLaw}
              </span>
            )}
            {article.factShort && (
              <span className="shrink-0 rounded bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-accent-text">
                {article.factShort}
              </span>
            )}
          </div>
        )}
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span className="inline-flex items-center gap-1">
            <Scale className="size-3.5" aria-hidden />
            {article.laws.length > 0 ? `${article.laws.length} điều luật` : "Nguồn chính thức"}
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="size-3.5" aria-hidden />
            ~{article.readingMinutes} phút đọc
          </span>
        </div>
      </div>
    </Link>
  );
}
