import type { BlogPost } from "./types";

export const NAM_MOI: BlogPost = {
  slug: "chuc-mung-nam-moi-tieng-duc",
  kind: "tinh-huong",
  level: "A1",
  cover: { text: "Guten Rutsch!", emoji: "🥂" },
  title: "Chúc mừng năm mới tiếng Đức nói thế nào?",
  seoTitle: "Chúc mừng năm mới tiếng Đức: câu chúc và mẫu tin nhắn",
  description:
    "Trước giao thừa nói Guten Rutsch, qua 0 giờ mới nói Frohes neues Jahr. Có mẫu tin nhắn cho bạn bè, sếp, khách hàng, cách đáp lại và cách chúc Tết ta.",
  published: "2026-12-28",
  updated: "2026-12-28",
  answer:
    "Có hai câu, tuỳ lúc nói. **Trước giao thừa**: *Guten Rutsch!* (Chúc bạn sang năm mới suôn sẻ!). **Từ 0 giờ ngày 1.1**: *Frohes neues Jahr!* (Chúc mừng năm mới!). Người ta chúc bạn thì đáp: *Danke, dir auch!* hoặc lịch sự hơn: *Danke, Ihnen auch!*",
  sections: [
    {
      id: "luc-nao-noi-cau-nao",
      heading: "Lúc nào nói câu nào?",
      blocks: [
        {
          type: "table",
          caption: "Mốc là 0 giờ ngày 1 tháng 1",
          headers: ["Lúc nói", "Câu chúc", "Nghĩa"],
          rows: [
            ["Những ngày cuối năm", "**Guten Rutsch!**", "Sang năm mới suôn sẻ nhé!"],
            ["Những ngày cuối năm", "**Komm gut rein!**", "Đón năm mới vui nhé! (nói với bạn bè)"],
            ["Đúng 0 giờ, lúc cụng ly", "**Prosit Neujahr!**", "Mừng năm mới, cạn ly!"],
            ["Từ 1.1", "**Frohes neues Jahr!**", "Chúc mừng năm mới!"],
            ["Từ 1.1", "**Gesundes neues Jahr!**", "Năm mới mạnh khoẻ!"],
          ],
        },
        {
          type: "text",
          content:
            "Bạn bè hay nói tắt thành *Frohes Neues!* Không có luật nào bảo phải ngừng chúc vào ngày mấy. Lần đầu gặp lại nhau trong một, hai tuần đầu tháng 1 thì chúc vẫn tự nhiên.",
        },
        {
          type: "examples",
          title: "Nghe thử",
          items: [
            { de: "**Guten Rutsch** ins neue Jahr!", vi: "Chúc cậu bước sang năm mới suôn sẻ!" },
            { de: "**Frohes neues Jahr**! Bist du gut reingekommen?", vi: "Chúc mừng năm mới! Cậu đón giao thừa vui không?", note: "Câu hỏi quen miệng sau Tết dương" },
            { de: "Danke, **dir auch**!", vi: "Cảm ơn, cậu cũng thế nhé!" },
            { de: "Danke, **Ihnen auch**!", vi: "Cảm ơn, chúc anh/chị cũng vậy!" },
          ],
        },
      ],
    },
    {
      id: "mau-tin-nhan",
      heading: "Mẫu tin nhắn chép là dùng được",
      blocks: [
        {
          type: "table",
          headers: ["Gửi cho", "Nội dung"],
          rows: [
            ["Bạn bè", "Hey Anna, ich wünsche dir einen guten Rutsch! Wir sehen uns im neuen Jahr."],
            ["Đồng nghiệp", "Liebes Team, ich wünsche euch einen guten Rutsch und ein paar ruhige Tage."],
            ["Sếp, khách hàng", "Sehr geehrte Frau Weber, ich wünsche Ihnen und Ihrer Familie einen guten Rutsch und ein gesundes neues Jahr."],
            ["Hàng xóm, từ 1.1", "Frohes neues Jahr! Ich wünsche Ihnen viel Gesundheit und alles Gute."],
          ],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Không biết nên xưng du hay Sie?",
          content: "Viết câu không có ngôi: *Guten Rutsch und alles Gute fürs neue Jahr!* Gửi cho ai cũng ổn.",
        },
      ],
    },
    {
      id: "ngu-phap",
      heading: "Vì sao là einen guten Rutsch mà ein frohes neues Jahr?",
      blocks: [
        {
          type: "rule",
          title: "Công thức",
          formula: "Ich wünsche {dat:dir / Ihnen} + {akk:lời chúc}",
          note: "Người được chúc đứng ở Dativ, lời chúc đứng ở Akkusativ.",
        },
        {
          type: "list",
          items: [
            "*der Rutsch* là giống đực → {akk:**einen** guten Rutsch}",
            "*das Jahr* là giống trung → {akk:**ein** frohes neues Jahr}",
            "*die Gesundheit* không cần mạo từ → {akk:**viel** Gesundheit}",
          ],
        },
        {
          type: "text",
          content:
            "Khi chúc ngắn không có *ich wünsche dir*, câu vẫn giữ nguyên đuôi đó: *Guten Rutsch!*, *Frohes neues Jahr!* Muốn hiểu kỹ phần đuôi thì xem bài [chia đuôi tính từ](/ngu-phap/tinh-tu-va-chia-duoi-adjektivdeklination).",
        },
      ],
    },
    {
      id: "rutsch-la-gi",
      heading: "Rutsch là trượt, sao lại đem đi chúc?",
      blocks: [
        {
          type: "text",
          content:
            "*Rutschen* đúng là trượt, và *der Rutsch* là cú trượt. Cứ hình dung người ta chúc bạn trượt êm sang năm mới là dễ nhớ. Còn vì sao có câu này thì chưa ai chắc. Có người cho rằng nó đến từ một từ tiếng Do Thái nghĩa là “đầu năm”, nhưng nhiều nhà ngôn ngữ không đồng ý.",
        },
      ],
    },
    {
      id: "chuc-tet-ta",
      heading: "Chúc và kể về Tết ta",
      blocks: [
        {
          type: "text",
          content: "Người Đức quanh bạn có thể chưa biết Tết ta rơi vào ngày khác. Vài câu để kể và rủ họ:",
        },
        {
          type: "examples",
          items: [
            { de: "Im Januar oder Februar feiern wir **Tết**, das vietnamesische Neujahrsfest.", vi: "Vào tháng 1 hoặc tháng 2 bọn tớ ăn Tết, năm mới của người Việt." },
            { de: "Das ist für uns das wichtigste Fest im Jahr.", vi: "Đó là dịp lễ quan trọng nhất trong năm của bọn tớ." },
            { de: "Möchtest du mit uns feiern?", vi: "Cậu có muốn ăn Tết cùng bọn tớ không?" },
          ],
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich wünsche dir ein guter Rutsch.", right: "Ich wünsche dir einen guten Rutsch.", why: "*Rutsch* giống đực và đứng ở Akkusativ → **einen guten**." },
    { wrong: "Frohe neues Jahr!", right: "Frohes neues Jahr!", why: "*Jahr* là giống trung, cả hai tính từ đều có đuôi **-es**." },
    { wrong: "Danke, dich auch!", right: "Danke, dir auch!", why: "Câu đầy đủ là *Ich wünsche **dir** auch…* nên dùng Dativ." },
  ],
  realQuery: { q: "neues jahr", intro: "Nghe người Đức nói về năm mới. Để ý từ đứng ngay trước neues Jahr:" },
  quiz: [
    {
      question: "Hôm nay là 30.12, bạn chào đồng nghiệp trước khi nghỉ. Câu nào hợp nhất?",
      options: ["Frohes neues Jahr!", "Guten Rutsch!", "Prosit Neujahr!"],
      answer: 1,
      explanation: "Chưa qua giao thừa → **Guten Rutsch!**",
    },
    {
      question: "Sếp nói: „Frohes neues Jahr!“ Bạn gọi sếp là Sie. Bạn đáp:",
      options: ["Danke, Ihnen auch!", "Danke, dich auch!", "Danke, Sie auch!"],
      answer: 0,
      explanation: "Dativ của *Sie* là **Ihnen**.",
    },
    {
      question: "Ich wünsche euch ___ guten Rutsch.",
      options: ["ein", "einem", "einen"],
      answer: 2,
      explanation: "*der Rutsch*, Akkusativ → **einen**.",
    },
  ],
  links: [
    { href: "/ngu-phap/tinh-tu-va-chia-duoi-adjektivdeklination", label: "Ngữ pháp: chia đuôi tính từ" },
    { href: "/tra-cau?q=neues%20jahr", label: "Tra câu: neues Jahr trong video và podcast" },
    { href: "/blog/doch-nghia-la-gi", label: "Doch nghĩa là gì? 6 cách dùng" },
  ],
};
