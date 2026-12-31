// Test trang Sức khoẻ AI: quy kết quả từng key ra trạng thái chức năng. Chạy: npm run test:health
import assert from "node:assert/strict";
import test from "node:test";
import { overallHealth, summarize } from "../src/lib/health-report.ts";
import { healthTargets, nextTranslateProviders, resetProviderStateForTests } from "../src/lib/ai-providers.ts";

const group = (id, ...states) => ({ id, name: id, model: "m", probes: states.map((state, i) => ({ n: i + 1, state, note: state === "ok" ? "" : "Key sai", ms: 1 })) });
const stateOf = (groups, id) => summarize(groups).find((f) => f.id === id);

test("nguồn chính chạy → ok; còn dưới nửa số key → weak", () => {
  assert.equal(stateOf([group("gemini", "ok", "ok", "bad")], "translate").state, "ok");
  assert.equal(stateOf([group("gemini", "ok", "limited", "bad")], "translate").state, "weak");
});

test("nguồn chính chết hẳn → weak nếu có dự phòng, down nếu không", () => {
  const groups = [group("gemini", "limited"), group("groqLarge", "bad"), group("groqSmall", "ok")];
  assert.equal(stateOf(groups, "translate").state, "weak");
  assert.match(stateOf(groups, "translate").note, /dự phòng: groqSmall/);
  assert.equal(stateOf([group("groqLarge", "bad"), group("gemini", "ok")], "practice").state, "down"); // luyện câu không bao giờ dùng Gemini (dữ liệu người dùng)
});

test("chưa cấu hình → off; thuyết minh cần cả dịch vụ giọng", () => {
  assert.equal(stateOf([], "align").state, "off");
  assert.equal(stateOf([group("groqLarge", "ok")], "dub").state, "off");
  assert.equal(stateOf([group("groqLarge", "ok"), group("dub", "bad")], "dub").state, "down");
  assert.equal(stateOf([group("groqLarge", "ok"), group("dub", "ok")], "dub").state, "ok");
});

test("healthTargets: đủ mọi key × model, không đổi lượt xoay vòng", () => {
  const env = { GROQ_API_KEYS: "gsk_a,gsk_b", GEMINI_API_KEYS: "g1,g2,g3", OPENAI_API_KEY: "sk-x" };
  resetProviderStateForTests();
  const first = nextTranslateProviders(false, env)[0].key;
  resetProviderStateForTests();
  const t = healthTargets(env);
  assert.deepEqual([t.groqSmall.length, t.groqLarge.length, t.gemini.length, t.geminiBackup.length, t.openai.length, t.whisper.length], [2, 2, 3, 3, 1, 4]);
  assert.equal(nextTranslateProviders(false, env)[0].key, first);
});

test("Whisper nhiều model → gộp chung một chức năng", () => {
  const f = stateOf([group("whisper:v3", "bad"), group("whisper:turbo", "ok")], "whisper");
  assert.equal(f.state, "weak"); // một model chết hẳn: vẫn chạy nhưng không được báo xanh
  assert.equal(stateOf([group("whisper:v3", "ok"), group("whisper:turbo", "ok")], "whisper").state, "ok");
});

test("luyện câu: model lớn chết hết → weak dù model nhỏ còn chạy", () => {
  assert.equal(stateOf([group("groqLarge", "bad", "bad"), group("groqSmall", "ok", "ok")], "practice").state, "weak");
});

test("dòng đầu trang: chưa bật / bài canh lỗi thì không nói mọi thứ đang chạy", () => {
  const f = (...states) => states.map((state, i) => ({ id: String(i), name: "", state, note: "" }));
  assert.equal(overallHealth(f("ok", "ok"), 0).kind, "ok");
  assert.deepEqual(overallHealth(f("ok", "off"), 0), { state: "off", kind: "off", n: 1 });
  assert.deepEqual(overallHealth(f("ok", "off"), 2), { state: "weak", kind: "align", n: 2 });
  assert.equal(overallHealth(f("weak", "down"), 2).kind, "down");
});
