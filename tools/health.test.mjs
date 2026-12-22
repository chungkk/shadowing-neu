// Test trang Sức khoẻ AI: quy kết quả từng key ra trạng thái chức năng. Chạy: npm run test:health
import assert from "node:assert/strict";
import test from "node:test";
import { summarize } from "../src/lib/health-report.ts";
import { healthTargets, nextTranslateProviders, resetProviderStateForTests } from "../src/lib/ai-providers.ts";

const group = (id, ...states) => ({ id, name: id, model: "m", probes: states.map((state, i) => ({ n: i + 1, state, note: state === "ok" ? "" : "Key sai", ms: 1 })) });
const stateOf = (groups, id) => summarize(groups).find((f) => f.id === id);

test("nguồn chính chạy → ok; còn dưới nửa số key → weak", () => {
  assert.equal(stateOf([group("groqSmall", "ok", "ok", "bad")], "translate").state, "ok");
  assert.equal(stateOf([group("groqSmall", "ok", "limited", "bad")], "translate").state, "weak");
});

test("nguồn chính chết hẳn → weak nếu có dự phòng, down nếu không", () => {
  const groups = [group("groqSmall", "limited"), group("groqLarge", "bad"), group("gemini", "ok")];
  assert.equal(stateOf(groups, "translate").state, "weak");
  assert.match(stateOf(groups, "translate").note, /dự phòng: gemini/);
  assert.equal(stateOf(groups, "practice").state, "down"); // luyện câu không bao giờ dùng Gemini (dữ liệu người dùng)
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
  const first = nextTranslateProviders(env)[0].key;
  resetProviderStateForTests();
  const t = healthTargets(env);
  assert.deepEqual([t.groqSmall.length, t.groqLarge.length, t.gemini.length, t.openai.length, t.whisper.length], [2, 2, 3, 1, 4]);
  assert.equal(nextTranslateProviders(env)[0].key, first);
});

test("Whisper nhiều model → gộp chung một chức năng", () => {
  const f = stateOf([group("whisper:v3", "bad"), group("whisper:turbo", "ok")], "whisper");
  assert.equal(f.state, "ok");
});
