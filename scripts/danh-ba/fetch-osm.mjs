// Thu thập địa điểm cộng đồng & dịch vụ người Việt tại Đức từ OpenStreetMap (Overpass API + Photon OSM API)
// Dữ liệu © OpenStreetMap contributors, giấy phép ODbL 1.0 — phải ghi nguồn (trang hồ sơ tự hiện nguồn + giấy phép).
//
// Chạy: node scripts/danh-ba/fetch-osm.mjs [thư/mục/ra]
// Ghi:
//   content/danh-ba/osm-seed.json — file seed công khai tự nạp lần đầu vào Danh bạ
//   data/osm-cong-dong.json       — bản sao dùng để tải lên thủ công ở /admin/danh-ba/nhap
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = process.argv[2] ?? path.join(process.cwd(), "data");
const GEO = JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "danh-ba", "geo-de.json"), "utf8"));
const PLZ_POINTS = Object.values(GEO.plz);

function nearestCity(lat, lon) {
  let best = null;
  let bestD = Infinity;
  const k = Math.cos((lat * Math.PI) / 180);
  for (const [a, b, place] of PLZ_POINTS) {
    const d = (a - lat) ** 2 + ((b - lon) * k) ** 2;
    if (d < bestD) [bestD, best] = [d, place];
  }
  return bestD < 0.01 ? best : "";
}

const UA = "HalloVN/1.0 (+https://hallovn.de)";
const OVERPASS_URL = "https://overpass-api.de/api/interpreter";
const OVERPASS_GROUPS = [
  `nwr(area.de)["language:vi"~"^(yes|main|only)$"];`,
  `nwr(area.de)["amenity"="place_of_worship"]["religion"="buddhist"];`,
  `nwr(area.de)["office"~"^(association|ngo)$"]["name"~"Viet|Việt"];`,
  `nwr(area.de)["origin"~"vietnam",i];`,
];
const buildOverpassQuery = (body) => `[out:json][timeout:60];area["ISO3166-1"="DE"][admin_level=2]->.de;(${body});out center tags;`;

const PHOTON_QUERIES = [
  "Dong Xuan",
  "Chùa",
  "Pagode Viên Giác",
  "Pagode Linh Thứu",
  "Pagode Phổ Bảo",
  "Pagode Khuông Việt",
  "Pagode Tâm Giác",
  "Pagode Từ Ân",
  "Viet Markt",
  "Vietnam Markt",
  "Vietnamesischer Verein",
  "Hội người Việt",
];

const VIET = "[Vv]iet|[Vv]iệt|[Ss]ai ?[Gg]on|[Hh]a ?[Nn]oi|[Hh]à ?[Nn]ội|[Hh]uế|[Mm]ekong|[Cc]hùa|[Dd]ong [Xx]uan|[Đđ]ồng [Xx]uân";
const VIET_RE = new RegExp(VIET);
const VIET_DIACRITICS = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const OTHER_BUDDHIST = /nepal|thai|tib|lao|khmer|kambod|cambod|sri|lanka|japan|zen|chin|korea|burm|myanmar|mongol|shambhala|diamond|kagyu|theravada|wat\b/i;

function isVietTemple(name, t = {}) {
  const all = `${name} ${t["name:vi"] ?? ""} ${t.denomination ?? ""} ${t.description ?? ""}`;
  if (OTHER_BUDDHIST.test(all)) return false;
  return !!t["name:vi"] || VIET_RE.test(all) || VIET_DIACRITICS.test(all) || /vietnam/i.test(all) || /^(pagode|chua|tempel)\s+[A-ZĐ]/i.test(name);
}

const FOOD_VALUES = /^(restaurant|fast_food|cafe|food_court|biergarten|bar|pub)$/;
const ALLOWED_PHOTON_KEYS = new Set(["amenity", "shop", "office", "healthcare", "craft", "club", "tourism"]);
const OSM_TYPE_MAP = { N: "node", W: "way", R: "relation" };

