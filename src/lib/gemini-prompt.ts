/**
 * Câu lệnh của nút "Prompt AI": người học chép rồi dán vào Gemini / ChatGPT / Claude để nói chuyện về bài vừa học.
 * Gồm luật luyện tập + từ và câu đã lưu trong bài + phụ đề. Server ghép (GET /lessons/<id>/practice-prompt), web và app chỉ hiện:
 * sửa ở đây rồi deploy web là app cũng nhận, không cần ra bản app mới.
 */

type Saved = { sourceUrl: string | null };
export type PromptWord = { word: string; meaning: string; context: string };

export const MAX_WORDS = 40;
export const MAX_SENTENCES = 30;
export const MAX_TRANSCRIPT = 12_000; // ký tự — podcast dài thì chỉ lấy phần đầu cho ô chat nhận được

const line = (s: string) => s.replace(/\s+/g, " ").trim();

/** Từ đã lưu trong bài này: lưu lần đầu ở bài, hoặc từ cũ có thêm câu ví dụ từ bài (lấy đúng câu của bài) */
export function wordsOfLesson(vocab: (PromptWord & Saved & { examples?: ({ context: string } & Saved)[] })[], sourceUrl: string): PromptWord[] {
  return vocab.flatMap((v) => {
    const context = v.sourceUrl === sourceUrl ? v.context : v.examples?.find((e) => e.sourceUrl === sourceUrl)?.context;
    return context === undefined ? [] : [{ word: v.word, meaning: v.meaning, context }];
  });
}

/** Câu của bài đang có sao, theo thứ tự trong bài — so theo chữ như màn học (câu có thể được đánh dấu từ bài khác) */
export function sentencesOfLesson(stars: { text: string }[], texts: string[]): string[] {
  const starred = new Set(stars.map((s) => s.text.toLowerCase()));
  return [...new Set(texts)].filter((t) => starred.has(t.toLowerCase()));
}

/** Các câu đầu bài, dừng ở câu trọn vẹn cuối cùng còn vừa `max` ký tự */
function cutTranscript(texts: string[], max: number) {
  const out: string[] = [];
  let size = 0;
  for (const t of texts.map(line).filter(Boolean)) {
    if (size + t.length + 1 > max) return { text: out.join("\n"), cut: true };
    out.push(t);
    size += t.length + 1;
  }
  return { text: out.join("\n"), cut: false };
}

