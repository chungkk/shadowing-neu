// Bài riêng từ link YouTube: trừ Exp, hàng chờ, quyền xem (lib/own-lesson.ts). Chạy: npm run test:own
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";

// next/* chỉ chạy trong server Next → thay bằng bản rỗng
const stub = `data:text/javascript,${encodeURIComponent("export const connection = async () => {}; export const after = (f) => f(); export const headers = async () => new Headers(); export const cookies = async () => ({ get() {} }); export const cache = (f) => f;")}`;
const noWhisper = `data:text/javascript,${encodeURIComponent("export class WhisperLimitError extends Error {}; export const whisperEnabled = () => false; export const WHISPER_MAX_BYTES = 1; export const sniffAudioExt = () => null; export const transcribeAudio = async () => { throw new Error('tắt'); };")}`;
registerHooks({
  resolve(spec, ctx, next) {
    if (spec === "./whisper") return { url: noWhisper, shortCircuit: true }; // cú pháp TS mà node không tự bỏ được
    if (spec === "next/server" || spec === "next/headers") return { url: stub, shortCircuit: true };
    if (spec.startsWith("./") && !/\.[mc]?[tj]s$/.test(spec)) {
      const u = new URL(`${spec}.ts`, ctx.parentURL);
      if (existsSync(fileURLToPath(u))) return next(u.href, ctx);
    }
    return next(spec, ctx);
  },
});
const dir = mkdtempSync(path.join(tmpdir(), "own-"));
process.env.DATABASE_PATH = path.join(dir, "t.db");
process.env.ALIGN_URL = "http://127.0.0.1:1";
process.env.YTDLP_PATH = path.join(dir, "khong-co"); // không gọi yt-dlp thật
after(() => rmSync(dir, { recursive: true, force: true }));

// Không gọi mạng thật: oEmbed trả tên video, mọi thứ khác lỗi
let oembed = 200;
globalThis.fetch = async (url) => {
  if (String(url).includes("/oembed")) return Response.json({ title: "Mein Video", author_name: "Kanal", author_url: "https://www.youtube.com/@kanal" }, { status: oembed });
  throw new Error("không có mạng trong test");
};
const lib = (f) => import(new URL(`../src/lib/${f}.ts`, import.meta.url).href);
const db = await lib("db");
const adding = await lib("lesson-adding");
const access = await lib("access");
const own = await lib("own-lesson");
const items = await lib("lesson-items");

const d = db.dbConn();
let n = 0;
const makeUser = (exp, role = "user") => {
  const id = Number(d.prepare("INSERT INTO users (email, name, password_hash, role) VALUES (?, 'A', 'x', ?)").run(`u${++n}@t.de`, role).lastInsertRowid);
  if (exp) {
    const cols = d.prepare("PRAGMA table_info(dict_points)").all();
    const row = Object.fromEntries(cols.filter((c) => c.notnull && c.dflt_value === null).map((c) => [c.name, c.type === "TEXT" ? "/lesson/1" : 0]));
    Object.assign(row, { user_id: id, pts: exp, at: Date.now() });
    d.prepare(`INSERT INTO dict_points (${Object.keys(row)}) VALUES (${Object.keys(row).map(() => "?")})`).run(...Object.values(row));
  }
  return { id, role };
};
const points = (u) => db.getPoints(u.id).total;
const segments = [{ start: 0, end: 2, text: "Hallo Welt." }, { start: 2, end: 5, text: "Wie geht es dir?" }];
/** Phụ đề lưu sẵn → không cần gọi YouTube */
const saved = (videoId, segs = segments, auto = true) =>
  db.setCached(`ytp:${videoId}:default`, { videoId, title: "x", track: { languageCode: "de", name: "de", auto }, tracks: [{ languageCode: "de", name: "de", auto }], segments: segs }, null);
const link = (id) => `https://youtu.be/${id}`;
const finish = () => own.runOwnLessons();

