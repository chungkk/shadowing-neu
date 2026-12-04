import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { dbConn, DIR_IMAGE_DIR } from "./db";
import { imageType } from "./avatar";
import { slugify } from "./slug";
import {
  fold,
  isDirCategory,
  MAX_PHOTOS,
  RESERVED_PROVIDER_SLUGS,
  WEEKDAYS,
  type OpeningHours,
  type DirCategoryId,
  type DirRequest,
  type DirRequestKind,
  type Provider,
  type ProviderListItem,
  type ProviderOrigin,
  type ProviderStatus,
  type Review,
  type ReviewStatus,
} from "./danh-ba-types";

export * from "./danh-ba-types";

// ---- Bảng (tự tạo lần đầu dùng, không đụng lib/db.ts) ----

const g = globalThis as unknown as { __dirSchema?: boolean; __dirGeo?: GeoData };

function db(): DatabaseSync {
  const d = dbConn();
  if (!g.__dirSchema) {
    d.exec(`
      CREATE TABLE IF NOT EXISTS dir_providers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        services TEXT NOT NULL DEFAULT '[]', -- ["Khai thuế", …]
        street TEXT NOT NULL DEFAULT '',
        plz TEXT NOT NULL DEFAULT '',
        city TEXT NOT NULL DEFAULT '',
        lat REAL,
        lon REAL,
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        website TEXT NOT NULL DEFAULT '',
        whatsapp TEXT NOT NULL DEFAULT '',
        online INTEGER NOT NULL DEFAULT 0,
        evening INTEGER NOT NULL DEFAULT 0,
        status TEXT NOT NULL DEFAULT 'pending', -- 'published' | 'pending' | 'hidden'
        confirmed INTEGER NOT NULL DEFAULT 0, -- nhà cung cấp đã tự xác nhận
        origin TEXT NOT NULL DEFAULT 'admin', -- 'admin' | 'submit' | 'import'
        source_name TEXT NOT NULL DEFAULT '', -- "OpenStreetMap"
        source_url TEXT NOT NULL DEFAULT '',
        source_license TEXT NOT NULL DEFAULT '', -- "ODbL 1.0"
        source_ref TEXT NOT NULL DEFAULT '', -- mã bản ghi ở nguồn (node/123) → nhập lại không tạo trùng
        submitter_email TEXT NOT NULL DEFAULT '',
        submitted_by INTEGER,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      CREATE INDEX IF NOT EXISTS dir_providers_cat ON dir_providers (status, category);
      CREATE UNIQUE INDEX IF NOT EXISTS dir_providers_src ON dir_providers (source_name, source_ref) WHERE source_ref != '';
      CREATE TABLE IF NOT EXISTS dir_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        provider_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        rating INTEGER NOT NULL, -- 1–5
        text TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending', -- duyệt trước khi hiện
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE (provider_id, user_id)
      );
      CREATE TABLE IF NOT EXISTS dir_favorites (
        user_id INTEGER NOT NULL,
        provider_id INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        PRIMARY KEY (user_id, provider_id)
      );
      CREATE TABLE IF NOT EXISTS dir_requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        provider_id INTEGER,
        kind TEXT NOT NULL, -- 'claim' | 'remove' | 'fix' | 'report'
        name TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        message TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      -- Lượt xem hồ sơ / bấm liên hệ theo ngày → thống kê cho chủ hồ sơ
      CREATE TABLE IF NOT EXISTS dir_stats (
        provider_id INTEGER NOT NULL,
        day TEXT NOT NULL, -- YYYY-MM-DD
        views INTEGER NOT NULL DEFAULT 0,
        contacts INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (provider_id, day)
      );
    `);
    // Cột thêm sau (bảng đã có trên VPS)
    const has = (table: string) => new Set((d.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
    const pc = has("dir_providers");
    const add = (col: string, def: string) => {
      if (!pc.has(col)) d.exec(`ALTER TABLE dir_providers ADD COLUMN ${col} ${def}`);
    };
    add("contact_person", "TEXT NOT NULL DEFAULT ''");
    add("hours", "TEXT NOT NULL DEFAULT '{}'");
    add("facebook", "TEXT NOT NULL DEFAULT ''");
    add("instagram", "TEXT NOT NULL DEFAULT ''");
    add("tiktok", "TEXT NOT NULL DEFAULT ''");
    add("youtube", "TEXT NOT NULL DEFAULT ''");
    add("description_de", "TEXT NOT NULL DEFAULT ''");
    add("owner_user_id", "INTEGER");
    add("verified", "INTEGER NOT NULL DEFAULT 0");
    add("logo_at", "INTEGER");
    add("photos", "TEXT NOT NULL DEFAULT '[]'");
    d.exec("CREATE INDEX IF NOT EXISTS dir_providers_owner ON dir_providers (owner_user_id) WHERE owner_user_id IS NOT NULL");
    if (!has("dir_requests").has("user_id")) d.exec("ALTER TABLE dir_requests ADD COLUMN user_id INTEGER");
    g.__dirSchema = true;
    seedOpenStreetMapIfNeeded(d);
  }
  return d;
}

/** Tự động nạp dữ liệu mở OpenStreetMap (ODbL 1.0) lần đầu nếu chưa có bản ghi OSM nào trong DB */
function seedOpenStreetMapIfNeeded(d: DatabaseSync) {
  try {
    const existing = (d.prepare("SELECT COUNT(*) AS n FROM dir_providers WHERE source_name = 'OpenStreetMap'").get() as { n: number }).n;
    if (existing > 0) return;
    const seedPath = path.join(process.cwd(), "content", "danh-ba", "osm-seed.json");
    if (!fs.existsSync(seedPath)) return;
    const data = JSON.parse(fs.readFileSync(seedPath, "utf8")) as {
      source?: { name?: string; url?: string; license?: string };
      items?: Record<string, unknown>[];
    };
    const src = data.source;
    if (!src?.name || !src?.license || !Array.isArray(data.items) || data.items.length === 0) return;
    const rows: ImportRow[] = data.items.map((it) => ({
      ...(it as unknown as ImportRow),
      sourceRef: String(it.sourceRef ?? ""),
      sourceName: src.name!,
      sourceLicense: src.license!,
      sourceUrl: typeof it.sourceUrl === "string" ? it.sourceUrl : (src.url ?? ""),
    }));
    importProviders(rows, "published");
  } catch {
    // Bỏ qua nếu không đọc được file seed (không chặn trang Danh bạ)
  }
}

// ---- Toạ độ: mã bưu chính / tên nơi → lat, lon (GeoNames CC BY 4.0) ----

type GeoData = { plz: Record<string, [number, number, string]>; places: Record<string, [number, number, string]> };

function geo(): GeoData {
  return (g.__dirGeo ??= JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "danh-ba", "geo-de.json"), "utf8")) as GeoData);
}

