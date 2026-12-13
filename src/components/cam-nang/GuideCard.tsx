import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { CamNangSummary } from "@/lib/cam-nang-types";

export default function GuideCard({
  article,
  Heading = "h3",
}: {
  article: CamNangSummary;
  Heading?: "h2" | "h3";
}) {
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

      {article.factShort && <p className="mt-auto text-[13px] font-semibold text-accent-text">{article.factShort}</p>}
    </Link>
  );
}
