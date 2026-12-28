import type { BlogPost } from "./types";

export const BITTE: BlogPost = {
  slug: "bitte-nghia-la-gi",
  kind: "tu-nho",
  level: "A1",
  cover: { text: "Bitte!", emoji: "😊" },
  title: "Bitte nghĩa là gì? 6 cách dùng hằng ngày",
  seoTitle: "Bitte nghĩa là gì? 6 cách dùng trong tiếng Đức",
  description:
    "Bitte vừa là “làm ơn”, vừa là “không có gì”, “mời bạn”, “của bạn đây”, còn Wie bitte? là “xin nhắc lại”. Xem 6 cách dùng, chỗ đặt trong câu và lỗi hay mắc.",
  published: "2026-12-29",
  updated: "2026-12-29",
  answer:
    "**Bitte** hay gặp nhất với hai nghĩa: **“làm ơn”** khi bạn xin điều gì (*Einen Kaffee, bitte!*) và **“không có gì”** khi người khác cảm ơn bạn (*Danke! – Bitte!*). Ngoài ra nó còn là “mời bạn”, “của bạn đây”, và **Wie bitte?** nghĩa là “xin nhắc lại?”.",
  sections: [
    {
      id: "lam-on",
      heading: "1. “Làm ơn”: khi xin hoặc nhờ",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Einen Kaffee, **bitte**!", vi: "Cho tôi một ly cà phê!" },
            { de: "Können Sie mir **bitte** helfen?", vi: "Anh/chị giúp tôi được không ạ?" },
            { de: "Mach **bitte** das Fenster zu.", vi: "Cậu đóng cửa sổ giúp tớ nhé." },
          ],
        },
        {
          type: "text",
          content:
            "Tiếng Việt lịch sự nhờ *ạ, nhé, giúp*. Tiếng Đức dựa nhiều vào *bitte*. Gọi món mà chỉ nói *Einen Kaffee.* thì nghe cộc, thêm một chữ *bitte* là đủ.",
        },
      ],
    },
    {
      id: "khong-co-gi",
      heading: "2. “Không có gì”: khi đáp lời cảm ơn",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Danke schön! – **Bitte schön**!", vi: "Cảm ơn nhé! – Không có gì!" },
            { de: "Vielen Dank! – **Bitte, gern**.", vi: "Cảm ơn nhiều! – Không có gì, tôi sẵn lòng mà." },
          ],
        },
      ],
    },
    {
      id: "moi",
      heading: "3. “Mời bạn” và “của bạn đây”",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Bitte**, nehmen Sie Platz.", vi: "Mời anh/chị ngồi." },
            { de: "Ihr Kaffee, **bitte schön**.", vi: "Cà phê của anh/chị đây ạ.", note: "Nói lúc đưa đồ" },
            { de: "Nach Ihnen, **bitte**!", vi: "Mời anh/chị đi trước!", note: "Nói lúc giữ cửa" },
          ],
        },
      ],
    },
    {
      id: "wie-bitte",
      heading: "4. Wie bitte? “Xin nhắc lại?”",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Wie bitte**? Ich habe Sie nicht verstanden.", vi: "Xin lỗi, anh/chị nói gì ạ? Tôi chưa nghe rõ." },
            { de: "**Wie bitte**?! Das kostet 200 Euro?", vi: "Hả?! Cái này 200 euro á?", note: "Lên giọng thì thành ngạc nhiên hoặc bực" },
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Tránh hỏi lại bằng Was?",
          content: "*Was?* giống như hỏi “gì?” trống không. Với bạn thân thì được, với người lạ nên dùng **Wie bitte?** hoặc *Entschuldigung?*",
        },
      ],
    },
    {
      id: "ja-bitte",
      heading: "5. Ja, bitte: nhận lời và bắt chuyện",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Möchten Sie eine Tüte? – **Ja, bitte**.", vi: "Anh/chị lấy túi không? – Có, cho tôi xin." },
            { de: "**Ja, bitte**?", vi: "Vâng, tôi nghe ạ?", note: "Khi mở cửa, nhấc máy hoặc tiếp khách" },
          ],
        },
        {
          type: "text",
          content: "Từ chối thì nói *Nein, danke*. Đừng nói *Nein, bitte*, người ta sẽ không hiểu bạn muốn gì.",
        },
      ],
    },
    {
      id: "na-bitte",
      heading: "6. Na bitte! “Thấy chưa!”",
      blocks: [
        {
          type: "examples",
          items: [{ de: "**Na bitte**, es geht doch!", vi: "Thấy chưa, làm được mà!", note: "Vui vì việc cuối cùng cũng xong. Chữ *doch* ở đây cũng rất hay gặp" }],
        },
        {
          type: "text",
          content: "Còn thắc mắc về chữ *doch* ở câu trên thì xem bài [doch nghĩa là gì](/blog/doch-nghia-la-gi).",
        },
      ],
    },
    {
      id: "vi-tri",
      heading: "Đặt bitte ở đâu trong câu?",
      blocks: [
        {
          type: "table",
          headers: ["Vị trí", "Ví dụ"],
          rows: [
            ["Đầu câu", "**Bitte** warten Sie hier."],
            ["Giữa câu, sau đại từ", "Können Sie mir **bitte** helfen?"],
            ["Cuối câu", "Die Rechnung, **bitte**!"],
          ],
        },
        {
          type: "tip",
          variant: "note",
          title: "Ba động từ nhìn na ná nhau",
          content: "**bitten** (nhờ, xin), **bieten** (đưa ra, đề nghị) và **beten** (cầu nguyện) là ba từ khác nhau. *Ich **bitte** dich um Hilfe* = tớ nhờ cậu giúp.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich bitte einen Kaffee.", right: "Einen Kaffee, bitte.", why: "Ở đây *bitte* không phải động từ. Muốn nói cả câu: *Ich hätte gern einen Kaffee.*" },
    { wrong: "Können Sie bitte mir helfen?", right: "Können Sie mir bitte helfen?", why: "Đại từ ngắn như *mir, mich, es* đứng trước **bitte**." },
    { wrong: "Danke! – Nichts!", right: "Danke! – Bitte!", why: "“Không có gì” không dịch từng chữ. Nói **Bitte** hoặc *Gern*." },
  ],
  realQuery: { q: "bitte schön", intro: "Nghe vài câu có bitte schön và đoán xem đó là “không có gì”, “của bạn đây” hay “mời”:" },
  quiz: [
    {
      question: "Bạn không nghe rõ cô nhân viên nói gì. Bạn hỏi:",
      options: ["Na bitte!", "Wie bitte?", "Bitte schön!"],
      answer: 1,
      explanation: "**Wie bitte?** = xin nhắc lại.",
    },
    {
      question: "Người bán đưa bánh và nói „Bitte schön!“ Nghĩa là:",
      options: ["Của anh/chị đây ạ.", "Xin nhắc lại?", "Làm ơn giúp tôi."],
      answer: 0,
      explanation: "Nói lúc đưa đồ → “của anh/chị đây”.",
    },
    {
      question: "Câu nào đúng?",
      options: ["Kannst du bitte mir helfen?", "Bitte kannst helfen du mir?", "Kannst du mir bitte helfen?"],
      answer: 2,
      explanation: "*mir* đứng trước **bitte**.",
    },
  ],
  links: [
    { href: "/blog/cam-on-tieng-duc", label: "Cảm ơn tiếng Đức nói thế nào cho đúng lúc?" },
    { href: "/ngu-phap/thuc-menh-lenh-imperativ", label: "Ngữ pháp: câu mệnh lệnh" },
    { href: "/tra-cau?q=wie%20bitte", label: "Tra câu: wie bitte trong video và podcast" },
  ],
};
