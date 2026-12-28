import type { BlogPost } from "./types";

export const DAS_IST_MIR_WURST: BlogPost = {
  slug: "das-ist-mir-wurst-nghia-la-gi",
  kind: "cum-tu",
  level: "B1",
  cover: { text: "Das ist mir wurst", emoji: "🌭" },
  title: "“Das ist mir wurst” nghĩa là gì?",
  seoTitle: "Das ist mir wurst nghĩa là gì? Dùng khi nào?",
  description:
    "“Das ist mir wurst” không nói về xúc xích mà nghĩa là “sao cũng được, tôi không quan tâm”. Xem cách dùng, lúc nào nên tránh và các câu thay thế lịch sự hơn.",
  published: "2026-12-27",
  updated: "2026-12-27",
  answer:
    "**Das ist mir wurst** nghĩa là **“tớ sao cũng được”** hoặc **“kệ, tớ không quan tâm”**. Đây là cách nói suồng sã, dùng với bạn bè và người nhà. Với sếp, khách hàng hay cơ quan nhà nước thì nên đổi sang *Mir ist beides recht* (Với tôi cái nào cũng được).",
  sections: [
    {
      id: "cach-dung",
      heading: "Dùng thế nào?",
      blocks: [
        {
          type: "rule",
          title: "Công thức",
          formula: "etwas ist + {dat:jemandem} + wurst",
          note: "Người “không quan tâm” đứng ở Dativ: {dat:mir}, {dat:dir}, {dat:ihm}, {dat:ihr}, {dat:uns}…",
        },
        {
          type: "examples",
          items: [
            { de: "Pizza oder Nudeln? – Das ist {dat:mir} **wurst**.", vi: "Pizza hay mì? – Tớ sao cũng được." },
            { de: "Es ist {dat:ihm} völlig **wurst**, was die Nachbarn denken.", vi: "Hàng xóm nghĩ gì anh ấy cũng kệ." },
            { de: "Früher war {dat:mir} das Wetter **wurst**.", vi: "Hồi trước thời tiết thế nào tớ cũng chẳng để tâm." },
          ],
        },
        {
          type: "text",
          content:
            "Bạn sẽ còn nghe **wurscht**, đọc với âm *sch*, nhất là ở miền Nam nước Đức và ở Áo. Nghĩa y như nhau. Về chính tả, từ điển Duden viết thường là *wurst*, vì ở đây nó không còn là danh từ. Ngoài đời bạn vẫn sẽ gặp nhiều người viết hoa.",
        },
      ],
    },
    {
      id: "sac-thai",
      heading: "Nghe có bất lịch sự không?",
      blocks: [
        {
          type: "text",
          content:
            "Tuỳ bạn đang nói về cái gì. Nói về món ăn hay giờ hẹn thì câu này nghe thoải mái, dễ tính. Còn khi người ta đang kể chuyện quan trọng với họ, nó thành “chuyện của cậu tớ chẳng quan tâm”, nghe khá phũ.",
        },
        {
          type: "table",
          caption: "Từ lịch sự đến thô",
          headers: ["Câu", "Dùng với ai"],
          rows: [
            ["**Mir ist beides recht.**", "Ai cũng được, kể cả sếp và khách. Dùng khi chọn giữa hai thứ."],
            ["**Das macht mir nichts aus.**", "Ai cũng được. Nghĩa là “không sao, tôi không phiền”."],
            ["**Das ist mir egal.**", "Phổ biến nhất. Nói cộc lốc thì hơi lạnh."],
            ["**Das ist mir wurst / schnuppe.**", "Bạn bè, người nhà."],
            ["**Das ist mir scheißegal.**", "Thô. Nghe để hiểu, đừng dùng khi chưa thân."],
          ],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Muốn tỏ ra dễ tính mà không lạnh lùng",
          content:
            "Thêm một câu nhường quyền chọn: *Das ist mir egal, **such du aus**!* (Tớ sao cũng được, cậu chọn đi!) Nghe ấm hơn hẳn so với mỗi *Egal.*",
        },
      ],
    },
    {
      id: "vi-sao-xuc-xich",
      heading: "Vì sao lại là xúc xích?",
      blocks: [
        {
          type: "text",
          content:
            "Không ai chắc chắn. Có người giải thích rằng xúc xích từng là món rẻ, làm từ phần thịt vụn, nên thành hình ảnh của thứ không đáng bận tâm. Cách hiểu này dễ nhớ, nhưng bạn cứ xem nó là mẹo ghi nhớ hơn là lịch sử.",
        },
      ],
    },
    {
      id: "cum-khac",
      heading: "Cũng có Wurst nhưng nghĩa khác hẳn",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Jetzt geht es **um die Wurst**!", vi: "Giờ là lúc quyết định đây!", note: "Hay nghe ở trận chung kết, phút cuối của cuộc thi." },
            { de: "Er will immer eine **Extrawurst**.", vi: "Anh ta lúc nào cũng đòi được ưu ái riêng.", note: "die Extrawurst = sự đối xử đặc biệt" },
          ],
        },
        {
          type: "text",
          content:
            "Hai cụm này viết **hoa** vì *Wurst* vẫn là danh từ. Cụm *um die Wurst* thường được giải thích từ các hội thi ở làng quê ngày xưa, nơi xúc xích là phần thưởng.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich bin wurst.", right: "Das ist mir wurst.", why: "Thứ bạn không quan tâm mới là chủ ngữ, còn bạn đứng ở Dativ (**mir**)." },
    { wrong: "Das ist mich wurst.", right: "Das ist mir wurst.", why: "Giống *Das ist mir egal*, luôn đi với **Dativ**. Chưa chắc phần này thì xem bài [cách 3 Dativ](/ngu-phap/cach-3-dativ)." },
  ],
  realQuery: { q: "mir egal", intro: "Trong kho câu của HalloVN, mir egal xuất hiện nhiều hơn hẳn mir wurst. Nghe thử vài câu và để ý giọng người nói:" },
  quiz: [
    {
      question: "Sếp hỏi bạn muốn họp thứ Ba hay thứ Tư. Câu nào hợp nhất?",
      options: ["Das ist mir wurst.", "Mir ist beides recht.", "Das ist mir schnuppe."],
      answer: 1,
      explanation: "Lịch sự và vẫn nói rõ là ngày nào cũng được.",
    },
    {
      question: "Das ist ___ völlig wurst. (cô ấy không quan tâm)",
      options: ["sie", "ihr", "ihre"],
      answer: 1,
      explanation: "Cần Dativ: sie → **ihr**.",
    },
    {
      question: "„Jetzt geht es um die Wurst!“ nghĩa là:",
      options: ["Giờ thì kệ hết.", "Giờ đi ăn xúc xích.", "Giờ là lúc quyết định."],
      answer: 2,
      explanation: "**Es geht um die Wurst** = đến lúc quyết định thắng thua.",
    },
  ],
  links: [
    { href: "/blog/doch-nghia-la-gi", label: "Doch nghĩa là gì? 6 cách dùng" },
    { href: "/tra-cau?q=mir%20egal", label: "Tra câu: mir egal trong video và podcast" },
  ],
};