export type GeoPoint = { lat: number; lon: number; label: string };

/** "10435", "Berlin", "10435 Berlin", "frankfurt am main" → toạ độ; không nhận ra → null */
export function resolveLocation(input: string): GeoPoint | null {
  const raw = input.trim();
  if (!raw) return null;
  const { plz, places } = geo();
  const code = raw.match(/\b\d{5}\b/)?.[0];
  if (code && plz[code]) {
    const [lat, lon, place] = plz[code];
    return { lat, lon, label: `${code} ${place}` };
  }
  const name = raw.replace(/\b\d{4,5}\b/g, "").trim().toLowerCase();
  const hit = places[name] ?? places[name.replace(/\s*\(.*\)$/, "")];
  if (hit) return { lat: hit[0], lon: hit[1], label: hit[2] };
  // "Frankfurt" → "Frankfurt am Main": lấy địa danh bắt đầu bằng chữ đã gõ, ưu tiên tên ngắn nhất
  if (name.length >= 3) {
    const keys = Object.keys(places).filter((k) => k.startsWith(name));
    keys.sort((a, b) => a.length - b.length);
    const k = keys[0];
    if (k) return { lat: places[k][0], lon: places[k][1], label: places[k][2] };
  }
  return null;
}

/** Toạ độ theo PLZ (ưu tiên) hoặc thành phố — dùng khi lưu hồ sơ không có toạ độ riêng */
export function geocodeAddress(plz: string, city: string): { lat: number; lon: number } | null {
  const p = resolveLocation(plz) ?? resolveLocation(city);
  return p ? { lat: p.lat, lon: p.lon } : null;
}

export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// ---- Đọc hồ sơ ----

type ProviderRow = {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  services: string;
  street: string;
  plz: string;
  city: string;
  lat: number | null;
  lon: number | null;
  phone: string;
  email: string;
  website: string;
  whatsapp: string;
  online: number;
  evening: number;
  status: ProviderStatus;
  confirmed: number;
  origin: ProviderOrigin;
  source_name: string;
  source_url: string;
  source_license: string;
  source_ref: string;
  submitter_email: string;
  contact_person: string;
  hours: string;
  facebook: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  description_de: string;
  owner_user_id: number | null;
  verified: number;
  logo_at: number | null;
  photos: string;
  created_at: string;
  updated_at: string;
  rating_avg?: number | null;
  rating_count?: number;
};

function parseList(json: string): string[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function parseHours(json: string): OpeningHours {
  try {
    const v = JSON.parse(json) as Record<string, unknown>;
    const out: OpeningHours = {};
    for (const d of WEEKDAYS) if (typeof v?.[d] === "string" && (v[d] as string).trim()) out[d] = (v[d] as string).trim();
    return out;
  } catch {
    return {};
  }
}

function parseNums(json: string): number[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v.filter((x): x is number => Number.isInteger(x)) : [];
  } catch {
    return [];
  }
}