test("tạo bài: trừ 500 Exp, chỉ chủ bài xem, hoàn thiện xong vẫn không công khai và có thông báo", async () => {
  const u = makeUser(700);
  const other = makeUser(0);
  saved("aaaaaaaaaa1");
  assert.deepEqual(await own.requestOwnLesson(u, link("aaaaaaaaaa1")), { started: true });
  await finish();
  assert.equal(points(u), 200);
  const [l] = db.listOwnLessons(u.id);
  assert.equal(l.title, "Mein Video");
  assert.equal(l.channel, "Kanal");
  assert.equal(own.ownPending(u.id)[0].state, "polish");
  d.prepare("INSERT INTO lesson_align (lesson_id, status, good, reason, attempts, updated_at) VALUES (?, 'done', 0.9, '', 1, 0)").run(l.id);
  adding.showReadyLessons();
  assert.deepEqual(own.ownPending(u.id), []);
  const full = db.getLesson(l.id);
  assert.equal(full.published, false);
  assert.equal(access.canViewLesson(u, full), true);
  assert.equal(access.canViewLesson(other, full), false);
  assert.equal(access.canViewLesson(null, full), false);
  assert.equal(access.sourceEarnsPoints(`/lesson/${l.id}`), false);
  assert.equal(db.listLessons({ includeDrafts: true }).some((x) => x.id === l.id), false);
  assert.deepEqual(adding.readyOwnLessons(u.id, 0).map((x) => x.id), [l.id]);
  // dán lại → mở bài cũ, không trừ thêm
  const again = await own.requestOwnLesson(u, link("aaaaaaaaaa1"));
  assert.equal(again.where, "own");
  assert.equal(points(u), 200);
});

test("thiếu Exp, link sai, video riêng tư → báo lỗi, không trừ", async () => {
  const u = makeUser(499);
  assert.equal((await own.requestOwnLesson(u, link("bbbbbbbbbb1"))).status, 402);
  assert.equal((await own.requestOwnLesson(u, "xin chào")).status, 400);
  const rich = makeUser(500);
  oembed = 401;
  assert.equal((await own.requestOwnLesson(rich, link("bbbbbbbbbb1"))).status, 422);
  oembed = 200;
  assert.equal(points(rich), 500);
});

test("chỉ kiểm tra → không tạo gì, không trừ Exp", async () => {
  const u = makeUser(500);
  assert.deepEqual(await own.requestOwnLesson(u, link("gggggggggg1"), true), { creatable: true });
  assert.deepEqual(own.ownPending(u.id), []);
  assert.equal(points(u), 500);
  assert.equal((await own.requestOwnLesson(makeUser(499), link("gggggggggg1"), true)).status, 402);
});

test("video dài quá hoặc không lấy được phụ đề → lỗi, Exp giữ nguyên, thử lại được", async () => {
  const u = makeUser(500);
  saved("cccccccccc1", [{ start: 0, end: 2000, text: "Lang." }]);
  await own.requestOwnLesson(u, link("cccccccccc1"));
  await finish();
  assert.match(own.ownPending(u.id)[0].error, /tối đa 15 phút/);
  assert.equal(points(u), 500);
  saved("cccccccccc1");
  assert.deepEqual(await own.requestOwnLesson(u, link("cccccccccc1")), { started: true });
  await finish();
  assert.equal(points(u), 0);
});

test("bản lưu chỉ có phụ đề dịch (không rõ video nói tiếng Đức) → không dùng, không trừ Exp", async () => {
  const u = makeUser(500);
  saved("fffffffffff", segments, false);
  await own.requestOwnLesson(u, link("fffffffffff"));
  await finish();
  assert.equal(own.ownPending(u.id)[0].state, "error");
  assert.equal(points(u), 500);
});

test("Exp của bài đang chờ được tính trước; hết Exp lúc tạo thì không âm", async () => {
  const u = makeUser(600);
  saved("dddddddddd1");
  saved("dddddddddd2");
  const first = own.requestOwnLesson(u, link("dddddddddd1"));
  const second = own.requestOwnLesson(u, link("dddddddddd2"));
  await Promise.all([first, second]);
  await finish();
  assert.equal(points(u), 100);
  assert.equal(db.listOwnLessons(u.id).length, 1);
});

