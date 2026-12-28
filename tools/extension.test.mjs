import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

// Chạy content.js / popup.js thật trong Chromium, trên trang YouTube giả (không gọi mạng ngoài)
const EXT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "extension");
const read = (f) => fs.readFileSync(path.join(EXT, f), "utf8");
const A = "AAAAAAAAAAA";
const B = "BBBBBBBBBBB";

// Chưa tải Chromium của Playwright thì dùng Chrome cài sẵn trên máy
const browser = await chromium.launch({
  ...(fs.existsSync(chromium.executablePath()) ? {} : { channel: "chrome" }),
  args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
});
test.after(() => browser.close());

/** Giả chrome.*, thẻ <video> điều khiển được và một bản ghi mọi câu đã được phát tiếng */
function setup() {
  const t = (window.__t = { ports: [], spoken: [], subs: {}, storage: [], onMsg: null });
  const wav = (sec) => {
    const n = Math.round(8000 * sec);
    const v = new DataView(new ArrayBuffer(44 + n * 2));
    const str = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    str(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); str(8, "WAVEfmt ");
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 8000, true);
    v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); str(36, "data"); v.setUint32(40, n * 2, true);
    let s = "";
    for (const b of new Uint8Array(v.buffer)) s += String.fromCharCode(b);
    return btoa(s);
  };
  // Mỗi câu một độ dài riêng → nhận ra câu đang phát từ AudioBuffer
  const durs = new Map();
  window.chrome = {
    runtime: {
      id: "x",
      sendMessage: async (m) => {
        if (m.type !== "hvn:tts") return { ok: true };
        const d = 2 + (durs.size + 1) / 100;
        if (!durs.has(m.text)) durs.set(m.text, d);
        return { ok: true, base64: wav(durs.get(m.text)) };
      },
      connect: () => {
        const p = { msg: [], onMessage: { addListener: (f) => (p.emit = f) }, onDisconnect: { addListener: () => {} }, postMessage: (m) => p.msg.push(m), disconnect: () => (p.closed = true) };
        t.ports.push(p);
        return p;
      },
      onMessage: { addListener: (f) => (t.onMsg = f) },
    },
    storage: { sync: { get: (d, cb) => cb(d) }, onChanged: { addListener: (f) => t.storage.push(f) } },
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, offset) {
    const text = [...durs].find(([, d]) => Math.abs(d - this.buffer.duration) < 0.004)?.[0];
    t.spoken.push({ text, offset: offset || 0 });
    return start.call(this, when, offset);
  };
  // yt-hook giả: chỉ trả phụ đề khi test cho phép
  window.addEventListener("message", (e) => {
    if (e.data?.type === "trigger-yt-subs") t.asked = e.data.videoId;
  });
  t.giveSubs = (id) =>
    window.postMessage({ source: "hvn-yt-hook", type: "timedtext", videoId: id, lang: "de", title: id, text: JSON.stringify({ events: [{ tStartMs: 0, dDurationMs: 3000, segs: [{ utf8: `Satz aus ${id}.` }] }] }) }, "*");
  t.video = () => {
    const v = document.querySelector("video");
    const s = (t.v = { paused: false, time: 1, ready: 4 });
    for (const [k, get] of Object.entries({ paused: () => s.paused, ended: () => false, readyState: () => s.ready }))
      Object.defineProperty(v, k, { get, configurable: true });
    Object.defineProperty(v, "currentTime", { get: () => s.time, set: (x) => (s.time = x), configurable: true });
    v.play = async () => { s.paused = false; v.dispatchEvent(new Event("play")); v.dispatchEvent(new Event("playing")); };
    v.pause = () => { s.paused = true; v.dispatchEvent(new Event("pause")); };
    return v;
  };
  t.toggle = () => new Promise((r) => t.onMsg({ type: "hvn:toggle" }, null, r));
  t.status = () => new Promise((r) => t.onMsg({ type: "hvn:get-status" }, null, r));
}