const toProvider = (r: ProviderRow): Provider => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  category: (isDirCategory(r.category) ? r.category : "dich-vu-khac") as DirCategoryId,
  description: r.description,
  services: parseList(r.services),
  street: r.street,
  plz: r.plz,
  city: r.city,
  lat: r.lat,
  lon: r.lon,
  phone: r.phone,
  email: r.email,
  website: r.website,
  whatsapp: r.whatsapp,
  online: !!r.online,
  evening: !!r.evening,
  status: r.status,
  confirmed: !!r.confirmed,
  origin: r.origin,
  sourceName: r.source_name,
  sourceUrl: r.source_url,
  sourceLicense: r.source_license,
  sourceRef: r.source_ref,
  submitterEmail: r.submitter_email,
  contactPerson: r.contact_person ?? "",
  hours: parseHours(r.hours ?? "{}"),
  facebook: r.facebook ?? "",
  instagram: r.instagram ?? "",
  tiktok: r.tiktok ?? "",
  youtube: r.youtube ?? "",
  descriptionDe: r.description_de ?? "",
  ownerUserId: r.owner_user_id ?? null,
  verified: !!r.verified,
  logoAt: r.logo_at ?? null,
  photos: parseNums(r.photos ?? "[]"),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const RATING_JOIN = `LEFT JOIN (
  SELECT provider_id, AVG(rating) AS rating_avg, COUNT(*) AS rating_count
  FROM dir_reviews WHERE status = 'published' GROUP BY provider_id
) rv ON rv.provider_id = p.id`;

export type ProviderQuery = {
  category?: DirCategoryId;
  q?: string;
  near?: { lat: number; lon: number; radiusKm: number };
  online?: boolean;
  evening?: boolean;
  confirmed?: boolean;
  /** Chỉ các hồ sơ này (vd: đã lưu) */
  ids?: number[];
  sort?: "relevance" | "distance" | "name" | "rating" | "newest";
};

/** Hồ sơ đang hiện, lọc + sắp xếp (vài nghìn dòng → lọc trong bộ nhớ là đủ nhanh) */
export function listProviders(query: ProviderQuery = {}): ProviderListItem[] {
  const where = ["p.status = 'published'"];
  const args: (string | number)[] = [];
  if (query.category) {
    where.push("p.category = ?");
    args.push(query.category);
  }
  if (query.online) where.push("p.online = 1");
  if (query.evening) where.push("p.evening = 1");
  if (query.confirmed) where.push("p.confirmed = 1");
  if (query.ids) {
    if (!query.ids.length) return [];
    where.push(`p.id IN (${query.ids.map(() => "?").join(",")})`);
    args.push(...query.ids);
  }
  const rows = db()
    .prepare(`SELECT p.*, rv.rating_avg, rv.rating_count FROM dir_providers p ${RATING_JOIN} WHERE ${where.join(" AND ")}`)
    .all(...args) as ProviderRow[];

  const terms = fold(query.q ?? "").split(/\s+/).filter(Boolean);
  const near = query.near;
  const items: ProviderListItem[] = [];
  const scores = new Map<number, number>();
  for (const r of rows) {
    const p = toProvider(r);
    let score = 0;
    if (terms.length) {
      const name = fold(p.name);
      const hay = fold([p.name, p.description, p.descriptionDe, p.services.join(" "), p.city, p.plz, p.contactPerson].join(" "));
      if (!terms.every((t) => hay.includes(t))) continue;
      score = terms.filter((t) => name.includes(t)).length;
    }
    let dist: number | null = null;
    if (near) {
      if (p.lat == null || p.lon == null) continue;
      dist = distanceKm(near, { lat: p.lat, lon: p.lon });
      if (dist > near.radiusKm) continue;
    }
    items.push({ ...p, distanceKm: dist, ratingAvg: r.rating_avg ?? null, ratingCount: r.rating_count ?? 0 });
    scores.set(p.id, score);
  }

  const sort = query.sort ?? (near ? "distance" : "relevance");
  const byName = (a: Provider, b: Provider) => a.name.localeCompare(b.name, "de");
  const score = (p: ProviderListItem) => scores.get(p.id) ?? 0;
  return items.sort((a, b) => {
    if (sort === "distance" && a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
    if (sort === "name") return byName(a, b);
    if (sort === "newest") return b.createdAt.localeCompare(a.createdAt);
    if (sort === "rating") return (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0) || b.ratingCount - a.ratingCount || byName(a, b);
    // Liên quan: khớp tên trước, rồi hồ sơ đã xác nhận (có mô tả đầy đủ), rồi A–Z
    return score(b) - score(a) || Number(b.verified) - Number(a.verified) || Number(b.confirmed) - Number(a.confirmed) || byName(a, b);
  });
}

/** Số hồ sơ đang hiện của từng ngành */
export function countByCategory(): Record<string, number> {
  const rows = db()
    .prepare("SELECT category, COUNT(*) AS n FROM dir_providers WHERE status = 'published' GROUP BY category")
    .all() as { category: string; n: number }[];
  return Object.fromEntries(rows.map((r) => [r.category, r.n]));
}

export function getProviderBySlug(slug: string, opts: { includeHidden?: boolean } = {}): ProviderListItem | null {
  const r = db()
    .prepare(`SELECT p.*, rv.rating_avg, rv.rating_count FROM dir_providers p ${RATING_JOIN} WHERE p.slug = ?`)
    .get(slug) as ProviderRow | undefined;
  if (!r || (!opts.includeHidden && r.status !== "published")) return null;
  return { ...toProvider(r), distanceKm: null, ratingAvg: r.rating_avg ?? null, ratingCount: r.rating_count ?? 0 };
}

export function getProvider(id: number): Provider | null {
  const r = db().prepare("SELECT * FROM dir_providers WHERE id = ?").get(id) as ProviderRow | undefined;
  return r ? toProvider(r) : null;
}

/** Vài hồ sơ cùng ngành, gần nhất (hoặc A–Z nếu không có toạ độ) — cuối trang hồ sơ */
export function similarProviders(p: Provider, limit = 4): ProviderListItem[] {
  const all = listProviders({ category: p.category }).filter((x) => x.id !== p.id);
  if (p.lat != null && p.lon != null) {
    const here = { lat: p.lat, lon: p.lon };
    for (const x of all) x.distanceKm = x.lat != null && x.lon != null ? distanceKm(here, { lat: x.lat, lon: x.lon }) : null;
    all.sort((a, b) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9));
  }
  return all.slice(0, limit);
}

