import type { BlogPost } from "./types";

export const EIGENTLICH: BlogPost = {
  slug: "eigentlich-nghia-la-gi",
  kind: "tu-nho",
  level: "B1",
  cover: { text: "eigentlich", emoji: "🤔" },
  title: "Eigentlich nghĩa là gì? 4 cách dùng",
  seoTitle: "Eigentlich nghĩa là gì? 4 cách dùng kèm ví dụ",
  description:
    "Eigentlich có lúc là “thật ra”, có lúc là “đáng lẽ”, trong câu hỏi lại là “mà này”. Xem 4 cách dùng, cái “nhưng” ẩn phía sau và lúc nên bỏ nó đi.",
  published: "2027-01-02",
  updated: "2027-01-02",
  answer:
    "**Eigentlich** thường nghĩa là **“thật ra”** hoặc **“đáng lẽ”**: *Eigentlich wollte ich früh schlafen* (Đáng lẽ tớ định ngủ sớm). Trong câu hỏi, nó nghĩa là **“mà này, nhân tiện”**: *Wie heißt du eigentlich?* (Mà này, cậu tên gì nhỉ?)",
  sections: [
    {
      id: "that-ra",
      heading: "1. “Thật ra”: nói điều đúng bên trong",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Er wirkt streng, aber **eigentlich** ist er sehr nett.", vi: "Trông anh ấy nghiêm nhưng thật ra rất dễ thương." },
            { de: "**Eigentlich** heiße ich Phuong, aber alle nennen mich Fanny.", vi: "Thật ra tớ tên là Phương, nhưng ai cũng gọi là Fanny." },
          ],
        },
      ],
    },
    {
      id: "dang-le",
      heading: "2. “Đáng lẽ”: định thế mà không phải thế",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Eigentlich** wollte ich heute lernen.", vi: "Đáng lẽ hôm nay tớ định học.", note: "Người nghe hiểu ngay: rồi bạn không học" },
            { de: "Der Zug sollte **eigentlich** um acht kommen.", vi: "Đáng lẽ tàu phải đến lúc tám giờ." },
          ],
        },
        {
          type: "tip",
          variant: "note",
          title: "Sau eigentlich thường có một chữ “nhưng”",
          content: "Dù không nói ra, người Đức vẫn nghe thấy chữ *aber* phía sau. Hỏi *Hast du Zeit?* mà bạn đáp *Eigentlich ja…* thì họ sẽ chờ phần “nhưng”.",
        },
      ],
    },
    {
      id: "ma-nay",
      heading: "3. “Mà này”: làm câu hỏi nhẹ đi",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Wie alt bist du **eigentlich**?", vi: "Mà này, cậu bao nhiêu tuổi nhỉ?" },
            { de: "Was machst du **eigentlich** beruflich?", vi: "À mà cậu làm nghề gì thế?" },
            { de: "Weißt du **eigentlich**, wie spät es ist?", vi: "Cậu có biết mấy giờ rồi không đấy?", note: "Nói gắt giọng thì thành trách" },
          ],
        },
        {
          type: "text",
          content: "Bỏ *eigentlich* thì câu vẫn đúng, chỉ hơi giống tra hỏi. Có nó, câu nghe như vừa chợt nghĩ ra.",
        },
      ],
    },
    {
      id: "tinh-tu",
      heading: "4. Tính từ: “thật sự, chính”",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Das ist nicht der **eigentliche** Grund.", vi: "Đó không phải lý do thật." },
            { de: "Das **eigentliche** Problem ist die Zeit.", vi: "Vấn đề chính là thời gian." },
          ],
        },
        {
          type: "text",
          content: "Ở đây nó đứng trước danh từ nên có đuôi như mọi tính từ khác.",
        },
      ],
    },
    {
      id: "khi-nao-bo",
      heading: "Lúc nào nên bỏ eigentlich?",
      blocks: [
        {
          type: "table",
          caption: "Trong email và phỏng vấn, eigentlich làm bạn nghe thiếu chắc chắn",
          headers: ["Nghe lưỡng lự", "Nghe chắc chắn"],
          rows: [
            ["Ich bin **eigentlich** zufrieden.", "Ich bin zufrieden."],
            ["Ich spreche **eigentlich** gut Deutsch.", "Ich spreche gut Deutsch."],
            ["**Eigentlich** habe ich keine Fragen.", "Ich habe keine Fragen."],
          ],
        },
      ],
    },
    {
      id: "gan-nghia",
      heading: "Khác gì với wirklich và tatsächlich?",
      blocks: [
        {
          type: "list",
          items: [
            "**wirklich** = thật sự, nhấn mạnh: *Das ist **wirklich** gut.* Không có “nhưng” phía sau.",
            "**tatsächlich** = đúng là thế thật, thường kèm ngạc nhiên: *Er ist **tatsächlich** gekommen.*",
            "**eigentlich** = thật ra, đáng lẽ: *Das ist **eigentlich** gut.* Người nghe chờ bạn chê điều gì đó.",
          ],
        },
        {
          type: "text",
          content: "Tiếng Đức còn nhiều từ nhỏ đổi giọng câu nói như vậy, xem bài [tiểu từ tình thái](/ngu-phap/tieu-tu-va-tieu-tu-tinh-thai-modalpartikel).",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Das Essen ist eigentlich lecker! (muốn khen thật lòng)", right: "Das Essen ist wirklich lecker!", why: "*Eigentlich lecker* nghe như “cũng ngon, nhưng…”. Khen thì dùng **wirklich**." },
    { wrong: "Eigentlich ich wollte kommen.", right: "Eigentlich wollte ich kommen.", why: "*Eigentlich* đứng đầu thì động từ ngay sau nó. Xem bài [mệnh đề chính](/ngu-phap/menh-de-chinh-vi-tri-1-va-chu-ngu)." },
  ],
  realQuery: { q: "eigentlich", intro: "Từ này có trong hàng nghìn câu của kho. Nghe thử và chọn: “thật ra”, “đáng lẽ” hay “mà này”?" },
  quiz: [
    {
      question: "„Wo wohnst du eigentlich?“ Từ eigentlich ở đây nghĩa gần nhất là:",
      options: ["đáng lẽ", "mà này", "rất"],
      answer: 1,
      explanation: "Trong câu hỏi, nó làm câu nhẹ đi → **mà này**.",
    },
    {
      question: "Bạn muốn khen quà bạn mình tặng. Câu nào hợp?",
      options: ["Das ist eigentlich schön.", "Eigentlich schön, ja.", "Das ist wirklich schön!"],
      answer: 2,
      explanation: "**wirklich** nhấn mạnh, không có “nhưng”.",
    },
    {
      question: "Eigentlich ___ heute frei, aber ich muss arbeiten.",
      options: ["habe ich", "ich habe", "haben ich"],
      answer: 0,
      explanation: "*Eigentlich* ở vị trí 1, động từ ở vị trí 2 → **habe ich**.",
    },
  ],
  links: [
    { href: "/blog/doch-nghia-la-gi", label: "Doch nghĩa là gì? 6 cách dùng" },
    { href: "/ngu-phap/tieu-tu-va-tieu-tu-tinh-thai-modalpartikel", label: "Ngữ pháp: tiểu từ tình thái" },
    { href: "/tra-cau?q=eigentlich", label: "Tra câu: eigentlich trong video và podcast" },
  ],
};
