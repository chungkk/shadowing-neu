import Link from "next/link";
import { BookOpen, FileText } from "lucide-react";

export default function CamNangSubnav({
  active,
  guideCount,
  templateCount,
}: {
  active: "guides" | "templates";
  guideCount: number;
  templateCount: number;
}) {
  return (
    <nav aria-label="Phân mục Cẩm nang" className="tabs w-fit">
      <Link href="/cam-nang" aria-current={active === "guides" ? "page" : undefined} className="tab">
        <BookOpen className="size-4 shrink-0" aria-hidden />
        <span>Bài viết hướng dẫn</span>
        <span className="badge badge-muted font-mono text-[11px] tabular-nums">{guideCount}</span>
      </Link>
      <Link href="/cam-nang/mau-thu" aria-current={active === "templates" ? "page" : undefined} className="tab">
        <FileText className="size-4 shrink-0" aria-hidden />
        <span>Mẫu thư &amp; tờ khai</span>
        <span className="badge badge-accent font-mono text-[11px] tabular-nums">{templateCount}</span>
      </Link>
    </nav>
  );
}