/** Hồ sơ đã xác nhận / mới nhất thuộc các ngành — hộp gợi ý cuối bài cẩm nang */
export function providersForCategories(categories: DirCategoryId[], limit = 4): ProviderListItem[] {
  if (!categories.length) return [];
  const out = categories.flatMap((c) => listProviders({ category: c }));
  out.sort((a, b) => Number(b.confirmed) - Number(a.confirmed) || (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0) || b.createdAt.localeCompare(a.createdAt));
  return out.slice(0, limit);
}

/** Mọi slug đang hiện (sitemap) */
export function publishedProviderSlugs(): { slug: string; updatedAt: string }[] {
  return db()
    .prepare("SELECT slug, updated_at AS updatedAt FROM dir_providers WHERE status = 'published' ORDER BY id")
    .all() as { slug: string; updatedAt: string }[];
}

// ---- Ghi hồ sơ ----

export type ProviderInput = {
  name: string;
  category: DirCategoryId;
  description?: string;
  services?: string[];
  street?: string;
  plz?: string;
  city?: string;
  lat?: number | null;
  lon?: number | null;
  phone?: string;
  email?: string;
  website?: string;
  whatsapp?: string;
  online?: boolean;
  evening?: boolean;
  status?: ProviderStatus;
  confirmed?: boolean;
  origin?: ProviderOrigin;
  sourceName?: string;
  sourceUrl?: string;
  sourceLicense?: string;
  sourceRef?: string;
  submitterEmail?: string;
  submittedBy?: number | null;
  // Trường thêm sau: undefined = giữ nguyên khi sửa (nhập lại dữ liệu nguồn không xoá giờ mở cửa admin đã điền)
  contactPerson?: string;
  hours?: OpeningHours;
  facebook?: string;
  instagram?: string;
  tiktok?: string;
  youtube?: string;
  descriptionDe?: string;
  ownerUserId?: number | null;
  verified?: boolean;
};

/** Giá trị cột cho các trường thêm sau: null = giữ nguyên (COALESCE) */
function extraValues(input: ProviderInput) {
  const t = (v: string | undefined) => (v === undefined ? null : v.trim());
  return [
    t(input.contactPerson),
    input.hours === undefined ? null : JSON.stringify(input.hours),
    t(input.facebook),
    t(input.instagram),
    t(input.tiktok),
    t(input.youtube),
    t(input.descriptionDe),
    input.verified === undefined ? null : input.verified ? 1 : 0,
  ];
}
const EXTRA_SET = `contact_person = COALESCE(?, contact_person), hours = COALESCE(?, hours), facebook = COALESCE(?, facebook),
  instagram = COALESCE(?, instagram), tiktok = COALESCE(?, tiktok), youtube = COALESCE(?, youtube),
  description_de = COALESCE(?, description_de), verified = COALESCE(?, verified)`;

function uniqueProviderSlug(d: DatabaseSync, base: string, exceptId: number | null): string {
  const root = slugify(base) || "ho-so";
  const taken = d.prepare("SELECT 1 FROM dir_providers WHERE slug = ? AND id IS NOT ?");
  for (let n = 1; ; n++) {
    const slug = n === 1 ? root : `${root}-${n}`;
    if (!RESERVED_PROVIDER_SLUGS.has(slug) && !taken.get(slug, exceptId)) return slug;
  }
}

