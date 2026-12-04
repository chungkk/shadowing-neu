// Thu thập địa điểm của cộng đồng người Việt tại Đức từ OpenStreetMap (Overpass API) → file JSON để nhập ở /admin/danh-ba/nhap
// Dữ liệu © OpenStreetMap contributors, giấy phép ODbL 1.0 — phải ghi nguồn (trang hồ sơ tự hiện nguồn + giấy phép).
//
// Chạy: node scripts/danh-ba/fetch-osm.mjs [thư/mục/ra]
// Ghi 2 file (mặc định vào data/, không commit) để admin chọn nhập:
//   osm-cong-dong.json — chùa, hội đoàn, chợ Việt, nơi ghi rõ nói tiếng Việt (language:vi)
//   osm-quan-an.json   — quán ăn Việt (rất nhiều, ~2.500 — cân nhắc trước khi nhập)
import fs from "node:fs";
import path from "node:path";

const OUT_DIR = process.argv[2] ?? path.join(process.cwd(), "data");
// Toạ độ → thành phố gần nhất (khi OSM thiếu addr:city), từ content/danh-ba/geo-de.json (GeoNames)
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
  return bestD < 0.01 ? best : ""; // xa hơn ~10 km thì bỏ trống
}
// Server chính hay quá tải → thử lần lượt các server Overpass công khai khác
const ENDPOINTS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
// Overpass dùng regex POSIX (không có \\b)
const VIET = "[Vv]iet|[Vv]iệt|[Ss]ai ?[Gg]on|[Hh]a ?[Nn]oi|[Hh]à ?[Nn]ội|[Hh]uế|[Mm]ekong|[Pp]hở|[Cc]hùa|[Bb]anh ?[Mm]i|[Bb]ánh ?[Mm]ì";

// Mỗi nhóm một truy vấn riêng (gộp chung dễ quá thời gian của Overpass); điều kiện khớp chính xác đặt trước regex tên
const GROUPS = [
  `nwr(area.de)["amenity"="place_of_worship"]["religion"="buddhist"];`, // lọc tên Việt ở dưới
  `nwr(area.de)["cuisine"~"vietnamese"];`,
  `nwr(area.de)["shop"~"^(supermarket|convenience|deli|greengrocer)$"]["name"~"${VIET}"];`,
  `nwr(area.de)["office"~"^(association|ngo)$"]["name"~"${VIET}"];`,
  `nwr(area.de)["language:vi"="yes"];`,
];
const query = (body) => `[out:json][timeout:300];area["ISO3166-1"="DE"][admin_level=2]->.de;(${body});out center tags;`;
const VIET_RE = new RegExp(VIET);
// Dấu riêng của chữ Việt (ă â đ ê ô ơ ư + dấu thanh trên nguyên âm)
const VIET_DIACRITICS = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i;
const OTHER_BUDDHIST = /nepal|thai|tib|lao|khmer|kambod|cambod|sri|lanka|japan|zen|chin|korea|burm|myanmar|mongol|shambhala|diamond|kagyu|theravada|wat\b/i;
function isVietTemple(name, t) {
  const all = `${name} ${t["name:vi"] ?? ""} ${t.denomination ?? ""} ${t.description ?? ""}`;
  if (OTHER_BUDDHIST.test(all)) return false;
  return !!t["name:vi"] || VIET_RE.test(all) || VIET_DIACRITICS.test(all) || /vietnam/i.test(all) || /^(pagode|chua|tempel)\s+[A-ZĐ]/i.test(name);
}