function categoryOf(t) {
  if (t.amenity === "place_of_worship" || t.amenity === "community_centre" || t.amenity === "social_facility" || t.club) return "hoi-doan-chua";
  if (t.office === "association" || t.office === "ngo" || t.office === "religion") return "hoi-doan-chua";
  if (t.amenity && /doctors|dentist|pharmacy|clinic|hospital/.test(t.amenity)) return "suc-khoe";
  if (t.healthcare) return "suc-khoe";
  if (t.office === "lawyer" || t.office === "tax_advisor" || t.office === "accountant" || t.office === "notary") return "phap-luat-thue";
  if (t.office === "insurance" || t.office === "financial") return "bao-hiem-tai-chinh";
  if (t.office === "estate_agent") return "nha-o";
  if (t.office === "translator") return "dich-thuat";
  if (t.amenity === "driving_school" || t.shop === "car_repair") return "o-to-lai-xe";
  if (t.amenity === "language_school" || t.amenity === "school") return "hoc-tieng-nghe";
  if (t.craft) return "tho-xay-dung";
  if (t.amenity && FOOD_VALUES.test(t.amenity)) return "cho-an-uong";
  if (/vietnamese/.test(t.cuisine ?? "") && !t.shop) return "cho-an-uong";
  if (t.shop && /supermarket|convenience|deli|greengrocer|food|mall|department_store/.test(t.shop)) return "cho-an-uong";
  if (t.amenity === "marketplace") return "cho-an-uong";
  return "dich-vu-khac";
}

function describeElement(category, t) {
  const speaksVi = /^(yes|main|only)$/i.test(t["language:vi"] ?? "");
  const suffix = speaksVi ? " (có ghi nhận hỗ trợ tiếng Việt trên OpenStreetMap)" : "";
  if (category === "hoi-doan-chua") {
    if (t.amenity === "place_of_worship") {
      return `Chùa / nơi sinh hoạt tôn giáo cộng đồng Việt Nam${suffix}`;
    }
    return `Hội đoàn / trung tâm cộng đồng người Việt${suffix}`;
  }
  if (category === "suc-khoe") {
    if (t.amenity === "dentist") return `Nha sĩ / phòng khám răng${suffix}`;
    if (t.amenity === "pharmacy") return `Nhà thuốc${suffix}`;
    return `Bác sĩ / phòng khám${suffix}`;
  }
  if (category === "phap-luat-thue") return `Văn phòng luật / tư vấn thuế${suffix}`;
  if (category === "bao-hiem-tai-chinh") return `Tư vấn bảo hiểm / tài chính${suffix}`;
  if (category === "dich-thuat") return `Dịch thuật / phiên dịch${suffix}`;
  if (category === "o-to-lai-xe") return t.amenity === "driving_school" ? `Trường dạy lái xe${suffix}` : `Dịch vụ ô tô / sửa xe${suffix}`;
  if (category === "hoc-tieng-nghe") return `Trường tiếng / đào tạo${suffix}`;
  if (category === "nha-o") return `Dịch vụ nhà ở / bất động sản${suffix}`;
  if (category === "tho-xay-dung") return `Thợ thủ công / xây dựng${suffix}`;
  if (category === "cho-an-uong") return t.shop || t.amenity === "marketplace" ? "Chợ / siêu thị thực phẩm Việt – Á" : "Quán ăn Việt Nam";
  if (t.shop === "travel_agency") return `Đại lý du lịch / vé máy bay${suffix}`;
  return speaksVi ? "Dịch vụ có ghi nhận hỗ trợ tiếng Việt trên OpenStreetMap" : "Cơ sở cộng đồng / dịch vụ người Việt tại Đức";
}

const clean = (v) => (typeof v === "string" ? v.split(";")[0].trim() : "");

async function queryOverpass(body) {
  for (let round = 0; round < 2; round++) {
    try {
      const res = await fetch(OVERPASS_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
        body: new URLSearchParams({ data: buildOverpassQuery(body) }),
        signal: AbortSignal.timeout(65_000),
      });
      if (res.ok) {
        const txt = await res.text();
        if (txt.trim().startsWith("{")) {
          const json = JSON.parse(txt);
          if (!/timed out|out of memory/i.test(json.remark ?? "")) return json.elements ?? [];
        }
      }
      console.warn(`Overpass ${res.status} (lần ${round + 1}) cho ${body.slice(0, 50)}…`);
    } catch (e) {
      console.warn(`Overpass lỗi (lần ${round + 1}) cho ${body.slice(0, 50)}…: ${e.message}`);
    }
    if (round === 0) await new Promise((r) => setTimeout(r, 8000));
  }
  return [];
}

