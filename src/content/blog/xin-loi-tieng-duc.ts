import type { BlogPost } from "./types";

export const XIN_LOI: BlogPost = {
  slug: "xin-loi-tieng-duc",
  kind: "tinh-huong",
  level: "A1",
  cover: { text: "Tut mir leid!", emoji: "🙇" },
  title: "Xin lỗi tiếng Đức: Entschuldigung hay Tut mir leid?",
  seoTitle: "Xin lỗi tiếng Đức: Entschuldigung hay Tut mir leid?",
  description:
    "Va phải người ta, đến muộn, muốn hỏi đường hay chia buồn: mỗi lúc một câu xin lỗi khác nhau. Có cách đọc kèm nút nghe, câu nói sẵn và cách đáp lại.",
  published: "2026-12-30",
  updated: "2026-12-30",
  answer:
    "**Entschuldigung!** dùng khi lỡ va phải ai hoặc muốn gọi người ta để hỏi. **(Es) tut mir leid** dùng khi bạn thật sự thấy có lỗi hoặc thấy tiếc cho người khác. Với bạn bè, **Sorry!** cũng rất phổ biến.",
  sections: [
    {
      id: "chon-cau",
      heading: "Lúc nào nói câu nào?",
      blocks: [
        {
          type: "table",
          headers: ["Tình huống", "Câu nên nói"],
          rows: [
            ["Lỡ va phải ai", "**Entschuldigung!** / **Sorry!**"],
            ["Muốn hỏi người lạ", "**Entschuldigung**, wo ist …?"],
            ["Xin đi qua chỗ đông", "**Entschuldigung**, darf ich mal durch?"],
            ["Làm sai, làm ai buồn", "**Es tut mir leid.**"],
            ["Nghe tin không vui", "**Das tut mir leid.**"],
            ["Nhà người ta có tang", "**Mein herzliches Beileid.**"],
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Đừng mở đầu câu hỏi bằng Tut mir leid",
          content: "Muốn gọi người lạ để hỏi đường thì nói *Entschuldigung*. Nói *Tut mir leid* người ta sẽ tưởng bạn vừa làm gì sai.",
        },
      ],
    },
    {
      id: "nghe",
      heading: "Nghe và nói theo",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Entschuldigung**, wo ist der Bahnhof?", vi: "Xin lỗi, nhà ga ở đâu ạ?", note: "Nhấn vào “schul”: ent-SCHUL-di-gung" },
            { de: "**Entschuldigen Sie bitte**, ist hier noch frei?", vi: "Xin lỗi, chỗ này còn trống không ạ?", note: "Lịch sự, với người xưng Sie" },
            { de: "**Es tut mir leid**, das war mein Fehler.", vi: "Xin lỗi, đó là lỗi của tôi." },
            { de: "**Tut mir leid**, ich habe heute keine Zeit.", vi: "Tiếc quá, hôm nay tớ không rảnh.", note: "Từ chối nhẹ nhàng" },
          ],
        },
        {
          type: "text",
          content: "*Entschuldigung* dài nên người Đức nói nhanh hay nuốt đoạn đầu, nghe như *’tschuldigung*. Bạn cứ nói đủ là được.",
        },
      ],
    },
    {
      id: "vi-viec-gi",
      heading: "Xin lỗi vì một việc cụ thể",
      blocks: [
        {
          type: "rule",
          title: "Hai cách",
          formula: "Entschuldigung für + {akk:danh từ}  ·  Es tut mir leid, dass + câu",
        },
        {
          type: "examples",
          items: [
            { de: "Entschuldigung **für** {akk:die Verspätung}!", vi: "Xin lỗi vì đến muộn!" },
            { de: "Es tut mir leid, **dass** ich zu spät komme.", vi: "Xin lỗi, tôi đến muộn." },
            { de: "Entschuldigung **für** {akk:die späte Antwort}.", vi: "Xin lỗi vì trả lời muộn.", note: "Hay dùng trong email" },
          ],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Đến muộn thì báo trước",
          content: "Muộn mười phút người Đức cũng thích được nhắn một câu: *Ich komme zehn Minuten später, tut mir leid!*",
        },
      ],
    },
    {
      id: "dap-lai",
      heading: "Người ta xin lỗi mình thì đáp gì?",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Kein Problem**!", vi: "Không sao!" },
            { de: "**Macht nichts**!", vi: "Có gì đâu!" },
            { de: "**Schon gut**.", vi: "Thôi được rồi.", note: "Đã bỏ qua" },
            { de: "**Alles gut**!", vi: "Ổn mà!", note: "Rất hay nghe ngoài đời" },
          ],
        },
      ],
    },
    {
      id: "xin-loi-kieu-viet",
      heading: "Đừng xin lỗi quá nhiều",
      blocks: [
        {
          type: "text",
          content:
            "Nhiều người mới sang hay mở đầu bằng *Entschuldigung, mein Deutsch ist schlecht*. Bạn không có lỗi gì cả. Nói thế này vừa lịch sự vừa được việc hơn: *Können Sie bitte etwas langsamer sprechen?* (Anh/chị nói chậm hơn một chút được không?)",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich bin leid.", right: "Es tut mir leid.", why: "Đừng dịch theo tiếng Anh *I am sorry*. Người thấy có lỗi đứng ở Dativ: **mir**." },
    { wrong: "Es tut mich leid.", right: "Es tut mir leid.", why: "Luôn là **Dativ**. Xem bài [cách 3 Dativ](/ngu-phap/cach-3-dativ)." },
    { wrong: "Entschuldigung für zu spät.", right: "Entschuldigung für die Verspätung.", why: "Sau *für* cần một danh từ → **die Verspätung**." },
  ],
  realQuery: { q: "tut mir leid", intro: "Nghe và đoán: người nói đang xin lỗi hay đang thấy tiếc cho ai?" },
  quiz: [
    {
      question: "Bạn muốn hỏi giờ một người lạ trên phố. Bạn mở đầu:",
      options: ["Tut mir leid, …", "Entschuldigung, …", "Mein Beileid, …"],
      answer: 1,
      explanation: "Gọi người lạ → **Entschuldigung**.",
    },
    {
      question: "Es tut ___ leid, dass wir so spät kommen.",
      options: ["uns", "wir", "unser"],
      answer: 0,
      explanation: "Dativ của *wir* là **uns**.",
    },
    {
      question: "„Entschuldigung!“ Câu đáp nào hợp?",
      options: ["Tut mir leid!", "Bitte schön, danke.", "Macht nichts!"],
      answer: 2,
      explanation: "**Macht nichts** = không sao đâu.",
    },
  ],
  links: [
    { href: "/blog/bitte-nghia-la-gi", label: "Bitte nghĩa là gì? 6 cách dùng hằng ngày" },
    { href: "/blog/cam-on-tieng-duc", label: "Cảm ơn tiếng Đức nói thế nào cho đúng lúc?" },
    { href: "/tra-cau?q=entschuldigung", label: "Tra câu: Entschuldigung trong video và podcast" },
  ],
};
