#!/usr/bin/env node
// Tải ảnh câu hỏi lái xe còn nằm ở máy chủ ngoài về public/laixe/img (WebP, rộng tối đa 1280px).
//   node scripts/import-laixe-images.mjs [thư mục có sẵn ảnh gốc, tên file như trong URL]
// Chạy lại sau mỗi lần cập nhật bộ câu hỏi: chỉ tải ảnh chưa có. Tên file: xem src/lib/laixe/media.ts
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { REMOTE_IMAGES, laixeMediaPath } from "../src/lib/laixe/media.ts";

const root = path.resolve(import.meta.dirname, "..");
const cache = process.argv[2];
const { questions } = JSON.parse(readFileSync(path.join(root, "src/content/fuehrerschein/questions.json"), "utf8"));
const urls = [...new Set(questions.flatMap((q) => [...q.images, q.poster]))].filter((u) => u?.startsWith(REMOTE_IMAGES));
mkdirSync(path.join(root, "public/laixe/img"), { recursive: true });

const todo = urls.filter((u) => !existsSync(path.join(root, "public", laixeMediaPath(u))));
const failed = [];
async function worker() {
  for (let url; (url = todo.pop()); ) {
    try {
      const local = cache && path.join(cache, path.basename(url));
      let src;
      if (local && existsSync(local)) src = readFileSync(local);
      else {
        const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        src = Buffer.from(await res.arrayBuffer());
      }
      await sharp(src).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 82 }).toFile(path.join(root, "public", laixeMediaPath(url)));
    } catch (e) {
      failed.push(`${url}: ${e.message}`);
    }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
console.log(`${urls.length - failed.length}/${urls.length} ảnh trong public/laixe/img`);
if (failed.length) {
  console.error(failed.join("\n"));
  process.exit(1);
}
