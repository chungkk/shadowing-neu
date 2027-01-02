// Hộp thư thông báo: đã thấy / đã đọc / đã xoá / hoàn tác (lib/notice-state.ts). Chạy: npm run test:notices
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";

registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("./") && !/\.[mc]?[tj]s$/.test(spec)) {
      const u = new URL(`${spec}.ts`, ctx.parentURL);
      if (existsSync(fileURLToPath(u))) return next(u.href, ctx);
    }
    return next(spec, ctx);
  },
});
const dir = mkdtempSync(path.join(tmpdir(), "notices-"));
process.env.DATABASE_PATH = path.join(dir, "t.db");
after(() => rmSync(dir, { recursive: true, force: true }));

// DB đang chạy thật: bảng cũ chưa có cột deleted, đã có dòng
const old = new DatabaseSync(process.env.DATABASE_PATH);
old.exec(`CREATE TABLE notice_state (user_id INTEGER NOT NULL, notice_id TEXT NOT NULL, read INTEGER NOT NULL DEFAULT 0, at INTEGER NOT NULL, PRIMARY KEY (user_id, notice_id));
  INSERT INTO notice_state VALUES (1, 'welcome', 1, 5);`);
old.close();
const { getNoticeState, markNotices } = await import(new URL("../src/lib/notice-state.ts", import.meta.url).href);

test("bảng cũ được thêm cột, giữ trạng thái đã đọc, chưa thư nào bị xoá", () => {
  assert.deepEqual(getNoticeState(1), { seen: ["welcome"], read: ["welcome"], deleted: [] });
});

test("xoá rồi hoàn tác: thư trở lại, vẫn là đã đọc", () => {
  assert.deepEqual(markNotices(1, { deleted: ["welcome"] }).deleted, ["welcome"]);
  assert.deepEqual(markNotices(1, { restored: ["welcome"] }), { seen: ["welcome"], read: ["welcome"], deleted: [] });
});

test("xoá thư chưa đọc: tính là đã thấy; đã thấy / đã đọc gửi sau không làm thư hiện lại", () => {
  markNotices(1, { deleted: ["own:3"] });
  const s = markNotices(1, { seen: ["own:3"], read: ["own:3"] });
  assert.ok(s.seen.includes("own:3"));
  assert.deepEqual(s.deleted, ["own:3"]);
});

test("xoá của người này không đụng người khác", () => {
  assert.deepEqual(getNoticeState(2), { seen: [], read: [], deleted: [] });
});
