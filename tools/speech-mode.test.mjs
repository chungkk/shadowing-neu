// Test chọn cách nghe khi chấm phát âm trong app. Chạy: npm run test:speech
import assert from "node:assert/strict";
import test from "node:test";
import { firstMode, nextMode, packOf } from "../mobile/src/lib/speech-mode.ts";

test("có mạng giữ cách cũ; mất mạng thì nghe trên máy nếu máy có thể", () => {
  for (const pack of ["ready", "missing", "none", "unknown"]) assert.equal(firstMode(true, pack), "online");
  assert.equal(firstMode(false, "ready"), "device");
  assert.equal(firstMode(false, "unknown"), "device");
  assert.equal(firstMode(false, "missing"), "online");
  assert.equal(firstMode(false, "none"), "online");
});

test("chế độ không chạy được thì đổi đúng một lần", () => {
  assert.equal(nextMode("online", "network", "unknown", false), "device");
  assert.equal(nextMode("online", "network", "missing", false), null);
  assert.equal(nextMode("device", "not-allowed", "unknown", false), "online");
  assert.equal(nextMode("device", "not-allowed", "unknown", true), null);
  assert.equal(nextMode("online", "not-allowed", "ready", false), null);
  assert.equal(nextMode("device", "audio-capture", "ready", false), null);
});

test("nhận ra gói tiếng Đức của Android", () => {
  assert.equal(packOf({ locales: ["de-DE", "en-US"], installedLocales: ["de_DE"] }, "de-DE"), "ready");
  assert.equal(packOf({ locales: ["de-DE"], installedLocales: ["en-US"] }, "de-DE"), "missing");
  assert.equal(packOf({ locales: [], installedLocales: [] }, "de-DE"), "none");
});
