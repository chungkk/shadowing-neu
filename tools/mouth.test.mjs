import assert from "node:assert/strict";
import test from "node:test";
import { REST, mouthAt, parseIpa } from "../src/lib/mouth.ts";

const ids = (ipa) => parseIpa(ipa).map((p) => p.ipa).join(" ");

test("tách IPA thành từng âm", () => {
  assert.equal(ids("/ˈʃtʁaːsə/"), "ʃ t ʁ aː s ə");
  assert.equal(ids("/dɔʏ̯t͡ʃ/"), "d ɔʏ tʃ");
  assert.equal(ids("/ˈapfl̩/"), "a pf l");
  assert.equal(ids("/ɪç/"), "ɪ ç");
  assert.equal(ids("/ɪç/".normalize("NFD")), "ɪ ç");
  assert.equal(ids("/ɡɪŋ/"), "g ɪ ŋ");
  assert.equal(ids(""), "");
});

test("môi mím hẳn ở b, chu tròn ở ü, khép khi hết từ", () => {
  const ue = parseIpa("/ˈyːbɐ/");
  let closed = false;
  let round = false;
  for (let p = 0; p < 1; p += 0.01) {
    const { shape, index } = mouthAt(ue, p);
    if (index === 1 && shape.low === 0 && shape.up === 0) closed = true;
    if (index === 0 && shape.w <= 10) round = true;
    assert.ok(Object.values(shape).every(Number.isFinite));
  }
  assert.ok(closed && round);
  assert.deepEqual(mouthAt(ue, 1).shape, REST);
});

test("IPA do AI viết đủ kiểu", () => {
  assert.equal(ids("/naˈiːf/"), "n a iː f"); // không gộp a + i qua ranh giới âm tiết
  assert.equal(ids("/kaˈoːtɪʃ/"), "k a oː t ɪ ʃ");
  assert.equal(ids("/ˈbaɪ̯ɐn/"), "b aɪ ɐ n");
  assert.equal(ids("/ˈkøːnɪç/, /ˈkøːnɪk/"), "k øː n ɪ ç");
  assert.equal(ids("[ˈaʊ̯to]"), "aʊ t o");
  assert.equal(ids("/ˈʃtra:sə/"), "ʃ t ʁ aː s ə");
});

test("lưỡi đặt đúng chỗ: chạm vòm ở k, chạm lợi ở t, ngạc mềm hạ ở âm mũi", () => {
  const [ts, , k] = parseIpa("/tsuːk/");
  assert.equal(k.shapes[0].c3, 0);
  assert.ok(ts.shapes[0].ty < 126 && ts.shapes[1].ty > 126);
  const [m, , n] = parseIpa("/man/");
  assert.ok(m.nasal && n.nasal && m.shapes[0].velum === 1 && n.shapes[0].velum === 1);
  // ü = lưỡi của i + môi của u
  const [y] = parseIpa("/yː/");
  const [i] = parseIpa("/iː/");
  const [u] = parseIpa("/uː/");
  assert.equal(y.shapes[0].c1, i.shapes[0].c1);
  assert.equal(y.shapes[0].w, u.shapes[0].w);
});
