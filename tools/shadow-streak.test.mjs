import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_LIB = path.join(ROOT, "src", "lib");

registerHooks({
  resolve(specifier, context, nextResolve) {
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
});

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-shadow-streak-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");

const db = await import("../src/lib/db.ts");
const ms = await import("../src/lib/milestones.ts");

test.after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("Shadowing streak: cần ≥ 3 câu khác nhau với bản ghi ≥ 1,5 giây và giữ nguyên lịch sử ngày cũ khi học lại", () => {
  const userId = db.createUser({ name: "Tester", email: "shadow-streak@example.com", passwordHash: "hash", role: "user" });
  const tz = -60; // UTC+1 (Đức mùa đông)
  const day1 = Date.parse("2026-12-06T18:00:00Z");
  const day2 = Date.parse("2026-12-07T18:00:00Z");

  // Bản ghi ngắn < 1.5s bị bỏ qua
  let r = db.recordShadowSentence(userId, "/lesson/1", 0, 900, tz, day1);
  assert.deepEqual(r, { dayStreak: 0, studiedToday: false, todaySpoken: 0 });

  // Câu đầu tiên ≥ 1.5s → todaySpoken = 1, chưa đủ 3 câu
  r = db.recordShadowSentence(userId, "/lesson/1", 0, 1800, tz, day1 + 1000);
  assert.deepEqual(r, { dayStreak: 0, studiedToday: false, todaySpoken: 1 });

  // Ghi lại trùng câu 0 thêm 2 lần → vẫn chỉ tính là 1 câu khác nhau
  db.recordShadowSentence(userId, "/lesson/1", 0, 2200, tz, day1 + 2000);
  r = db.recordShadowSentence(userId, "/lesson/1", 0, 2500, tz, day1 + 3000);
  assert.deepEqual(r, { dayStreak: 0, studiedToday: false, todaySpoken: 1 });

  // Câu thứ 2 → todaySpoken = 2, vẫn chưa đủ 3
  r = db.recordShadowSentence(userId, "/lesson/1", 1, 1500, tz, day1 + 4000);
  assert.deepEqual(r, { dayStreak: 0, studiedToday: false, todaySpoken: 2 });

  // Câu thứ 3 → đủ 3 câu khác nhau → studiedToday = true, chuỗi = 1!
  r = db.recordShadowSentence(userId, "/lesson/1", 2, 1600, tz, day1 + 5000);
  assert.deepEqual(r, { dayStreak: 1, studiedToday: true, todaySpoken: 3 });

  // Sang ngày hôm sau (chưa học gì): chuỗi vẫn giữ 1 từ hôm qua, nhưng studiedToday = false
  assert.deepEqual(db.streakInfo(userId, tz, day2), { streak: 1, studiedToday: false });

  // Ngày 2 học lại ĐÚNG 3 câu (0, 1, 2) của bài 1 → không ghi đè ngày 1, chuỗi tăng lên 2!
  db.recordShadowSentence(userId, "/lesson/1", 0, 1700, tz, day2 + 1000);
  db.recordShadowSentence(userId, "/lesson/1", 1, 1900, tz, day2 + 2000);
  r = db.recordShadowSentence(userId, "/lesson/1", 2, 2100, tz, day2 + 3000);
  assert.deepEqual(r, { dayStreak: 2, studiedToday: true, todaySpoken: 3 });

  // Kiểm tra getStats & StudyCalendar activityLevel nhận đủ cả 2 ngày và spoken = 3
  const stats = db.getStats(userId, tz, day2 + 5000);
  assert.equal(stats.streak, 2);
  assert.equal(stats.studiedToday, true);
  assert.equal(stats.activity.activeDays, 2);
  assert.equal(stats.activity.bestStreak, 2);
  assert.equal(stats.activity.calendar.length, 2);
  for (const d of stats.activity.calendar) {
    assert.equal(d.spoken, 3);
    assert.equal(ms.activityLevel(d.exp, d.reviews, d.spoken), 1);
  }
});

test("Chép xong là xong câu, không cần nói; ghi câu nói đạt từ Shadowing không đụng chỗ đang chép", () => {
  const userId = db.createUser({ name: "Tester 2", email: "spoken@example.com", passwordHash: "hash", role: "user" });
  assert.equal(db.addSpoken(userId, "/lesson/9", [0]), false); // chưa có tiến độ → bỏ qua, không tạo hàng rỗng
  assert.equal(db.getProgress(userId, "/lesson/9"), null);

  const dictDone = { 0: { correct: 3, total: 3 }, 1: { correct: 2, total: 4 } };
  db.saveProgress(userId, { source: "/lesson/9", title: "T", idx: 2, total: 5, mode: "dictation", dictLevel: "hard", dictDone, seen: [], spoken: [1], dictPick: [2, 3, 4], dictRoundAt: 7, dictDrafts: { 2: { input: "Gu", revealed: [] } } });
  const before = db.getProgress(userId, "/lesson/9");
  assert.equal(db.dictCompleteCount(before), 2);

  assert.equal(db.addSpoken(userId, "/lesson/9", [3, 1, 99, -1]), true);
  assert.deepEqual(db.getProgress(userId, "/lesson/9"), { ...before, spoken: [1, 3] });
});