async function fetchPhoton() {
  const out = [];
  for (const q of PHOTON_QUERIES) {
    try {
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=30&bbox=5.86,47.27,15.04,55.06`;
      const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) {
        console.warn(`Photon ${res.status} cho "${q}"`);
        continue;
      }
      const json = await res.json();
      const features = Array.isArray(json.features) ? json.features : [];
      console.log(`Photon "${q}" → ${features.length}`);
      out.push(...features);
    } catch (e) {
      console.warn(`Photon lỗi cho "${q}": ${e.message}`);
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return out;
}

const byRef = new Map();

// 1. Overpass API (truy vấn theo tag chính xác)
for (const body of OVERPASS_GROUPS) {
  const els = await queryOverpass(body);
  console.log(`Overpass ${body.slice(0, 65)}… → ${els.length}`);
  for (const el of els) {
    const t = el.tags ?? {};
    const name = clean(t.name);
    if (!name) continue;
    if (t.amenity && FOOD_VALUES.test(t.amenity)) continue;
    if (t.amenity === "place_of_worship" && t.religion === "buddhist" && !isVietTemple(name, t)) continue;
    const ref = `${el.type}/${el.id}`;
    if (byRef.has(ref)) continue;
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    const category = categoryOf(t);
    const street = [clean(t["addr:street"]), clean(t["addr:housenumber"])].filter(Boolean).join(" ");
    byRef.set(ref, {
      sourceRef: ref,
      sourceUrl: `https://www.openstreetmap.org/${ref}`,
      name,
      category,
      description: describeElement(category, t),
      street,
      plz: /^\d{5}$/.test(clean(t["addr:postcode"])) ? clean(t["addr:postcode"]) : "",
      city: clean(t["addr:city"]) || (typeof lat === "number" ? nearestCity(lat, lon) : ""),
      lat: typeof lat === "number" ? Math.round(lat * 1e5) / 1e5 : null,
      lon: typeof lon === "number" ? Math.round(lon * 1e5) / 1e5 : null,
      phone: clean(t.phone ?? t["contact:phone"]),
      email: clean(t.email ?? t["contact:email"]),
      website: clean(t.website ?? t["contact:website"]),
    });
  }
  await new Promise((r) => setTimeout(r, 1500));
}

// 2. Photon OpenStreetMap API (nhanh, bổ sung chùa, chợ Việt, trung tâm Đồng Xuân, hội đoàn)
const photonFeatures = await fetchPhoton();
for (const f of photonFeatures) {
  const p = f.properties ?? {};
  if (p.countrycode !== "DE") continue;
  const name = clean(p.name);
  if (!name) continue;
  if (!ALLOWED_PHOTON_KEYS.has(p.osm_key)) continue;
  if (p.osm_key === "amenity" && FOOD_VALUES.test(p.osm_value ?? "")) continue;
  const osmType = OSM_TYPE_MAP[p.osm_type];
  if (!osmType || !p.osm_id) continue;
  const ref = `${osmType}/${p.osm_id}`;
  if (byRef.has(ref)) continue;

  const syntheticTags = { [p.osm_key]: p.osm_value };
  if (p.osm_key === "amenity" && p.osm_value === "place_of_worship" && !isVietTemple(name, syntheticTags)) continue;
  if (p.osm_key === "shop" && !VIET_RE.test(name) && !VIET_DIACRITICS.test(name)) continue;

  const [lon, lat] = Array.isArray(f.geometry?.coordinates) ? f.geometry.coordinates : [null, null];
  const category = categoryOf(syntheticTags);
  const street = [clean(p.street), clean(p.housenumber)].filter(Boolean).join(" ");
  const plz = /^\d{5}$/.test(clean(p.postcode)) ? clean(p.postcode) : "";
  const city = clean(p.city ?? p.town ?? p.village) || (typeof lat === "number" ? nearestCity(lat, lon) : "");

  byRef.set(ref, {
    sourceRef: ref,
    sourceUrl: `https://www.openstreetmap.org/${ref}`,
    name,
    category,
    description: describeElement(category, syntheticTags),
    street,
    plz,
    city,
    lat: typeof lat === "number" ? Math.round(lat * 1e5) / 1e5 : null,
    lon: typeof lon === "number" ? Math.round(lon * 1e5) / 1e5 : null,
    phone: "",
    email: "",
    website: "",
  });
}

const source = {
  name: "OpenStreetMap",
  url: "https://www.openstreetmap.org/copyright",
  license: "ODbL 1.0, © OpenStreetMap contributors",
};

const community = [...byRef.values()].sort(
  (a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name, "de"),
);
const byCat = community.reduce((m, i) => ((m[i.category] = (m[i.category] ?? 0) + 1), m), {});

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, "osm-cong-dong.json"), JSON.stringify({ source, items: community }, null, 1) + "\n");

const SEED_DEST = path.join(process.cwd(), "content", "danh-ba", "osm-seed.json");
fs.mkdirSync(path.dirname(SEED_DEST), { recursive: true });
fs.writeFileSync(SEED_DEST, JSON.stringify({ source, items: community }, null, 1) + "\n");

console.log(`Hoàn tất: ${community.length} địa điểm cộng đồng & dịch vụ → ${SEED_DEST}`, byCat);