const CUES = [0, 1, 2, 3].map((i) => ({ start_ms: i * 5000, end_ms: i * 5000 + 4800, text: `Câu ${i}.`, orig: `Satz ${i}.` }));

async function open(id = A) {
  const page = await browser.newPage();
  await page.route("**/*", (r) =>
    r.request().isNavigationRequest()
      ? r.fulfill({ contentType: "text/html", body: `<div id="movie_player"><video class="html5-main-video"></video><div class="ytp-volume-area"><button class="ytp-mute-button">m</button></div><div class="ytp-right-controls"></div></div>` })
      : r.abort(),
  );
  await page.goto(`https://www.youtube.com/watch?v=${id}`);
  await page.evaluate(setup);
  await page.evaluate(() => void window.__t.video());
  await page.evaluate(read("content.js"));
  return page;
}

/** Bật thuyết minh trọn vẹn tới lúc có tiếng */
async function playing(id = A) {
  const page = await open(id);
  await page.evaluate((id) => { window.__t.giveSubs(id); return new Promise((r) => setTimeout(r, 30)); }, id);
  await page.evaluate(() => window.__t.toggle());
  await page.evaluate((cues) => window.__t.ports.at(-1).emit({ type: "done", data: { title: "V", sourceLang: "de", cues } }), CUES);
  await page.waitForFunction(() => window.__t.spoken.length > 0);
  return page;
}
const spoken = (page) => page.evaluate(() => window.__t.spoken.map((s) => s.text));

test("Quảng cáo giữa phim: im tiếng, không đọc câu đầu phim; hết quảng cáo đọc tiếp đúng chỗ", async () => {
  const page = await playing();
  await page.evaluate(() => (window.__t.v.time = 10.2));
  await page.waitForFunction(() => window.__t.spoken.at(-1).text === "Câu 2.");
  await page.evaluate(() => {
    window.__t.spoken.length = 0;
    document.getElementById("movie_player").classList.add("ad-showing");
    window.__t.v.time = 0.5;
  });
  await page.waitForTimeout(500);
  assert.deepEqual(await spoken(page), []);
  assert.equal(await page.locator(".hvn-dub-caption").isVisible(), false);
  await page.evaluate(() => {
    window.__t.v.time = 10.6;
    document.getElementById("movie_player").classList.remove("ad-showing");
  });
  await page.waitForFunction(() => window.__t.spoken.length > 0);
  assert.deepEqual([...new Set(await spoken(page))], ["Câu 2."]);
  await page.close();
});

test("Sang video khác trong lúc chờ phụ đề: lời của video A không gắn vào video B", async () => {
  const page = await open(A);
  await page.evaluate(() => void window.__t.toggle());
  await page.waitForFunction((a) => window.__t.asked === a, A);
  await page.evaluate((b) => {
    history.pushState(null, "", `/watch?v=${b}`);
    window.dispatchEvent(new Event("yt-navigate-finish"));
    void window.__t.toggle();
  }, B);
  await page.waitForFunction((b) => window.__t.asked === b, B);
  await page.evaluate((a) => window.__t.giveSubs(a), A);
  await page.waitForTimeout(150);
  assert.equal(await page.evaluate(() => window.__t.ports.length), 0);
  await page.evaluate((b) => window.__t.giveSubs(b), B);
  await page.waitForFunction(() => window.__t.ports.length === 1);
  assert.equal(await page.evaluate(() => window.__t.ports[0].msg[0].payload.videoId), B);
  await page.close();
});

test("Mạng khựng rồi chạy lại: đọc nốt phần còn lại của câu", async () => {
  const page = await playing();
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    window.__t.spoken.length = 0;
    window.__t.v.ready = 1;
    document.querySelector("video").dispatchEvent(new Event("waiting"));
  });
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    window.__t.v.ready = 4;
    document.querySelector("video").dispatchEvent(new Event("playing"));
  });
  await page.waitForFunction(() => window.__t.spoken.length > 0);
  const [first] = await page.evaluate(() => window.__t.spoken);
  assert.equal(first.text, "Câu 0.");
  assert.ok(first.offset > 0.1, `phải đọc tiếp giữa câu, offset = ${first.offset}`);
  await page.close();
});

