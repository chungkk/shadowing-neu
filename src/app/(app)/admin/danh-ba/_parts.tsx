import Link from "next/link";
import type { ProviderOrigin, ProviderStatus } from "@/lib/danh-ba-types";

export const STATUS_BADGE: Record<ProviderStatus, { label: string; className: string }> = {
  published: { label: "Đang hiện", className: "badge-ok" },
  pending: { label: "Chờ duyệt", className: "badge-coral" },
  hidden: { label: "Đã ẩn", className: "badge-muted" },
};

export const ORIGIN_LABEL: Record<ProviderOrigin, string> = {
  admin: "Admin nhập",
  submit: "Tự đăng",
  import: "Thu thập",
};

/** Tab con của khu Danh bạ trong admin */
export function DirTabs({ active, counts }: { active: "list" | "reviews" | "requests" | "import"; counts: { pending: number; pendingReviews: number; openRequests: number } }) {
  const tabs = [
    { id: "list", href: "/admin/danh-ba", label: "Hồ sơ", n: counts.pending },
    { id: "reviews", href: "/admin/danh-ba/danh-gia", label: "Đánh giá", n: counts.pendingReviews },
    { id: "requests", href: "/admin/danh-ba/yeu-cau", label: "Yêu cầu sửa / xóa", n: counts.openRequests },
    { id: "import", href: "/admin/danh-ba/nhap", label: "Nhập dữ liệu", n: 0 },
  ] as const;
  return (
    <nav aria-label="Danh bạ" className="flex flex-wrap gap-1.5">
      {tabs.map((t) => (
        <Link key={t.id} href={t.href} aria-current={active === t.id ? "page" : undefined} className="chip text-xs">
          {t.label}
          {t.n > 0 && <span className="badge badge-coral px-1.5 py-0 font-mono tabular-nums">{t.n}</span>}
        </Link>
      ))}
    </nav>
  );
}
