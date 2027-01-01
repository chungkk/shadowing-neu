// Test câu lệnh "Luyện nói với Gemini". Chạy: npm run test:gemini
import assert from "node:assert/strict";
import test from "node:test";
import { MAX_TRANSCRIPT, MAX_WORDS, buildGeminiPrompt, sentencesOfLesson, wordsOfLesson } from "../src/lib/gemini-prompt.ts";

const w = (word, sourceUrl, examples = []) => ({ word, meaning: "nghĩa", context: `Câu ${word}`, sourceUrl, examples });
const base = { title: "Bài", level: "A2", texts: ["Hallo.", "Wie geht's?"], words: [], sentences: [] };

test("chỉ lấy mục lưu trong đúng bài, kể cả từ cũ có câu ví dụ từ bài", () => {
  const vocab = [w("der Zug", "/lesson/1"), w("das Haus", "/lesson/12"), w("gehen", null, [{ context: "Ich gehe.", sourceUrl: "/lesson/1" }])];
  assert.deepEqual(wordsOfLesson(vocab, "/lesson/1").map((x) => [x.word, x.context]), [["der Zug", "Câu der Zug"], ["gehen", "Ich gehe."]]);
  assert.deepEqual(sentencesOfLesson([{ text: "B." }, { text: "a." }, { text: "X." }], ["A.", "B.", "C.", "A."]), ["A.", "B."]);
});

test("có từ, câu đã lưu và phụ đề", () => {
  const p = buildGeminiPrompt({ ...base, words: [{ word: "der Zug", meaning: "tàu\nhoả", context: "Der Zug kommt." }], sentences: ["Wie geht's?"] });
  assert.match(p, /- der Zug: tàu hoả \(trong bài: Der Zug kommt\.\)/);
  assert.match(p, /CÂU ĐÃ LƯU\n- Wie geht's\?/);
  assert.match(p, /PHỤ ĐỀ\nHallo\.\nWie geht's\?\n\n=== HẾT BÀI HỌC/);
});

test("chưa lưu gì: không có mục trống, Gemini tự chọn từ", () => {
  const p = buildGeminiPrompt(base);
  assert.doesNotMatch(p, /đã lưu/i);
  assert.match(p, /Tự chọn 5–8 từ/);
});

test("bài dài bị cắt ở câu trọn vẹn, từ lấy mục mới nhất", () => {
  const p = buildGeminiPrompt({ ...base, texts: Array(1000).fill("Das ist ein ganz normaler Satz."), words: Array.from({ length: 60 }, (_, i) => ({ word: `w${i}.`, meaning: "", context: "" })) });
  assert.match(p, /chỉ có phần đầu/);
  assert.match(p, /Satz\.\n\n=== HẾT BÀI HỌC ===\nGiờ chỉ trả lời đúng một câu: "Sẵn sàng!.*"$/);
  assert.ok(p.split("PHỤ ĐỀ")[1].length < MAX_TRANSCRIPT + 200);
  assert.equal(p.match(/^- w\d+\.$/gm).length, MAX_WORDS);
  assert.ok(p.includes("- w0.") && !p.includes("- w59."));
});

test("luật cho lúc nói: chờ 'bắt đầu', lượt ngắn, không lộ từ, nghe không rõ thì hỏi", () => {
  const p = buildGeminiPrompt(base);
  for (const r of [/Chưa ra đề/, /Khi tôi nói "bắt đầu": ra đề đầu tiên theo kiểu 1/, /tối đa 3–4 câu ngắn/, /tối đa 2 lỗi/, /Không nói trước từ/, /thì hỏi lại, đừng đoán/, /ra đề bằng tiếng Việt/, /trình độ A2/]) assert.match(p, r);
  const noLevel = buildGeminiPrompt({ ...base, level: undefined });
  assert.match(noLevel, /hỏi trình độ của tôi/);
  assert.doesNotMatch(noLevel, /undefined/);
});

test("từ vựng chủ động: gặp lại trong tình huống mới, 4 nhóm từ, nói lại câu chuẩn, phụ đề có thể sai", () => {
  const p = buildGeminiPrompt(base);
  for (const r of [/Phụ đề có thể do máy nghe/, /đưa lại trong tình huống khác/, /hỏi lại sau 2–3 đề/, /mời tôi nói lại câu chuẩn/, /- Chưa nhớ:/, /- Đang luyện:/, /- Dùng đúng:/, /- Dùng linh hoạt:/]) assert.match(p, r);
});
