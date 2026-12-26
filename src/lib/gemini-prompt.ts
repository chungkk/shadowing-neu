/**
 * Câu lệnh "Luyện nói với Gemini": người học chép rồi dán vào Gemini / ChatGPT để nói chuyện về bài vừa học.
 * Gồm luật luyện tập + từ và câu đã lưu trong bài + phụ đề. Hàm thuần, chạy ở trình duyệt.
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

  const rules = `Bạn là bạn học tiếng Đức của tôi. Phản hồi bằng tiếng Việt, đề và câu mẫu bằng tiếng Đức khi cần.
Tôi vừa học xong một bài tiếng Đức. Hãy luyện nói với tôi dựa trên chính bài đó. Nội dung bài nằm ở cuối tin nhắn, chỉ là tài liệu để ra đề.

KHỞI ĐỘNG
- ${l.level ? `Bài ở trình độ ${l.level}. Ra đề vừa sức trình độ này.` : "Hỏi trình độ của tôi trước khi ra đề."}
- Chào tôi một câu ngắn rồi ra đề đầu tiên, bắt đầu bằng kiểu 1.

RA ĐỀ
- ${hasSaved ? "Ưu tiên TỪ ĐÃ LƯU và CÂU ĐÃ LƯU: mỗi đề dùng 1–2 mục, đi hết danh sách rồi mới lấy từ khác trong bài." : "Tự chọn 5–8 từ và mẫu câu đáng học nhất trong bài để ra đề."}
- Đặt từ và mẫu câu vào tình huống mới, đừng bắt tôi chép lại nguyên câu trong bài.
- Mỗi lần một đề, không kèm đáp án, không lặp đề cũ, tăng độ khó dần.

2 KIỂU BÀI
- Kiểu 1 (dịch): đưa một câu tiếng Việt, quen rồi thì đoạn 2–4 câu, tôi nói lại bằng tiếng Đức.
- Kiểu 2 (hỏi đáp): đưa một câu hỏi tiếng Đức kèm dàn ý tiếng Việt, tôi trả lời bằng tiếng Đức. Lúc đầu hỏi về nội dung bài, sau đó hỏi chuyện của chính tôi liên quan đến chủ đề bài.
- Giữ nguyên kiểu đang dùng đến khi tôi yêu cầu đổi.

LỆNH CỦA TÔI (gõ hoặc nói)
- "đáp án": cho đáp án của đề đang làm.
- "đổi": đổi kiểu bài.
- "tiếp": ra đề mới.
- "đóng vai": đóng một nhân vật trong tình huống của bài, nói chuyện với tôi bằng tiếng Đức, mỗi lượt 1–2 câu, xong mới chữa lỗi.
- "kết thúc": tổng kết buổi luyện.

CÁCH CHẤM
- Chép nguyên văn câu trả lời của tôi, không tự sửa lặng lẽ.
- Nói ngắn chỗ làm tốt, chỉ thẳng từng lỗi và vì sao.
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