/** Website: thêm https:// nếu thiếu; chỉ nhận http(s) */
export function cleanUrl(raw: string): string {
  const v = raw.trim();
  if (!v) return "";
  const url = /^https?:\/\//i.test(v) ? v : `https://${v}`;
  try {
    const u = new URL(url);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : "";
  } catch {
    return "";
  }
}

function coords(input: ProviderInput) {
  if (input.lat != null && input.lon != null && Number.isFinite(input.lat) && Number.isFinite(input.lon)) return { lat: input.lat, lon: input.lon };
  return geocodeAddress(input.plz ?? "", input.city ?? "");
}

export function createProvider(input: ProviderInput): { id: number; slug: string } {
  const d = db();
  const slug = uniqueProviderSlug(d, `${input.name} ${input.city ?? ""}`, null);
  const c = coords(input);
  const r = d
    .prepare(
      `INSERT INTO dir_providers (slug, name, category, description, services, street, plz, city, lat, lon, phone, email, website, whatsapp,
        online, evening, status, confirmed, origin, source_name, source_url, source_license, source_ref, submitter_email, submitted_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      slug,
      input.name.trim(),
      input.category,
      input.description?.trim() ?? "",
      JSON.stringify(input.services ?? []),
      input.street?.trim() ?? "",
      input.plz?.trim() ?? "",
      input.city?.trim() ?? "",
      c?.lat ?? null,
      c?.lon ?? null,
      input.phone?.trim() ?? "",
      input.email?.trim() ?? "",
      cleanUrl(input.website ?? ""),
      input.whatsapp?.trim() ?? "",
      input.online ? 1 : 0,
      input.evening ? 1 : 0,
      input.status ?? "pending",
      input.confirmed ? 1 : 0,
      input.origin ?? "admin",
      input.sourceName ?? "",
      input.sourceUrl ?? "",
      input.sourceLicense ?? "",
      input.sourceRef ?? "",
      input.submitterEmail ?? "",
      input.submittedBy ?? null,
    );
  const id = Number(r.lastInsertRowid);
  d.prepare(`UPDATE dir_providers SET ${EXTRA_SET}, owner_user_id = ? WHERE id = ?`).run(...extraValues(input), input.ownerUserId ?? null, id);
  return { id, slug };
}

/** Sửa hồ sơ (slug giữ nguyên để link cũ không gãy) */
export function updateProvider(id: number, input: ProviderInput) {
  const c = coords(input);
  db()
    .prepare(
      `UPDATE dir_providers SET name = ?, category = ?, description = ?, services = ?, street = ?, plz = ?, city = ?, lat = ?, lon = ?,
        phone = ?, email = ?, website = ?, whatsapp = ?, online = ?, evening = ?, status = ?, confirmed = ?, ${EXTRA_SET},
        updated_at = datetime('now')
       WHERE id = ?`,
    )
    .run(
      input.name.trim(),
      input.category,
      input.description?.trim() ?? "",
      JSON.stringify(input.services ?? []),
      input.street?.trim() ?? "",
      input.plz?.trim() ?? "",
      input.city?.trim() ?? "",
      c?.lat ?? null,
      c?.lon ?? null,
      input.phone?.trim() ?? "",
      input.email?.trim() ?? "",
      cleanUrl(input.website ?? ""),
      input.whatsapp?.trim() ?? "",
      input.online ? 1 : 0,
      input.evening ? 1 : 0,
      input.status ?? "pending",
      input.confirmed ? 1 : 0,
      ...extraValues(input),
      id,
    );
}

export function setProviderStatus(id: number, status: ProviderStatus) {
  db().prepare("UPDATE dir_providers SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
}

/** Xóa hẳn hồ sơ + đánh giá + lượt lưu (yêu cầu xóa theo DSGVO) */
export function deleteProvider(id: number) {
  const d = db();
  d.exec("BEGIN");
  try {
    d.prepare("DELETE FROM dir_reviews WHERE provider_id = ?").run(id);
    d.prepare("DELETE FROM dir_favorites WHERE provider_id = ?").run(id);
    d.prepare("DELETE FROM dir_stats WHERE provider_id = ?").run(id);
    d.prepare("UPDATE dir_requests SET provider_id = NULL WHERE provider_id = ?").run(id);
    d.prepare("DELETE FROM dir_providers WHERE id = ?").run(id);
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
  fs.rmSync(imageDir(id), { recursive: true, force: true });
}

export type AdminProviderFilter = { status?: ProviderStatus | "all"; origin?: ProviderOrigin | "all"; q?: string; category?: DirCategoryId };

export function adminListProviders(f: AdminProviderFilter = {}, limit = 300): { items: Provider[]; total: number } {
  const where: string[] = [];
  const args: string[] = [];
  if (f.status && f.status !== "all") {
    where.push("status = ?");
    args.push(f.status);
  }
  if (f.origin && f.origin !== "all") {
    where.push("origin = ?");
    args.push(f.origin);
  }
  if (f.category) {
    where.push("category = ?");
    args.push(f.category);
  }
  const rows = db()
    .prepare(`SELECT * FROM dir_providers ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY updated_at DESC, id DESC`)
    .all(...args) as ProviderRow[];
  const terms = fold(f.q ?? "").split(/\s+/).filter(Boolean);
  const all = rows.map(toProvider).filter((p) => !terms.length || terms.every((t) => fold(`${p.name} ${p.city} ${p.plz} ${p.email}`).includes(t)));
  return { items: all.slice(0, limit), total: all.length };
}

export function adminDirCounts(): { pending: number; published: number; hidden: number; pendingReviews: number; openRequests: number } {
  const d = db();
  const n = (sql: string) => (d.prepare(sql).get() as { n: number }).n;
  return {
    pending: n("SELECT COUNT(*) AS n FROM dir_providers WHERE status = 'pending'"),
    published: n("SELECT COUNT(*) AS n FROM dir_providers WHERE status = 'published'"),
    hidden: n("SELECT COUNT(*) AS n FROM dir_providers WHERE status = 'hidden'"),
    pendingReviews: n("SELECT COUNT(*) AS n FROM dir_reviews WHERE status = 'pending'"),
    openRequests: n("SELECT COUNT(*) AS n FROM dir_requests WHERE status = 'open'"),
  };
}

// ---- Nhập dữ liệu thu thập từ nguồn công khai ----

export type ImportRow = Omit<ProviderInput, "origin" | "status"> & { sourceRef: string };
export type ImportResult = { added: number; updated: number; skipped: number; errors: string[] };

/**
 * Nhập / cập nhật theo (sourceName, sourceRef): bản ghi đã có thì chỉ cập nhật khi nhà cung cấp chưa tự xác nhận
 * (không ghi đè nội dung chủ hồ sơ đã sửa) và giữ nguyên trạng thái ẩn / hiện admin đã chọn.
 */
export function importProviders(rows: ImportRow[], status: ProviderStatus): ImportResult {
  const d = db();
  const res: ImportResult = { added: 0, updated: 0, skipped: 0, errors: [] };
  const find = d.prepare("SELECT id, confirmed, status FROM dir_providers WHERE source_name = ? AND source_ref = ?");
  d.exec("BEGIN");
  try {
    rows.forEach((row, i) => {
      if (!row.name?.trim() || !isDirCategory(row.category ?? "") || !row.sourceRef || !row.sourceName) {
        res.errors.push(`Dòng ${i + 1}: thiếu name / category hợp lệ / sourceName / sourceRef`);
        return;
      }
      const old = find.get(row.sourceName, row.sourceRef) as { id: number; confirmed: number; status: ProviderStatus } | undefined;
      if (!old) {
        createProvider({ ...row, origin: "import", status, confirmed: false });
        res.added++;
      } else if (old.confirmed) {
        res.skipped++;
      } else {
        updateProvider(old.id, { ...row, status: old.status, confirmed: false });
        d.prepare("UPDATE dir_providers SET source_url = ?, source_license = ? WHERE id = ?").run(row.sourceUrl ?? "", row.sourceLicense ?? "", old.id);
        res.updated++;
      }
    });
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
  return res;
}

// ---- Lưu (yêu thích) ----

export function isFavorite(userId: number, providerId: number): boolean {
  return !!db().prepare("SELECT 1 FROM dir_favorites WHERE user_id = ? AND provider_id = ?").get(userId, providerId);
}

/** Bật / tắt lưu; trả về trạng thái mới */
export function toggleFavorite(userId: number, providerId: number): boolean {
  const d = db();
  if (isFavorite(userId, providerId)) {
    d.prepare("DELETE FROM dir_favorites WHERE user_id = ? AND provider_id = ?").run(userId, providerId);
    return false;
  }
  d.prepare("INSERT OR IGNORE INTO dir_favorites (user_id, provider_id) VALUES (?, ?)").run(userId, providerId);
  return true;
}

export function favoriteIds(userId: number): number[] {
  return (db().prepare("SELECT provider_id FROM dir_favorites WHERE user_id = ? ORDER BY created_at DESC").all(userId) as { provider_id: number }[]).map(
    (r) => r.provider_id,
  );
}

// ---- Đánh giá (duyệt trước khi hiện) ----

type ReviewRow = { id: number; provider_id: number; user_id: number; user_name: string | null; rating: number; text: string; status: ReviewStatus; created_at: string };
const toReview = (r: ReviewRow): Review => ({
  id: r.id,
  providerId: r.provider_id,
  userId: r.user_id,
  userName: r.user_name ?? "Người dùng",
  rating: r.rating,
  text: r.text,
  status: r.status,
  createdAt: r.created_at,
});

export function listReviews(providerId: number): Review[] {
  return (
    db()
      .prepare(
        `SELECT r.*, u.name AS user_name FROM dir_reviews r LEFT JOIN users u ON u.id = r.user_id
         WHERE r.provider_id = ? AND r.status = 'published' ORDER BY r.created_at DESC`,
      )
      .all(providerId) as ReviewRow[]
  ).map(toReview);
}

export function getUserReview(providerId: number, userId: number): Review | null {
  const r = db()
    .prepare("SELECT r.*, u.name AS user_name FROM dir_reviews r LEFT JOIN users u ON u.id = r.user_id WHERE r.provider_id = ? AND r.user_id = ?")
    .get(providerId, userId) as ReviewRow | undefined;
  return r ? toReview(r) : null;
}

/** Viết / sửa đánh giá của mình → quay về chờ duyệt */
export function saveReview(providerId: number, userId: number, rating: number, text: string) {
  db()
    .prepare(
      `INSERT INTO dir_reviews (provider_id, user_id, rating, text, status) VALUES (?, ?, ?, ?, 'pending')
       ON CONFLICT (provider_id, user_id) DO UPDATE SET rating = excluded.rating, text = excluded.text, status = 'pending', created_at = datetime('now')`,
    )
    .run(providerId, userId, rating, text);
}

export function deleteOwnReview(providerId: number, userId: number) {
  db().prepare("DELETE FROM dir_reviews WHERE provider_id = ? AND user_id = ?").run(providerId, userId);
}

export type AdminReview = Review & { providerName: string; providerSlug: string };

export function adminListReviews(status: ReviewStatus | "all" = "pending", limit = 200): AdminReview[] {
  const rows = db()
    .prepare(
      `SELECT r.*, u.name AS user_name, p.name AS provider_name, p.slug AS provider_slug
       FROM dir_reviews r LEFT JOIN users u ON u.id = r.user_id JOIN dir_providers p ON p.id = r.provider_id
       ${status === "all" ? "" : "WHERE r.status = ?"} ORDER BY r.created_at DESC LIMIT ?`,
    )
    .all(...(status === "all" ? [limit] : [status, limit])) as (ReviewRow & { provider_name: string; provider_slug: string })[];
  return rows.map((r) => ({ ...toReview(r), providerName: r.provider_name, providerSlug: r.provider_slug }));
}

export function setReviewStatus(id: number, status: ReviewStatus) {
  db().prepare("UPDATE dir_reviews SET status = ? WHERE id = ?").run(status, id);
}

export function deleteReview(id: number) {
  db().prepare("DELETE FROM dir_reviews WHERE id = ?").run(id);
}

// ---- Yêu cầu: nhận hồ sơ / xóa / sửa / báo vi phạm ----

export function saveDirRequest(r: { providerId: number | null; kind: DirRequestKind; name: string; email: string; message: string; userId: number | null }): number {
  const res = db()
    .prepare("INSERT INTO dir_requests (provider_id, kind, name, email, message, user_id) VALUES (?, ?, ?, ?, ?, ?)")
    .run(r.providerId, r.kind, r.name, r.email, r.message, r.userId);
  return Number(res.lastInsertRowid);
}

export function listDirRequests(status: "open" | "done" | "all" = "open", limit = 200): DirRequest[] {
  const rows = db()
    .prepare(
      `SELECT q.*, p.name AS provider_name, p.slug AS provider_slug, u.name AS user_name
       FROM dir_requests q LEFT JOIN dir_providers p ON p.id = q.provider_id LEFT JOIN users u ON u.id = q.user_id
       ${status === "all" ? "" : "WHERE q.status = ?"} ORDER BY q.id DESC LIMIT ?`,
    )
    .all(...(status === "all" ? [limit] : [status, limit])) as {
    id: number;
    provider_id: number | null;
    provider_name: string | null;
    provider_slug: string | null;
    kind: DirRequestKind;
    user_id: number | null;
    user_name: string | null;
    name: string;
    email: string;
    message: string;
    status: "open" | "done";
    created_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    providerId: r.provider_id,
    providerName: r.provider_name,
    providerSlug: r.provider_slug,
    kind: r.kind,
    userId: r.user_id ?? null,
    userName: r.user_name ?? null,
    name: r.name,
    email: r.email,
    message: r.message,
    status: r.status,
    createdAt: r.created_at,
  }));
}

export function setDirRequestStatus(id: number, status: "open" | "done") {
  db().prepare("UPDATE dir_requests SET status = ? WHERE id = ?").run(status, id);
}

export function getDirRequest(id: number): DirRequest | null {
  return listDirRequests("all", 100000).find((r) => r.id === id) ?? null;
}

// ---- Chủ hồ sơ ----

/** Giao quyền quản lý (null = thu hồi). Có chủ → hồ sơ coi như đã được nhà cung cấp xác nhận */
export function setProviderOwner(id: number, userId: number | null) {
  db()
    .prepare(`UPDATE dir_providers SET owner_user_id = ?, confirmed = CASE WHEN ? IS NULL THEN confirmed ELSE 1 END, updated_at = datetime('now') WHERE id = ?`)
    .run(userId, userId, id);
}

/** Hồ sơ do tài khoản này quản lý (mọi trạng thái) */
export function listOwnedProviders(userId: number): Provider[] {
  return (db().prepare("SELECT * FROM dir_providers WHERE owner_user_id = ? ORDER BY name").all(userId) as ProviderRow[]).map(toProvider);
}

export function ownerName(userId: number): { name: string; email: string } | null {
  return (db().prepare("SELECT name, email FROM users WHERE id = ?").get(userId) as { name: string; email: string } | undefined) ?? null;
}

// ---- Thống kê (lượt xem / bấm liên hệ theo ngày) ----

const today = () => new Date().toISOString().slice(0, 10);

export function trackProvider(id: number, kind: "views" | "contacts") {
  db()
    .prepare(`INSERT INTO dir_stats (provider_id, day, ${kind}) VALUES (?, ?, 1) ON CONFLICT (provider_id, day) DO UPDATE SET ${kind} = ${kind} + 1`)
    .run(id, today());
}

export type ProviderStats = { views30: number; contacts30: number; viewsAll: number; contactsAll: number; days: { day: string; views: number; contacts: number }[] };

export function providerStats(id: number): ProviderStats {
  const rows = db().prepare("SELECT day, views, contacts FROM dir_stats WHERE provider_id = ? ORDER BY day").all(id) as { day: string; views: number; contacts: number }[];
  const since = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10);
  const recent = rows.filter((r) => r.day >= since);
  const sum = (list: typeof rows, k: "views" | "contacts") => list.reduce((n, r) => n + r[k], 0);
  // 30 ngày gần nhất, kể cả ngày không có lượt nào
  const byDay = new Map(recent.map((r) => [r.day, r]));
  const days = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10);
    const r = byDay.get(day);
    return { day, views: r?.views ?? 0, contacts: r?.contacts ?? 0 };
  });
  return { views30: sum(recent, "views"), contacts30: sum(recent, "contacts"), viewsAll: sum(rows, "views"), contactsAll: sum(rows, "contacts"), days };
}

// ---- Ảnh: logo + tối đa MAX_PHOTOS ảnh giới thiệu, file nằm cạnh DB (volume trên VPS) ----

export const DIR_IMAGE_MAX_BYTES = 1.5 * 1024 * 1024; // trình duyệt đã thu nhỏ trước khi gửi
const imageDir = (id: number) => path.join(DIR_IMAGE_DIR, String(id));

/** Ghi ảnh (đã kiểm tra định dạng theo byte đầu); trả lỗi dạng chữ hoặc null */
export function saveProviderImage(id: number, slot: "logo" | "photo", bytes: Uint8Array): string | null {
  if (bytes.byteLength > DIR_IMAGE_MAX_BYTES) return "Ảnh quá lớn (tối đa 1,5 MB)";
  if (!imageType(bytes)) return "Chỉ nhận ảnh JPEG, PNG hoặc WebP";
  const p = getProvider(id);
  if (!p) return "Hồ sơ không còn";
  fs.mkdirSync(imageDir(id), { recursive: true });
  const at = Date.now();
  if (slot === "logo") {
    fs.writeFileSync(path.join(imageDir(id), "logo"), bytes);
    db().prepare("UPDATE dir_providers SET logo_at = ?, updated_at = datetime('now') WHERE id = ?").run(at, id);
    return null;
  }
  if (p.photos.length >= MAX_PHOTOS) return `Tối đa ${MAX_PHOTOS} ảnh — xóa bớt ảnh cũ trước`;
  fs.writeFileSync(path.join(imageDir(id), String(at)), bytes);
  db().prepare("UPDATE dir_providers SET photos = ?, updated_at = datetime('now') WHERE id = ?").run(JSON.stringify([...p.photos, at]), id);
  return null;
}

export function removeProviderImage(id: number, file: "logo" | number) {
  const p = getProvider(id);
  if (!p) return;
  if (file === "logo") {
    fs.rmSync(path.join(imageDir(id), "logo"), { force: true });
    db().prepare("UPDATE dir_providers SET logo_at = NULL WHERE id = ?").run(id);
    return;
  }
  if (!p.photos.includes(file)) return;
  fs.rmSync(path.join(imageDir(id), String(file)), { force: true });
  db().prepare("UPDATE dir_providers SET photos = ? WHERE id = ?").run(JSON.stringify(p.photos.filter((x) => x !== file)), id);
}

/** null = không có ảnh */
export function readProviderImage(id: number, file: "logo" | number): { bytes: Buffer; type: string } | null {
  try {
    const bytes = fs.readFileSync(path.join(imageDir(id), String(file)));
    const type = imageType(bytes);
    return type ? { bytes, type } : null;
  } catch {
    return null;
  }
}
