import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_LIB = path.join(ROOT, "src", "lib");

// Hỗ trợ nạp trực tiếp các file TypeScript nội bộ (`./foo` hoặc `@/lib/...`) khi chạy `node --test`
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (/^next\/\w+$/.test(specifier)) return nextResolve(`${specifier}.js`, context);
    if (specifier.startsWith("@/lib/")) {
      const target = path.join(SRC_LIB, specifier.slice("@/lib/".length));
      for (const cand of [target, `${target}.ts`, `${target}.mjs`, path.join(target, "index.ts")]) {
        if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
          return { shortCircuit: true, url: pathToFileURL(cand).href };
        }
      }
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file:")) {
      const baseDir = path.dirname(fileURLToPath(context.parentURL));
      const target = path.resolve(baseDir, specifier);
      if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
        for (const cand of [`${target}.ts`, `${target}.mjs`, path.join(target, "index.ts")]) {
          if (fs.existsSync(cand) && fs.statSync(cand).isFile()) {
            return { shortCircuit: true, url: pathToFileURL(cand).href };
          }
        }
      }
    }
    return nextResolve(specifier, context);
  },
  // Node chỉ bỏ kiểu, không hiểu "parameter property" (whisper.ts) → biên dịch bằng TypeScript
  load(url, context, nextLoad) {
    if (!url.startsWith("file:") || !url.endsWith(".ts")) return nextLoad(url, context);
    const { outputText } = ts.transpileModule(fs.readFileSync(fileURLToPath(url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext },
    });
    return { format: "module", source: outputText, shortCircuit: true };
  },
});
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-dub-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");

const db = await import("../src/lib/db.ts");
const dub = await import("../src/lib/dub.ts");
const live = await import("../src/lib/dub-live.ts");
const channels = await import("../src/lib/dub-channels.ts");

test.after(() => {
  try {
    db.dbConn().close();
  } catch {}
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const cue = (i, text, extra = {}) => ({ start_ms: i * 3000, end_ms: i * 3000 + 2800, text, ...extra });
const line = (n) => Array.from({ length: n }, (_, i) => `wort${i}`).join(" ");

test("Phụ đề khổng lồ bị chặn trước khi gọi AI, video dài bình thường vẫn qua", () => {
  // ~3 giờ nói liên tục, 10 từ mỗi dòng
  assert.doesNotThrow(() => dub.assertDubInputSize(Array.from({ length: 3200 }, (_, i) => cue(i, line(10))), 1800));
  assert.throws(() => dub.assertDubInputSize(Array.from({ length: 5000 }, (_, i) => cue(i, line(120))), 1800), /quá dài/);
});

test("Chặn cả khi khối lượng giấu trong `words` hoặc trong một từ rất dài", () => {
  const words = Array.from({ length: 40_000 }, (_, i) => [i / 10, "ja"]);
  assert.throws(() => dub.assertDubInputSize([cue(0, "ja", { words })], 1800), /quá dài/);
  assert.throws(() => dub.assertDubInputSize([cue(0, "ja", { words: [[0, "x".repeat(400_000)]] })], 1800), /quá dài/);
});

const result = (texts) => ({
  videoId: "abcdefghijk",
  title: "Video",
  sourceLang: "de",
  cues: texts.map((t, i) => cue(i, t, { orig: `Satz ${i}.`, ...(t ? {} : { untranslated: true }) })),
});
const stored = () => live.sanitizeCachedLiveDub(db.getCached("dub:live:v5:abcdefghijk")).cues.map((c) => c.text);

test("Dịch lại bị thiếu câu không ghi đè bản tốt; bản đủ câu thì có", () => {
  live.saveCachedLiveDub("abcdefghijk", result(["Câu một.", "Câu hai."]));

  const kept = live.saveCachedLiveDub("abcdefghijk", result(["Bản mới một.", ""]));
  assert.deepEqual(kept.cues.map((c) => c.text), ["Câu một.", "Câu hai."]);
  assert.deepEqual(stored(), ["Câu một.", "Câu hai."]);

  live.saveCachedLiveDub("abcdefghijk", result(["Bản mới một.", "Bản mới hai."]));
  assert.deepEqual(stored(), ["Bản mới một.", "Bản mới hai."]);
});

test("Danh sách kênh thuyết minh không có podcast", () => {
  db.saveChannel({ channelId: "UC5jjaOwaYKbVzbJRQ9QjWTA", title: "37 Grad", handle: "@37Grad", avatar: "" });
  db.saveChannel({ channelId: "pod:421b733359db", title: "Podcast", handle: "", avatar: "", kind: "podcast", feedUrl: "https://example.com/rss" });
  assert.deepEqual(channels.listDubChannels().map((c) => c.title), ["37 Grad"]);
});
