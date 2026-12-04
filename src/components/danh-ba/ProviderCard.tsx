import Link from "next/link";
import { ArrowRight, BadgeCheck, MapPin, MonitorSmartphone, Moon } from "lucide-react";
import { getDirCategory, providerImageUrl, providerPath, type ProviderListItem } from "@/lib/danh-ba-types";
import Stars from "./Stars";

const km = (d: number) => (d < 10 ? d.toFixed(1).replace(".", ",") : Math.round(d).toString());

/** Thẻ một hồ sơ trong danh sách */
export default function ProviderCard({ p, saved }: { p: ProviderListItem; saved?: boolean }) {
  const cat = getDirCategory(p.category);
  return (
    <Link href={providerPath(p.slug)} className="group card card-link flex h-full w-full flex-col gap-2.5 p-4">
      <div className="flex items-start justify-between gap-2">
        {p.logoAt && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={providerImageUrl(p.id, "logo", p.logoAt)} alt="" width={40} height={40} loading="lazy" className="size-10 shrink-0 rounded-lg border border-line bg-white object-contain" />
        )}
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] leading-snug font-bold text-foreground transition-colors group-hover:text-accent-text">{p.name}</h3>
          <p className="mt-0.5 text-xs text-muted">{cat?.title}</p>
        </div>
        <ArrowRight
          className="mt-1 size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent-text motion-reduce:transition-none"
          aria-hidden
        />
      </div>

      {p.description && <p className="line-clamp-2 text-xs leading-relaxed text-muted sm:text-[13px]">{p.description}</p>}

      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1 text-xs">
        <span className="inline-flex items-center gap-1 text-muted">
          <MapPin className="size-3.5" aria-hidden />
          {[p.plz, p.city].filter(Boolean).join(" ") || "Chưa rõ địa chỉ"}
          {p.distanceKm != null && <span className="font-semibold text-foreground tabular-nums">· {km(p.distanceKm)} km</span>}
        </span>
      </div>

      {(p.verified || p.confirmed || p.online || p.evening || p.ratingCount > 0 || saved) && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2.5">
          {p.ratingCount > 0 && p.ratingAvg != null && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
              <Stars value={p.ratingAvg} size="sm" />
              <span className="tabular-nums">{p.ratingAvg.toFixed(1).replace(".", ",")}</span>
              <span className="font-normal text-muted tabular-nums">({p.ratingCount})</span>
            </span>
          )}
          {p.verified && (
            <span className="badge badge-gold">
              <BadgeCheck className="size-3" aria-hidden /> Đã xác minh
            </span>
          )}
          {p.confirmed && !p.verified && (
            <span className="badge badge-ok">
              <BadgeCheck className="size-3" aria-hidden /> Đã xác nhận
            </span>
          )}
          {p.online && (
            <span className="badge badge-muted">
              <MonitorSmartphone className="size-3" aria-hidden /> Online
            </span>
          )}
          {p.evening && (
            <span className="badge badge-muted">
              <Moon className="size-3" aria-hidden /> Tối / cuối tuần
            </span>
          )}
          {saved && <span className="badge badge-gold">Đã lưu</span>}
        </div>
      )}
    </Link>
  );
}