test("Máy chủ lỗi, huỷ, file .srt hỏng: video được phát lại", async () => {
  const page = await open();
  const paused = () => page.evaluate(() => window.__t.v.paused);
  await page.evaluate((a) => { window.__t.giveSubs(a); return new Promise((r) => setTimeout(r, 30)); }, A);

  await page.evaluate(() => window.__t.toggle());
  assert.equal(await paused(), true);
  await page.evaluate(() => window.__t.ports.at(-1).emit({ type: "error", error: "Hỏng" }));
  assert.equal(await paused(), false);
  assert.equal((await page.evaluate(() => window.__t.status())).error, "Hỏng");

  await page.evaluate(() => window.__t.toggle());
  assert.equal(await paused(), true);
  await page.evaluate(() => window.__t.toggle());
  assert.equal(await paused(), false);

  const res = await page.evaluate(() => new Promise((r) => window.__t.onMsg({ type: "hvn:dub-custom-sub", subtitleText: "không phải phụ đề" }, null, r)));
  assert.equal(res.ok, false);
  assert.equal(await paused(), false);

  // Người dùng tự dừng từ trước → không tự phát
  await page.evaluate(() => document.querySelector("video").pause());
  await page.evaluate(() => window.__t.toggle());
  await page.evaluate(() => window.__t.toggle());
  assert.equal(await paused(), true);
  await page.close();
});

test("Âm lượng người dùng tự chỉnh được giữ khi phát lại; YouTube tự đổi thì không; kéo thanh popup thì theo popup", async () => {
  const page = await playing();
  const vol = () => page.evaluate(() => document.querySelector("video").volume);
  const replay = () => page.evaluate(() => { const v = document.querySelector("video"); v.pause(); return v.play(); });
  const setVol = async (x) => { await page.evaluate((x) => { document.querySelector("video").volume = x; }, x); await page.waitForTimeout(50); };
  assert.equal(await vol(), 0.25);

  await setVol(1); // không có thao tác nào của người dùng
  await replay();
  assert.equal(await vol(), 0.25);

  await page.evaluate(() => {
    const el = document.querySelector(".ytp-mute-button");
    el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
  });
  await setVol(0.6);
  await replay();
  assert.equal(await vol(), 0.6);

  await page.evaluate(() => window.__t.storage.forEach((f) => f({ origVol: { newValue: 10 } }, "sync")));
  assert.equal(await vol(), 0.1);
  await page.close();
});

test("Popup: lỗi đăng nhập và lỗi file không bị lần hỏi trạng thái mỗi giây xoá mất", async () => {
  const page = await browser.newPage();
  await page.addInitScript(() => {
    window.chrome = {
      runtime: { sendMessage: async (m) => (m.type === "hvn:login" ? { ok: false, error: "Sai mật khẩu." } : { ok: false }) },
      tabs: {
        query: async () => [{ id: 1, url: "https://www.youtube.com/" }],
        sendMessage: async () => ({ ok: true, isYouTube: true, hasVideo: true, error: "" }),
      },
      storage: { sync: { set: async () => {} } },
      scripting: {},
    };
  });
  await page.goto(`file://${path.join(EXT, "popup.html")}`);
  await page.locator("summary").click();
  await page.fill("#loginEmail", "a@example.com");
  await page.fill("#loginPass", "x");
  await page.click("#loginForm button[type=submit]");
  await page.setInputFiles("#subFileInput", { name: "to.srt", mimeType: "text/plain", buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
  await page.waitForTimeout(2300);
  assert.equal(await page.locator("#loginErr").textContent(), "Sai mật khẩu.");
  assert.match(await page.locator("#errBox").textContent(), /quá lớn/);
  assert.equal(await page.locator("#errBox").isVisible(), true);
  await page.close();
});
