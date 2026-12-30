import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
registerHooks({
  resolve(specifier, context, nextResolve) {
    const target = specifier.startsWith("@/")
      ? path.join(SRC, specifier.slice(2))
      : specifier.startsWith(".") && context.parentURL?.startsWith("file:")
        ? path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier)
        : null;
    if (target && fs.existsSync(`${target}.ts`)) return { shortCircuit: true, url: pathToFileURL(`${target}.ts`).href };
    return nextResolve(specifier, context);
  },
});

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "hallovn-leaderboard-test-"));
process.env.DATABASE_PATH = path.join(tmpDir, "test.db");
test.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));
const db = await import("../src/lib/db.ts");

test("Top 3 không tính admin, admin không có hạng", () => {
  const add = (name, role, correct) => {
    const id = db.createUser({ name, email: `${name.replace(" ", ".")}@example.com`, passwordHash: "x", role });
    if (correct) db.recordGrammarQuiz(id, "bai-thu", correct, correct);
    return id;
  };
  const admin = add("admin", "admin", 50);
  const [a, b, c, d] = [10, 40, 20, 30].map((n, i) => add(`Lan${i} Nguyễn`, "user", n));
  const mail = add("minh.tran@example.com", "user", 5);
  for (let i = 0; i < 8; i++) add(`x${i}`, "user", 1);
  add("zero", "user", 0);

  const lb = db.getLeaderboard(a, 3);
  assert.deepEqual(lb.top.map((r) => [r.rank, r.id, r.total]), [[1, b, 80], [2, d, 60], [3, c, 40]]);
  assert.deepEqual(lb.top.map((r) => r.name), ["Lan1", "Lan3", "Lan2"]);
  assert.equal(db.getLeaderboard(b, 3).top[0].name, "Lan1 Nguyễn", "vẫn thấy tên mình");
  assert.equal(db.getLeaderboard(admin, 3, true).top[0].name, "Lan1 Nguyễn");
  assert.deepEqual(lb.me, { rank: 4, total: 20 });
  assert.equal(lb.players, 13);
  assert.deepEqual(db.getLeaderboard(0), { top: [], me: { rank: null, total: 0 }, players: 13 }, "khách không nhận danh sách");
  const all = db.getLeaderboard(a);
  assert.equal(all.top.length, 10, "mặc định 10 người");
  assert.equal(all.top.find((r) => r.id === mail).name, "minh.tran", "không lộ email");
  assert.deepEqual(db.getLeaderboard(admin, 3).me, { rank: null, total: 100 });
});