test("video đã có trong thư viện → chỉ tới bài đó; admin không mất Exp; xoá tài khoản thì xoá bài", async () => {
  db.createLesson({ title: "Bài site", videoId: "eeeeeeeeee1", description: "", level: "A1", published: true, segments });
  const u = makeUser(0); // thiếu Exp vẫn biết được video đã có
  const found = await own.requestOwnLesson(u, link("eeeeeeeeee1"), true);
  assert.equal(found.where, "site");
  assert.equal(found.access, "locked");
  db.pickLessons(u.id, [db.listLessons().find((l) => l.videoId === "eeeeeeeeee1").id]);
  assert.equal((await own.requestOwnLesson(u, link("eeeeeeeeee1"), true)).access, "unlocked");
  const admin = makeUser(0, "admin");
  saved("eeeeeeeeee2");
  await own.requestOwnLesson(admin, link("eeeeeeeeee2"));
  await finish();
  assert.equal(db.listOwnLessons(admin.id).length, 1);
  db.deleteUser(admin.id);
  assert.equal(db.listOwnLessons(admin.id).length, 0);
});

test("hàng canh chữ: bài của site trước, rồi bài riêng ai thêm trước làm trước", () => {
  d.exec("DELETE FROM lesson_align");
  const ids = [];
  for (let l = db.nextLessonToAlign(); l; l = db.nextLessonToAlign()) {
    ids.push(l.id);
    d.prepare("INSERT INTO lesson_align (lesson_id, status, good, reason, attempts, updated_at) VALUES (?, 'done', 1, '', 1, 0)").run(l.id);
  }
  const owned = ids.map((id) => !!db.getLesson(id).ownerId);
  assert.equal(owned[0], false);
  assert.ok(owned.slice(1).every(Boolean) && owned.length > 2);
  assert.deepEqual(ids.slice(1), [...ids.slice(1)].sort((a, b) => a - b));
});

test("có bài riêng rồi admin mới thêm cùng video → kho báo đã có, không thêm được, không trừ Exp", async () => {
  const u = makeUser(1500);
  const other = makeUser(0);
  saved("hhhhhhhhhh1");
  await own.requestOwnLesson(u, link("hhhhhhhhhh1"));
  await finish();
  const id = db.createLesson({ title: "Bài trùng", videoId: "hhhhhhhhhh1", description: "", level: "A1", published: true, segments });
  const mine = db.listOwnLessons(u.id)[0];
  assert.equal(access.unlockLesson(u, id).status, 409);
  assert.equal(access.pickForLibrary(u, [id]).status, 409);
  assert.equal(points(u), 1000);
  assert.equal(db.paidLessonIds(u.id).has(id), false);
  assert.equal(db.ownVideos(u.id).get("hhhhhhhhhh1").slug, mine.slug);
  const { mine: library, store } = items.libraryAndStore(u);
  assert.equal(library.some((l) => l.id === id), false);
  assert.equal(store.find((l) => l.id === id).ownSlug, mine.slug);
  assert.equal(items.libraryAndStore(other).store.find((l) => l.id === id).ownSlug, undefined);
  assert.equal(access.unlockLesson(other, id).kind, "pick");
});

test("admin thêm cùng video trong lúc bài riêng đang chờ → không tạo bài trùng, không trừ Exp", async () => {
  const u = makeUser(500);
  saved("iiiiiiiiii1");
  const asked = own.requestOwnLesson(u, link("iiiiiiiiii1"));
  const id = adding.addLesson({ title: "Bài mới", videoId: "iiiiiiiiii1", description: "", level: "A1", published: true, segments });
  await asked;
  await finish();
  assert.match(own.ownPending(u.id)[0].error, /sắp có trong kho/);
  assert.equal((await own.requestOwnLesson(u, link("iiiiiiiiii1"), true)).status, 409);
  adding.showLesson(id, "done");
  assert.equal((await own.requestOwnLesson(u, link("iiiiiiiiii1"), true)).where, "site");
  assert.equal(points(u), 500);
  assert.equal(db.listOwnLessons(u.id).length, 0);
});
