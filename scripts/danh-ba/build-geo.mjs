// Tạo content/danh-ba/geo-de.json (mã bưu chính + tên nơi → toạ độ) từ GeoNames DE.txt
// Nguồn: https://download.geonames.org/export/zip/DE.zip — GeoNames, giấy phép CC BY 4.0
// Chạy: node scripts/danh-ba/build-geo.mjs /đường/dẫn/DE.txt
import fs from "node:fs";
import path from "node:path";

const src = process.argv[2];
if (!src) throw new Error("Cần đường dẫn tới DE.txt");
// Mã bưu chính riêng của cơ quan / doanh nghiệp lớn (Großkunden-PLZ): "Sparkasse Aachen", "ADAC Versicherung AG"… — không phải địa danh
const RECEIVER =
  /gmbh|\bag\b|\bkg\b|& ?co|\bmbh\b|e\. ?v\.|c\/o|sparkasse|\bbank|versicherung|(amts|land|sozial|arbeits|verwaltungs|finanz|ober|bundes)gericht|minister|präsident|service|center|zentrale|universität|hochschule|klinik|krankenhaus|verwaltung|\b\w*amt\b|bundes|landes|postfach|stiftung|verlag|werke?\b|rundfunk|\baok\b|\bdak\b|barmer|krankenkasse|telekom|happydigits|versand|kundenservice|deutsche |\bpost\b|polizei|behörde|kasse\b|fabrik|holding|\binc\b|\bltd\b|\bse\b|international/i;
const plz = new Map(); // plz → { lat, lon, n, place }
const places = new Map(); // tên thường → { lat, lon, n, name }
for (const line of fs.readFileSync(src, "utf8").split("\n")) {
  const c = line.split("\t");
  if (c.length < 11) continue;
  const [, code, rawPlace] = c;
  const place = rawPlace.replace(/^(Stadt|Gemeinde|Markt) /, ""); // "Stadt Witten" → "Witten"
  const lat = Number(c[9]);
  const lon = Number(c[10]);
  if (!/^\d{5}$/.test(code) || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
  // Tên cơ quan thường dài, có "für / und / der" hoặc là tên công ty ghép gạch nối viết hoa ("Abele-Optik")
  if (RECEIVER.test(place) || place.split(/\s+/).length > 4 || /\s(für|und|der|des)\s/.test(place) || /wirtschaft|optik|technik|logistik|vertrieb|handel|\beg\b|group|rechtsanwalt|zentrum|kommunal|volksbank|raiffeisen|kanzlei|staats|region\b|\+/i.test(place) || /\b[A-ZÄÖÜ]{3,}\b/.test(place)) continue;
  const p = plz.get(code) ?? { lat: 0, lon: 0, n: 0, place };
  p.lat += lat; p.lon += lon; p.n++;
  plz.set(code, p);
  const key = place.toLowerCase();
  const q = places.get(key) ?? { lat: 0, lon: 0, n: 0, name: place };
  q.lat += lat; q.lon += lon; q.n++;
  places.set(key, q);
}
const r = (v) => Math.round(v * 1e4) / 1e4;
const out = {
  source: "GeoNames (geonames.org), CC BY 4.0",
  plz: Object.fromEntries([...plz].sort().map(([k, v]) => [k, [r(v.lat / v.n), r(v.lon / v.n), v.place]])),
  places: Object.fromEntries([...places].sort().map(([k, v]) => [k, [r(v.lat / v.n), r(v.lon / v.n), v.name]])),
};
const dest = path.join(process.cwd(), "content", "danh-ba", "geo-de.json");
fs.writeFileSync(dest, JSON.stringify(out));
console.log(`${plz.size} PLZ, ${places.size} địa danh → ${dest} (${Math.round(fs.statSync(dest).size / 1024)} KB)`);
