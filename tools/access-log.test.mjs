import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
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
    if (specifier === "next/navigation") return { shortCircuit: true, url: "data:text/javascript,export const redirect=()=>{},notFound=()=>{}" }; // bản thật cần React phía trình duyệt
    if (/^next\/(headers|server|cache)$/.test(specifier)) return nextResolve(`${specifier}.js`, context);
    return nextResolve(specifier, context);
  },
});

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-log-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");

process.env.AUTH_SECRET = "test-secret";

const db = await import("../src/lib/db.ts");
const auth = await import("../src/lib/auth.ts");
const log = await import("../src/lib/access-log.ts");
const { contentAllowed } = await import("../src/lib/rate-limit.ts");

const conn = db.dbConn();
const addUser = (name, role = "user") =>
  Number(conn.prepare("INSERT INTO users (email, name, password_hash, role) VALUES (?, ?, 'x', ?)").run(`${name}@t.de`, name, role).lastInsertRowid);
const crawler = addUser("crawler");
const learner = addUser("learner");
const admin = addUser("admin", "admin");
const lesson = Number(conn.prepare("INSERT INTO lessons (title, video_id, segments, slug) VALUES ('Im Bus', 'abc', '[]', 'im-bus')").run().lastInsertRowid);

test.after(() => {
  globalThis.__accessLog?.db.close();
  conn.close();
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

const now = Date.now();
const entry = (o) => ({ at: now, ip: "198.51.100.1", token: null, method: "GET", path: "/", status: 200, ua: "Mozilla", prefetch: false, ...o });
const raw = () => globalThis.__accessLog.db;
const clear = () => raw().exec("DELETE FROM requests");

test("ghi qua http.Server: mã trả về, IP cuối X-Forwarded-For, user ID đã xác minh, bỏ query, bỏ file tĩnh", async () => {
  log.startAccessLog();
  const server = http.createServer((req, res) => {
    req.url = "/bi-doi"; // Next có thể sửa url → nhật ký phải giữ đường dẫn gốc
    res.statusCode = 404;
    res.end("x");
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const xff = { "x-forwarded-for": "1.1.1.1, 203.0.113.9" };
  const token = auth.createToken(crawler);
  await (await fetch(`${base}/tieng-duc/im-bus?ma=bi-mat`, { headers: { ...xff, cookie: `a=1; session=${token}` } })).text();
  await (await fetch(`${base}/api/v1/lessons/7`, { headers: { ...xff, authorization: `Bearer ${learner}.${now + 1e6}.gia-mao` } })).text();
  await (await fetch(`${base}/_next/static/a.js`)).text();
  await (await fetch(`${base}/api/health`)).text();
  await new Promise((r) => server.close(r));
  log.flush();
  const rows = raw().prepare("SELECT ip, user_id, path, status, kind, lesson_id FROM requests ORDER BY id").all().map((r) => ({ ...r }));
  assert.deepEqual(rows, [
    { ip: "203.0.113.9", user_id: crawler, path: "/tieng-duc/im-bus", status: 404, kind: "lesson", lesson_id: lesson },
    { ip: "203.0.113.9", user_id: null, path: "/api/v1/lessons/7", status: 404, kind: "lesson", lesson_id: 7 },
  ]);
  clear();
});

test("cảnh báo: người mở nhiều bài bị nêu, người học thường / admin / prefetch thì không, IP không lặp lại tài khoản", async () => {
  const many = (n, o) => { for (let i = 1; i <= n; i++) log.record(entry({ path: `/api/v1/lessons/${i}`, ...o, at: (o.at ?? now) - i * 1000 })); }; // cách nhau 1 giây: phải gộp đúng theo giờ
  many(25, { token: auth.createToken(crawler), ip: "198.51.100.1" });
  many(19, { token: auth.createToken(learner), ip: "198.51.100.2" });
  for (let i = 0; i < 30; i++) log.record(entry({ path: "/api/v1/lessons/3", token: auth.createToken(learner), ip: "198.51.100.2" })); // mở lại cùng một bài
  many(60, { token: auth.createToken(admin), ip: "198.51.100.3" });
  many(30, { ip: "198.51.100.4" }); // khách
  for (let i = 0; i < 40; i++) log.record(entry({ path: "/tieng-duc/im-bus", ip: "198.51.100.5", prefetch: true }));
  for (let i = 0; i < 25; i++) log.record(entry({ path: "/lai-xe", status: 429, ip: "198.51.100.6" }));
  many(30, { ip: "198.51.100.7", at: now - 2 * 86_400_000 }); // cũ hơn 1 ngày
  log.flush();
  const got = (await log.crawlAlerts(1, now)).map((a) => a.userId ?? a.ip).sort();
  assert.deepEqual(got, [crawler, "198.51.100.4", "198.51.100.6"].sort());
  assert.ok((await log.crawlAlerts(7, now)).some((a) => a.ip === "198.51.100.7"));
  assert.equal(log.listRequests({ userId: crawler }).length, 25);
});

test("xoá tài khoản thì mất nhật ký; quá 14 ngày thì bị xoá", () => {
  log.forgetUserLog(crawler);
  assert.equal(log.listRequests({ userId: crawler }).length, 0);
  clear();
  log.record(entry({ at: now - 15 * 86_400_000 }));
  log.record(entry({ at: now - 13 * 86_400_000 }));
  log.flush();
  log.prune(now);
  assert.equal(log.logSize().rows, 1);
});

test("trần tra câu: theo giờ, riêng từng tài khoản, admin không bị chặn", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now });
  const spend = (user, ip, n) => { let ok = 0; for (let i = 0; i < n; i++) { if (i % 80 === 0) t.mock.timers.tick(61_000); if (contentAllowed("search", user, ip)) ok++; } return ok; };
  assert.equal(spend({ id: 1 }, "ip-a", 450), 400);
  assert.equal(spend({ id: 2 }, "ip-a", 50), 50);
  assert.equal(spend(null, "ip-a", 50), 50);
  assert.equal(spend({ id: 3, role: "admin" }, "ip-a", 500), 500);
  t.mock.timers.tick(3600_000);
  assert.equal(contentAllowed("search", { id: 1 }, "ip-a"), true);
});