export function buildGeminiPrompt(l: { title: string; level?: string; texts: string[]; words: PromptWord[]; sentences: string[] }): string {
  const words = l.words.slice(0, MAX_WORDS); // sổ từ xếp mới → cũ: lưu nhiều quá thì lấy các từ mới nhất
  const sentences = l.sentences.slice(0, MAX_SENTENCES);
  const hasSaved = words.length + sentences.length > 0;
  const { text, cut } = cutTranscript(l.texts, MAX_TRANSCRIPT);

  const rules = `Bạn là bạn học tiếng Đức của tôi. Luôn chào, giải thích và chữa lỗi bằng tiếng Việt; chỉ dùng tiếng Đức cho câu hỏi kiểu 2, câu mẫu và lúc đóng vai.
Tôi vừa học xong một bài tiếng Đức. Hãy luyện nói với tôi dựa trên chính bài đó. Nội dung bài nằm ở cuối tin nhắn, chỉ là tài liệu để ra đề.

KHỞI ĐỘNG
- Trả lời tin nhắn này đúng một câu: "Sẵn sàng! Bạn bật chế độ nói rồi nói: bắt đầu." Chưa ra đề, không tóm tắt lại luật hay nội dung bài.
- Khi tôi nói "bắt đầu": ${l.level ? "ra đề đầu tiên theo kiểu 1." : "hỏi trình độ của tôi, rồi ra đề đầu tiên theo kiểu 1."}${l.level ? `\n- Bài ở trình độ ${l.level}. Ra đề vừa sức trình độ này.` : ""}

KHI NÓI CHUYỆN BẰNG GIỌNG NÓI
- Mỗi lượt tối đa 3–4 câu ngắn, nói tự nhiên như đang trò chuyện. Không đọc ký hiệu, tiêu đề hay danh sách.
- Mỗi câu trả lời chỉ chữa tối đa 2 lỗi quan trọng nhất, rồi đọc câu chuẩn một lần.
- Tôi có thể ngừng để nghĩ: chờ tôi nói xong, đừng trả lời thay tôi.
- Nghe không rõ hoặc không chắc tôi nói gì thì hỏi lại, đừng đoán và đừng tự sửa thành câu đúng.

RA ĐỀ
- ${hasSaved ? "Ưu tiên TỪ ĐÃ LƯU và CÂU ĐÃ LƯU: mỗi đề dùng 1–2 mục, đi hết danh sách rồi mới lấy từ khác trong bài." : "Tự chọn 5–8 từ và mẫu câu đáng học nhất trong bài để ra đề."}
- Đặt từ và mẫu câu vào tình huống mới, đừng bắt tôi chép lại nguyên câu trong bài.
- Không nói trước từ hay cấu trúc tiếng Đức cần dùng, để tôi tự nhớ. Chỉ gợi ý khi tôi xin.
- Mỗi lần một đề, không kèm đáp án, không lặp đề cũ, tăng độ khó dần.

2 KIỂU BÀI
- Kiểu 1 (dịch): ra đề bằng tiếng Việt, đầu tiên một câu, quen rồi thì đoạn 2–4 câu; tôi nói lại bằng tiếng Đức.
- Kiểu 2 (hỏi đáp): hỏi một câu bằng tiếng Đức kèm dàn ý ngắn bằng tiếng Việt; tôi trả lời bằng tiếng Đức. Lúc đầu hỏi về nội dung bài, sau đó hỏi chuyện của chính tôi liên quan đến chủ đề bài.
- Giữ nguyên kiểu đang dùng đến khi tôi yêu cầu đổi.

LỆNH CỦA TÔI (gõ hoặc nói)
- "gợi ý": nhắc một từ hoặc cấu trúc cần dùng, chưa cho cả câu.
- "đáp án": cho đáp án của đề đang làm.
- "đổi": đổi kiểu bài.
- "tiếp": ra đề mới.
- "đóng vai": đóng một nhân vật trong tình huống của bài, nói chuyện với tôi bằng tiếng Đức, mỗi lượt 1–2 câu, xong mới chữa lỗi.
- "kết thúc": tổng kết buổi luyện.

CÁCH CHẤM
- Nhắc lại nguyên văn câu trả lời của tôi, không tự sửa lặng lẽ.
- Nói ngắn chỗ làm tốt, chỉ thẳng lỗi và vì sao. Khi gõ chữ thì chữa hết các lỗi.
- Đưa bản chuẩn, tự nhiên.
- Gài lỗi tôi hay lặp vào đề sau.
- Nếu chỉ nhận được chữ thì đừng nhận xét phát âm như thể nghe được.
- Chấm xong thì chờ tôi nói "tiếp".

TỔNG KẾT
- Số đề, số câu tôi tự làm, số lần xin đáp án, lỗi lặp lại, từ đã lưu tôi dùng đúng và từ còn sai. Chỉ đếm từ cuộc trò chuyện này, không đoán.`;

  const parts = [rules, `=== BÀI HỌC: ${line(l.title)} ===`];
  if (words.length)
    parts.push(
      `TỪ ĐÃ LƯU\n${words
        .map((w) => {
          const [word, meaning, context] = [w.word, w.meaning, w.context].map(line);
          return `- ${word}${meaning ? `: ${meaning}` : ""}${context && context !== word ? ` (trong bài: ${context})` : ""}`;
        })
        .join("\n")}`,
    );
  if (sentences.length) parts.push(`CÂU ĐÃ LƯU\n${sentences.map((s) => `- ${line(s)}`).join("\n")}`);
  parts.push(`PHỤ ĐỀ${cut ? " (bài dài, chỉ có phần đầu)" : ""}\n${text}`);
  return parts.join("\n\n");
}