function categoryOf(t) {
  if (t.amenity === "place_of_worship" || t.office || t.club) return "hoi-doan-chua";
  if (t.amenity && /restaurant|fast_food|cafe|food_court|biergarten|bar|pub/.test(t.amenity)) return "cho-an-uong";
  if (/vietnamese/.test(t.cuisine ?? "") && !t.shop) return "cho-an-uong";
  if (t.shop && /supermarket|convenience|deli|greengrocer|food/.test(t.shop)) return "cho-an-uong";
  if (t.amenity && /doctors|dentist|pharmacy|clinic/.test(t.amenity)) return "suc-khoe";
  if (t.healthcare) return "suc-khoe";
  if (t.office === "lawyer" || t.office === "tax_advisor" || t.office === "accountant") return "phap-luat-thue";
  if (t.office === "insurance" || t.office === "financial") return "bao-hiem-tai-chinh";
  if (t.office === "estate_agent") return "nha-o";
  if (t.amenity === "driving_school" || t.shop === "car_repair") return "o-to-lai-xe";
  if (t.amenity === "language_school" || t.amenity === "school") return "hoc-tieng-nghe";
  if (t.craft) return "tho-xay-dung";
  if (t.office === "translator") return "dich-thuat";
  return "dich-vu-khac";
}

const KIND = {
  "hoi-doan-chua": (t) => (t.amenity === "place_of_worship" ? "Chùa / nơi thờ tự Phật giáo Việt Nam" : "Hội đoàn người Việt"),
  "cho-an-uong": (t) => (t.shop ? "Chợ / cửa hàng thực phẩm Việt – Á" : "Quán ăn Việt Nam"),
};

const clean = (v) => (typeof v === "string" ? v.split(";")[0].trim() : "");

async function overpass(query) {
  let last;
  for (let round = 0; round < 3; round++) {
    for (const url of ENDPOINTS) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "directory-import-script/1.0" },
          body: new URLSearchParams({ data: query }),
        });
        if (res.ok) {
          const json = await res.json().catch(() => null);
          if (json && !/timed out|out of memory/i.test(json.remark ?? "")) return json;
          last = new Error(`${url} → ${json?.remark ?? "trả về không phải JSON"}`);
          console.warn(String(last.message), "— thử server khác…");
          continue;
        }
        last = new Error(`${url} → ${res.status}`);
      } catch (e) {
        last = e;
      }
      console.warn(String(last?.message ?? last), "— thử server khác…");
    }
    await new Promise((r) => setTimeout(r, 15000 * (round + 1)));
  }
  throw last;
}

const elements = [];
for (const body of GROUPS) {
  const json = await overpass(query(body));
  if (json.remark) console.warn("Overpass:", json.remark);
  console.log(`${body.slice(0, 70)}… → ${json.elements.length}`);
  elements.push(...json.elements);
}

const seen = new Set();
const items = [];
for (const el of elements) {
  const t = el.tags ?? {};
  const name = clean(t.name);
  if (!name) continue;
  // Chùa Phật giáo: chỉ lấy chùa Việt (tên tiếng Việt / "Pagode" / có ghi chú Việt Nam)
  if (t.amenity === "place_of_worship" && !isVietTemple(name, t)) continue;
  const ref = `${el.type}/${el.id}`;
  if (seen.has(ref)) continue;
  seen.add(ref);
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  const category = categoryOf(t);
  const street = [clean(t["addr:street"]), clean(t["addr:housenumber"])].filter(Boolean).join(" ");
  items.push({
    sourceRef: ref,
    sourceUrl: `https://www.openstreetmap.org/${ref}`,
    name,
    category,
    description: KIND[category]?.(t) ?? "",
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

const source = { name: "OpenStreetMap", url: "https://www.openstreetmap.org/copyright", license: "ODbL 1.0, © OpenStreetMap contributors" };
fs.mkdirSync(OUT_DIR, { recursive: true });
const write = (file, list) => {
  const dest = path.join(OUT_DIR, file);
  fs.writeFileSync(dest, JSON.stringify({ source, items: list }, null, 1));
  const byCat = list.reduce((m, i) => ((m[i.category] = (m[i.category] ?? 0) + 1), m), {});
  console.log(`${list.length} địa điểm → ${dest}`, byCat);
};
const isFood = (i) => i.category === "cho-an-uong" && i.description === "Quán ăn Việt Nam";
write("osm-cong-dong.json", items.filter((i) => !isFood(i)));
write("osm-quan-an.json", items.filter(isFood));
