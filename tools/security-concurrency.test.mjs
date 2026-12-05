import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes } from "node:crypto";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC_LIB = path.join(ROOT, "src", "lib");

// Hỗ trợ nạp trực tiếp các file TypeScript nội bộ (`./foo` hoặc `@/lib/...`) khi chạy `node --test`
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

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-sec-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");

const sec = await import("../src/lib/security-core.ts");
const db = await import("../src/lib/db.ts");

test.after(() => {
  try {
    db.dbConn().close();
  } catch {}
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("1. BoundedWindowCounter & normalizeIp: trần cứng 50.000 khoá (O(1)) và gom dải IPv6 /64", () => {
  assert.equal(sec.normalizeIp("203.0.113.10"), "203.0.113.10");
  assert.equal(sec.normalizeIp("::ffff:203.0.113.10"), "203.0.113.10");
  assert.equal(sec.normalizeIp("2001:0db8:abcd:0012::1"), "2001:db8:abcd:12::/64");
  assert.equal(sec.normalizeIp("2001:db8:abcd:12:ffff:ffff:ffff:ffff"), "2001:db8:abcd:12::/64");
  assert.notEqual(sec.normalizeIp("2001:db8:abcd:12::1"), sec.normalizeIp("2001:db8:abcd:13::1"));

  assert.equal(sec.extractClientIp("1.1.1.1, 198.51.100.7", null, "local", 1), "198.51.100.7");
  assert.equal(sec.extractClientIp("1.1.1.1, 2001:db8:1:2::99", null, "local", 1), "2001:db8:1:2::/64");

  const counter = new sec.BoundedWindowCounter(50_000);
  const now = Date.now();
  const t0 = performance.now();
  for (let i = 0; i < 60_000; i++) {
    counter.allow(`ip:${i}`, 10, 600_000, now);
  }
  const elapsed = performance.now() - t0;
  assert.ok(counter.size <= 50_000, `Map size ${counter.size} vượt trần 50.000`);
  assert.ok(elapsed < 1000, `Chèn 60.000 khoá mất quá lâu: ${elapsed.toFixed(1)}ms`);

  // Kiểm tra giới hạn lượt chính xác cho cùng 1 khoá
  assert.equal(counter.allow("quota:u1", 2, 60_000, now), true);
  assert.equal(counter.allow("quota:u1", 2, 60_000, now), true);
  assert.equal(counter.allow("quota:u1", 2, 60_000, now), false);
  assert.equal(counter.allow("quota:u1", 2, 60_000, now + 60_001), true);
});

test("2. derivePurposeKey: tách khoá HMAC theo mục đích, độc lập với chữ ký gốc", () => {
  const base = "example-admin-secret";
  const salt1 = db.getOrCreateServerSecret("signup");
  const salt2 = db.getOrCreateServerSecret("signup");
  assert.equal(salt1, salt2);
  assert.equal(salt1.length, 64);

  const kSignup = sec.derivePurposeKey(base, salt1, "signup");
  const kOther = sec.derivePurposeKey(base, salt1, "other");
  assert.equal(kSignup.length, 32);
  assert.notEqual(kSignup.toString("hex"), kOther.toString("hex"));

  const msg = "signup:user@example.com:1900000000000";
  const rawSig = createHmac("sha256", base).update(msg).digest("base64url");
  const derivedSig = createHmac("sha256", kSignup).update(msg).digest("base64url");
  assert.notEqual(rawSig, derivedSig);
});

test("3. isSameOriginCookieAllowed: cho phép same-origin / top-level navigate, chặn cross-origin & extension", () => {
  // Same-origin API fetch
  assert.equal(
    sec.isSameOriginCookieAllowed({
      origin: "https://hallovn.de",
      host: "hallovn.de",
      secFetchSite: "same-origin",
      secFetchMode: "cors",
    }),
    true,
  );
  // Top-level GET navigation từ ngoài (vd. Google Search)
  assert.equal(
    sec.isSameOriginCookieAllowed({
      origin: null,
      host: "hallovn.de",
      secFetchSite: "cross-site",
      secFetchMode: "navigate",
    }),
    true,
  );
  // Chặn cross-site Origin
  assert.equal(
    sec.isSameOriginCookieAllowed({
      origin: "https://other.example",
      host: "hallovn.de",
      secFetchSite: "cross-site",
      secFetchMode: "cors",
    }),
    false,
  );
  // Chặn subdomain khác cùng site
  assert.equal(
    sec.isSameOriginCookieAllowed({
      origin: "https://sub.hallovn.de",
      host: "hallovn.de",
      secFetchSite: "same-site",
      secFetchMode: "cors",
    }),
    false,
  );
  // Chặn Chrome Extension gửi kèm cookie trình duyệt
  assert.equal(
    sec.isSameOriginCookieAllowed({
      origin: "chrome-extension://abcdefghijklmnopabcdefghijklmnop",
      host: "hallovn.de",
      secFetchSite: "none",
      secFetchMode: "cors",
    }),
    false,
  );
  // Chặn Origin: null (sandboxed iframe / redirect)
  assert.equal(
    sec.isSameOriginCookieAllowed({
      origin: "null",
      host: "hallovn.de",
      secFetchSite: "cross-site",
      secFetchMode: "navigate",
    }),
    false,
  );
});

test("4. createScryptGate: giới hạn tối đa 4 luồng băm song song, từ chối tức thì bằng AuthBusyError khi tràn hàng đợi", async () => {
  const gate = sec.createScryptGate(4, 12);
  const salt = randomBytes(16);
  const opts = { N: 2 ** 12, r: 8, p: 1 };
  let peakActive = 0;

  const jobs = Array.from({ length: 40 }, (_, i) => {
    const p = gate.run(`pass-${i}`, salt, 32, opts);
    peakActive = Math.max(peakActive, gate.stats().active);
    return p;
  });

  const results = await Promise.allSettled(jobs);
  const fulfilled = results.filter((r) => r.status === "fulfilled");
  const rejected = results.filter((r) => r.status === "rejected");

  assert.ok(peakActive <= 4, `peakActive=${peakActive} vượt quá 4`);
  assert.equal(fulfilled.length, 16, `Kỳ vọng 16 (4 active + 12 queue) hoàn tất, nhận ${fulfilled.length}`);
  assert.equal(rejected.length, 24, `Kỳ vọng 24 bị từ chối tức thì, nhận ${rejected.length}`);
  for (const r of rejected) {
    assert.ok(r.reason instanceof sec.AuthBusyError, "Lỗi vượt hàng đợi phải là AuthBusyError");
  }
  assert.deepEqual(gate.stats(), { active: 0, queued: 0, maxActive: 4, maxQueue: 12 });
});

test("5. Mô phỏng 2.500+ thao tác người dùng đồng thời trên SQLite: 0 SQLITE_BUSY, cộng điểm không nhân đôi, cache hoạt động đúng", async () => {
  const lessonId = db.createLesson({
    title: "Bài kiểm thử đồng thời",
    videoId: "dQw4w9WgXcQ",
    description: "Test",
    level: "B1",
    published: true,
    dictation: true,
    segments: [
      { start: 0, end: 4, text: "Guten Tag, wie geht es Ihnen heute?" },
      { start: 4, end: 8, text: "Ich lerne jeden Tag Deutsch mit HalloVN." },
    ],
  });
  const source = `/lesson/${lessonId}`;

  // Tạo 100 người dùng giả lập
  const userIds = Array.from({ length: 100 }, (_, i) =>
    db.createUser({
      email: `user${i}@example.test`,
      name: `User ${i}`,
      passwordHash: "!test-no-password",
      role: "user",
    }),
  );

  // 50 tác vụ đua luồng cùng lúc cho ĐÚNG 1 câu của user đầu tiên + 2.500+ tác vụ hỗn hợp của 100 user
  const tasks = [];
  for (let r = 0; r < 50; r++) {
    tasks.push(Promise.resolve().then(() => db.awardDictWords(userIds[0], source, 0, 5, 5, undefined, 0, 5)));
  }
  for (let i = 1; i < userIds.length; i++) {
    const uid = userIds[i];
    tasks.push(Promise.resolve().then(() => db.awardDictWords(uid, source, 0, 3, 5, undefined, 0, 5)));
    tasks.push(Promise.resolve().then(() => db.awardDictWords(uid, source, 0, 5, 5, undefined, 0, 5)));
    tasks.push(Promise.resolve().then(() => db.chargeDictHints(uid, source, 1, 1, 0)));
    tasks.push(
      Promise.resolve().then(() =>
        db.recordQuizAnswers(uid, "lid", [
          { qid: "g1", ok: true },
          { qid: "g2", ok: false },
        ]),
      ),
    );
    tasks.push(
      Promise.resolve().then(() =>
        db.recordQuizExam(
          uid,
          "lid",
          {
            kind: "random",
            ref: "be",
            cls: "be",
            correct: 20,
            total: 33,
            errorPoints: 13,
            maxErrorPoints: 16,
            passed: true,
            failReason: null,
            durationS: 600,
            answers: [{ qid: "g1", picked: ["a"], order: [0, 1, 2, 3] }],
          },
          [{ qid: "g1", ok: true }],
        ),
      ),
    );
    tasks.push(
      Promise.resolve().then(() =>
        db.addDeckWords(
          uid,
          [
            {
              word: `Wort${i}`,
              gender: "das",
              plural: `Wörter${i}`,
              example: "Das ist ein Beispiel.",
              exactCase: false,
              isNew: true,
              mergeMeaning: (cur) => cur || "từ vựng",
            },
          ],
          "Deck Test",
          false,
        ),
      ),
    );
    for (let k = 0; k < 20; k++) {
      tasks.push(Promise.resolve().then(() => db.getLeaderboard(uid, 50)));
    }
    tasks.push(Promise.resolve().then(() => db.listLessons()));
  }

  assert.ok(tasks.length > 2500, `Tổng số tác vụ đồng thời phải > 2500, hiện có ${tasks.length}`);
  const results = await Promise.all(tasks);
  const raceAwards = results.slice(0, 50);
  const awardedCount = raceAwards.filter((r) => r.awarded).length;
  assert.equal(awardedCount, 1, `50 request đua luồng cùng 1 câu chỉ được cộng điểm đúng 1 lần, nhận ${awardedCount}`);

  // Kiểm tra điểm tức thì của user 0 khớp bảng xếp hạng
  const u0Pts = db.getPoints(userIds[0]).total;
  assert.ok(u0Pts > 0);
  const lb = db.getLeaderboard(userIds[0], 50);
  assert.equal(lb.me.total, u0Pts);
  assert.ok(lb.me.rank !== null && lb.me.rank >= 1);

  // Kiểm tra cache listLessons tự làm mới khi ẩn / xoá bài
  assert.equal(db.listLessons().some((l) => l.id === lessonId), true);
  db.setLessonPublished(lessonId, false);
  assert.equal(db.listLessons().some((l) => l.id === lessonId), false);
  assert.equal(db.listLessons({ includeDrafts: true }).some((l) => l.id === lessonId), true);
});

test("6. verifyAndStepEmailCode: khoá sau 5 lần sai và tiêu thụ nguyên tử 1 lần duy nhất dưới 25 request song song", async () => {
  const hashOf = (k, c) => createHash("sha256").update(`${k}:${c}`).digest();
  const keyLock = "reset:lock@example.test";
  db.saveEmailCode(keyLock, hashOf(keyLock, "123456").toString("hex"), Date.now() + 60_000);

  for (let i = 0; i < 5; i++) {
    assert.equal(db.verifyAndStepEmailCode(keyLock, hashOf(keyLock, "000000"), 5, true), "wrong");
  }
  assert.equal(db.verifyAndStepEmailCode(keyLock, hashOf(keyLock, "123456"), 5, true), "locked");

  const keyRace = "reset:race@example.test";
  db.saveEmailCode(keyRace, hashOf(keyRace, "654321").toString("hex"), Date.now() + 60_000);
  const outcomes = await Promise.all(
    Array.from({ length: 25 }, () =>
      Promise.resolve().then(() => db.verifyAndStepEmailCode(keyRace, hashOf(keyRace, "654321"), 5, true)),
    ),
  );
  assert.equal(outcomes.filter((x) => x === "ok").length, 1);
  assert.equal(outcomes.filter((x) => x === "expired").length, 24);
});
