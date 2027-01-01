// Chống crawl (src/lib/crawl-guard.ts): npm run test:crawl
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// DNS giả: chỉ 66.249.66.1 là Googlebot thật
const DNS = `export const reverse = async (ip) => ip === "66.249.66.1" ? ["crawl-66-249-66-1.googlebot.com"] : ["may.example.com"];
export const lookup = async () => [{ address: "66.249.66.1" }];`;
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "node:dns/promises") return { shortCircuit: true, url: `data:text/javascript,${encodeURIComponent(DNS)}` };
    if (specifier === "./security-core") return nextResolve("./security-core.ts", context);
    if (specifier === "next/server") return nextResolve("next/server.js", context);
    return nextResolve(specifier, context);
  },
});

const { crawlGuard, AI_SCRAPER_BOTS } = await import("../src/lib/crawl-guard.ts");
const { NextRequest } = await import("next/server.js");

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const GOOGLE = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
/** Mã bị chặn, hoặc 200 = cho qua */
const hit = async (path, { ip, ua = CHROME, ...headers }) =>
  (await crawlGuard(new NextRequest(`https://hallovn.de${path}`, { headers: { "x-forwarded-for": ip, "user-agent": ua, ...headers } })))?.status ?? 200;
/** Mở n bài khác nhau, trả về số bài được cho qua */
const open = async (n, opts) => {
  let ok = 0;
  for (let i = 0; i < n; i++) if ((await hit(`/tieng-duc/bai-${i}`, opts)) === 200) ok++;
  return ok;
};

test("RiverBot và DE-Domain-Archive bị chặn ở bài học lẫn bộ đề, không chặn ở trang khác", async () => {
  for (const ua of ["RiverBot/1.0 (+https://river.ai/bot)", "DE-Domain-Archive/2.0", "GPTBot/1.2", ""]) {
    for (const path of ["/tieng-duc", "/tieng-duc/bai-1", "/tieng-duc/kenh/dw", "/lai-xe"]) assert.equal(await hit(path, { ip: "192.0.2.1", ua }), 403, `${ua} ${path}`);
    assert.equal(await hit("/blog", { ip: "192.0.2.1", ua }), 200);
  }
  assert.ok(AI_SCRAPER_BOTS.includes("RiverBot")); // robots.txt
});

test("người dùng thường và bot xem trước link (Facebook, Telegram) vẫn vào được", async () => {
  for (const ua of [CHROME, "facebookexternalhit/1.1", "TelegramBot (like TwitterBot)", "WhatsApp/2.24"]) assert.equal(await hit("/tieng-duc/bai-1", { ip: "192.0.2.2", ua }), 200, ua);
});

test("khách: 60 bài khác nhau / giờ / IP; bài cũ và trang danh sách vẫn mở được; hết giờ mở lại", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const me = { ip: "192.0.2.3" };
  assert.equal(await open(70, me), 60);
  assert.equal(await hit("/tieng-duc/bai-5", me), 200);
  for (const path of ["/tieng-duc", "/tieng-duc/da-hoc-xong", "/tieng-duc/kho", "/tieng-duc/trinh-do/a1"]) assert.equal(await hit(path, me), 200, path);
  assert.equal(await hit("/tieng-duc/bai-99", { ip: "192.0.2.4" }), 200); // IP khác không bị ảnh hưởng
  t.mock.timers.tick(3_600_001);
  assert.equal(await hit("/tieng-duc/bai-99", me), 200);
});

test("mở lại một bài nhiều lần không bị tính thêm", async () => {
  for (let i = 0; i < 200; i++) assert.equal(await hit("/tieng-duc/bai-1", { ip: "192.0.2.5" }), 200);
});

test("bấm link trong trang / có cookie phiên: rộng hơn nhưng vẫn có trần", async () => {
  assert.equal(await open(310, { ip: "192.0.2.6", "next-url": "/tieng-duc" }), 300);
  assert.equal(await open(310, { ip: "192.0.2.7", cookie: "session=gia-mao" }), 300);
});

test("Googlebot thật không bị giới hạn, Googlebot giả thì có", async () => {
  assert.equal(await open(100, { ip: "66.249.66.1", ua: GOOGLE }), 100);
  assert.equal(await open(100, { ip: "192.0.2.8", ua: GOOGLE }), 60);
});

test("đề mẫu lái xe vẫn giới hạn 5 đề / giờ như cũ", async () => {
  const me = { ip: "192.0.2.9" };
  for (let n = 1; n <= 5; n++) assert.equal(await hit(`/lai-xe/de-mau/${n}`, me), 200);
  assert.equal(await hit("/lai-xe/de-mau/6", me), 429);
  assert.equal(await hit("/lai-xe/de-mau/3", me), 200);
});
