import Link from "next/link";
import { connection } from "next/server";
import { Bookmark, MapPin, Plus, Search, SearchX } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import {
  DIR_CATEGORIES,
  RADIUS_OPTIONS,
  countByCategory,
  danhBaPath,
  dirCategoryPath,
  favoriteIds,
  listProviders,
  resolveLocation,
  type DirCategoryId,
  type ProviderQuery,
} from "@/lib/danh-ba";
import { ButtonLink } from "@/components/ui/Button";
import { LoginLink } from "@/components/auth/LoginDialog";
import ProviderCard from "./ProviderCard";

export type DirSearchParams = Promise<Record<string, string | string[] | undefined>>;

const PAGE_SIZE = 24;
const SORTS = [
  { id: "relevance", label: "Phù hợp nhất" },
  { id: "distance", label: "Gần nhất" },
  { id: "rating", label: "Đánh giá cao" },
  { id: "name", label: "A–Z" },
  { id: "newest", label: "Mới nhất" },
] as const;
type SortId = (typeof SORTS)[number]["id"];

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Danh sách hồ sơ + ô tìm kiếm + bộ lọc (form GET → chạy được cả khi chưa tải JS, link chia sẻ được) */
export default async function DirectoryView({ searchParams, category }: { searchParams: DirSearchParams; category?: DirCategoryId }) {
  await connection();
  const sp = await searchParams;
  const user = await getCurrentUser();
  const base = category ? dirCategoryPath(category) : danhBaPath;

  const q = one(sp.q).slice(0, 100);
  const where = one(sp.o).slice(0, 80);
  const radius = (RADIUS_OPTIONS as readonly number[]).includes(Number(one(sp.r))) ? Number(one(sp.r)) : 50;
  const online = one(sp.online) === "1";
  const evening = one(sp.toi) === "1";
  const confirmed = one(sp.xn) === "1";
  const savedOnly = one(sp.luu) === "1";
  const sortRaw = one(sp.sx) as SortId;
  const page = Math.max(1, Math.floor(Number(one(sp.trang)) || 1));

  const loc = where ? resolveLocation(where) : null;
  const saved = user ? favoriteIds(user.id) : [];
  const query: ProviderQuery = {
    category,
    q,
    near: loc ? { lat: loc.lat, lon: loc.lon, radiusKm: radius } : undefined,
    online,
    evening,
    confirmed,
    ids: savedOnly ? saved : undefined,
    sort: SORTS.some((s) => s.id === sortRaw) && (sortRaw !== "distance" || loc) ? sortRaw : undefined,
  };
  const results = listProviders(query);
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const shown = results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const counts = countByCategory();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const savedSet = new Set(saved);
  const filtered = !!(q || where || online || evening || confirmed || savedOnly);

  const href = (over: Record<string, string | number | null>) => {
    const p = new URLSearchParams();
    const cur: Record<string, string> = { q, o: where, r: where ? String(radius) : "", online: online ? "1" : "", toi: evening ? "1" : "", xn: confirmed ? "1" : "", luu: savedOnly ? "1" : "", sx: query.sort ?? "" };
    for (const [k, v] of Object.entries({ ...cur, ...over })) if (v !== null && v !== "" && v !== undefined) p.set(k, String(v));
    const qs = p.toString();
    return qs ? `${base}?${qs}` : base;
  };

  return (
    <>
      {/* Tìm kiếm */}
      <form action={base} method="get" role="search" className="card flex flex-col gap-3 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_9rem_auto]">
          <label className="field">
            <span className="sr-only">Tìm gì</span>
            <span className="input-group">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <input name="q" defaultValue={q} maxLength={100} placeholder="Tìm: thuế, bác sĩ răng, phiên dịch…" />
            </span>
          </label>
          <label className="field">
            <span className="sr-only">Ở đâu</span>
            <span className="input-group">
              <MapPin className="size-4 shrink-0 text-muted" aria-hidden />
              <input name="o" defaultValue={where} maxLength={80} placeholder="PLZ hoặc thành phố" autoComplete="postal-code" />
            </span>
          </label>
          <label className="field">
            <span className="sr-only">Bán kính</span>
            <select name="r" defaultValue={String(radius)} aria-label="Bán kính">
              {RADIUS_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  trong {r} km
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary">
            <Search className="size-4" aria-hidden /> Tìm
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <label className="check">
            <input type="checkbox" name="xn" value="1" defaultChecked={confirmed} /> Đã xác nhận
          </label>
          <label className="check">
            <input type="checkbox" name="online" value="1" defaultChecked={online} /> Tư vấn online
          </label>
          <label className="check">
            <input type="checkbox" name="toi" value="1" defaultChecked={evening} /> Hẹn tối / cuối tuần
          </label>
          {user && (
            <label className="check">
              <input type="checkbox" name="luu" value="1" defaultChecked={savedOnly} /> Chỉ hồ sơ đã lưu ({saved.length})
            </label>
          )}
          {filtered && (
            <Link href={base} rel="nofollow" className="text-xs font-semibold text-link hover:underline">
              Xóa bộ lọc
            </Link>
          )}
        </div>
        {where && !loc && (
          <p className="alert alert-warn text-xs sm:text-sm">
            Không nhận ra địa điểm “{where}”. Thử nhập mã bưu chính 5 số (VD 10435) hoặc tên thành phố tiếng Đức (VD München).
          </p>
        )}
      </form>

      {/* Ngành nghề */}
      <nav aria-label="Ngành nghề" className="flex flex-wrap gap-2">
        <Link href={danhBaPath} aria-current={!category ? "page" : undefined} className={`chip hit-44 text-xs ${!category ? "border-accent bg-accent-soft font-bold text-accent-text" : ""}`}>
          Tất cả <span className="font-mono tabular-nums opacity-70">{total}</span>
        </Link>
        {DIR_CATEGORIES.map((c) => (
          <Link
            key={c.id}
            href={dirCategoryPath(c.id)}
            aria-current={c.id === category ? "page" : undefined}
            className={`chip hit-44 text-xs ${c.id === category ? "border-accent bg-accent-soft font-bold text-accent-text" : ""}`}
          >
            {c.title} <span className="font-mono tabular-nums opacity-70">{counts[c.id] ?? 0}</span>
          </Link>
        ))}
      </nav>

      {/* Kết quả */}
      <section aria-labelledby="dir-results" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="dir-results" className="section-title text-base tabular-nums">
            {results.length} nhà cung cấp
            {loc && <span className="font-normal text-muted"> trong {radius} km quanh {loc.label}</span>}
          </h2>
          {results.length > 1 && (
            <nav aria-label="Sắp xếp" className="flex flex-wrap gap-1.5">
              {SORTS.filter((s) => s.id !== "distance" || loc).map((s) => (
                <Link key={s.id} href={href({ sx: s.id, trang: null })} rel="nofollow" aria-current={(query.sort ?? (loc ? "distance" : "relevance")) === s.id ? "true" : undefined} className="chip text-xs">
                  {s.label}
                </Link>
              ))}
            </nav>
          )}
        </div>

        {shown.length ? (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((p) => (
              <li key={p.id} className="flex">
                <ProviderCard p={p} saved={savedSet.has(p.id)} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="card flex flex-col items-center gap-3 p-8 text-center">
            <SearchX className="size-8 text-muted" aria-hidden />
            <p className="text-sm text-muted">
              {savedOnly ? "Bạn chưa lưu hồ sơ nào." : total === 0 ? "Danh bạ đang được xây dựng — hãy là nhà cung cấp đầu tiên!" : "Chưa có nhà cung cấp phù hợp. Thử bỏ bớt bộ lọc hoặc tăng bán kính."}
            </p>
            {loc && radius < 250 && (
              <Link href={href({ r: 250, trang: null })} rel="nofollow" className="text-sm font-semibold text-link hover:underline">
                Tìm trong 250 km
              </Link>
            )}
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Trang" className="flex flex-wrap items-center justify-center gap-1.5">
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link key={n} href={href({ trang: n === 1 ? null : n })} aria-current={n === page ? "page" : undefined} className="chip hit-44 min-w-10 justify-center text-xs tabular-nums">
                {n}
              </Link>
            ))}
          </nav>
        )}
      </section>

      {/* Mời nhà cung cấp + lưu */}
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="card flex flex-col gap-2 p-4 sm:p-5">
          <h2 className="section-title text-base">Bạn cung cấp dịch vụ bằng tiếng Việt?</h2>
          <p className="text-sm text-muted">
            Đăng hồ sơ miễn phí để người Việt ở gần tìm thấy bạn: logo, ảnh, giờ mở cửa, bản tiếng Đức và thống kê lượt xem. Hồ sơ được kiểm tra trước khi hiện.
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <ButtonLink href={`${danhBaPath}/dang-ky`} variant="ink">
              <Plus className="size-4" aria-hidden /> Đăng hồ sơ miễn phí
            </ButtonLink>
            <Link href={`${danhBaPath}/quan-ly`} className="text-sm font-semibold text-link hover:underline">
              Hồ sơ của tôi
            </Link>
          </div>
        </div>
        <div className="card flex flex-col gap-2 p-4 sm:p-5">
          <h2 className="section-title flex items-center gap-2 text-base">
            <Bookmark className="size-4 text-accent-text" aria-hidden /> Lưu nơi bạn tin tưởng
          </h2>
          {user ? (
            <p className="text-sm text-muted">
              Bấm “Lưu” trong hồ sơ để giữ lại bác sĩ, phiên dịch, tư vấn thuế quen.{" "}
              <Link href={href({ luu: 1, trang: null })} rel="nofollow" className="font-semibold text-link hover:underline">
                Xem {saved.length} hồ sơ đã lưu
              </Link>
            </p>
          ) : (
            <p className="text-sm text-muted">
              <LoginLink href={`/login?next=${encodeURIComponent(base)}`} className="font-semibold text-link hover:underline">
                Đăng nhập
              </LoginLink>{" "}
              để lưu hồ sơ và viết đánh giá — dùng chung tài khoản học tiếng Đức, lái xe, LiD.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
