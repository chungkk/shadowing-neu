import type { BlogPost } from "./types";

export const KENNEN_WISSEN: BlogPost = {
  slug: "phan-biet-kennen-va-wissen",
  kind: "phan-biet",
  level: "A2",
  cover: { text: "kennen | wissen", emoji: "🤝 🧠" },
  title: "Kennen và wissen khác nhau thế nào?",
  seoTitle: "Kennen và wissen khác nhau thế nào? Cách phân biệt",
  description:
    "Kennen và wissen đều dịch là “biết” nhưng không thay nhau được. Mẹo nhìn phần đứng sau để chọn đúng, bảng chia động từ, lỗi hay mắc và bài tự kiểm tra.",
  published: "2026-12-27",
  updated: "2026-12-27",
  answer:
    "**Kennen** là quen, từng gặp hoặc từng trải qua một người, một nơi, một thứ: *Ich kenne Anna.* **Wissen** là nắm được một thông tin: *Ich weiß, wo Anna wohnt.* Mẹo nhanh: phía sau là **một người hay một vật** thì dùng *kennen*, phía sau là **cả một câu** thì dùng *wissen*.",
  sections: [
    {
      id: "nhin-phia-sau",
      heading: "Nhìn phần đứng sau để chọn",
      blocks: [
        {
          type: "compare",
          leftTitle: "kennen + người, nơi, vật",
          leftItems: [
            "Ich **kenne** deinen Bruder.",
            "**Kennst** du Leipzig?",
            "Den Film **kenne** ich schon.",
          ],
          rightTitle: "wissen + câu, hoặc das / es / nichts / viel",
          rightItems: [
            "Ich **weiß**, dass er in Köln arbeitet.",
            "**Weißt** du, wann der Bus kommt?",
            "Das **weiß** ich nicht.",
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Nhìn từ đứng ngay sau động từ",
          content:
            "Ngay sau động từ là *dass, ob, wo, wann, warum, wie…* thì chọn **wissen**. Nếu ở giữa đã có một danh từ thì vẫn là *kennen*: *Ich **kenne** das Café, wo Anna arbeitet.* Trong câu bắt đầu bằng *dass, ob, wo…* động từ đứng cuối, xem bài [mệnh đề phụ](/ngu-phap/menh-de-phu-nebensaetze-va-dass-ob).",
        },
      ],
    },
    {
      id: "cung-danh-tu",
      heading: "Khi cả hai cùng đi với danh từ",
      blocks: [
        {
          type: "text",
          content:
            "*Wissen* vẫn đi được với một số danh từ chỉ thông tin như *die Antwort, den Weg, den Namen, die Adresse*. Khi đó hai từ hơi khác ý nhau:",
        },
        {
          type: "examples",
          items: [
            { de: "Ich **kenne** den Weg.", vi: "Tớ quen đường này.", note: "Đã đi rồi, thấy quen." },
            { de: "Ich **weiß** den Weg.", vi: "Tớ biết đi đường nào.", note: "Nói được phải đi thế nào." },
            { de: "**Weißt** du die Antwort?", vi: "Cậu biết câu trả lời không?" },
            { de: "Das **kenne** ich!", vi: "Cái này tớ gặp rồi!", note: "Từng thấy hoặc từng trải qua. Còn *Das weiß ich* là đã nắm thông tin đó." },
          ],
        },
        {
          type: "text",
          content: "Khi hỏi thông tin mà chưa chắc dùng từ nào, đổi sang cả một câu với *wissen* là an toàn nhất: *Weißt du, wie die Straße heißt?* (Cậu biết phố đó tên gì không?)",
        },
      ],
    },
    {
      id: "chia-dong-tu",
      heading: "Chia động từ",
      blocks: [
        {
          type: "table",
          caption: "Hiện tại và quá khứ",
          headers: ["", "kennen", "wissen"],
          rows: [
            ["ich", "kenne", "**weiß**"],
            ["du", "kennst", "**weißt**"],
            ["er / sie / es", "kennt", "**weiß**"],
            ["wir", "kennen", "wissen"],
            ["ihr", "kennt", "wisst"],
            ["sie / Sie", "kennen", "wissen"],
            ["Präteritum (ich)", "kannte", "wusste"],
            ["Perfekt", "hat gekannt", "hat gewusst"],
          ],
        },
        {
          type: "text",
          content: "Để ý *ich weiß* và *er weiß* giống hệt nhau, không có *-e* hay *-t* ở cuối. Đây là kiểu chia của động từ khuyết thiếu như *ich kann, er kann*.",
        },
      ],
    },
    {
      id: "ho-hang",
      heading: "Mấy từ họ hàng dễ lẫn",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Wir haben uns in Berlin **kennengelernt**.", vi: "Bọn tớ quen nhau ở Berlin.", note: "kennenlernen = làm quen, lần đầu gặp" },
            { de: "Ich **kenne mich** hier nicht **aus**.", vi: "Tớ không rành chỗ này.", note: "sich auskennen = rành, thạo" },
            { de: "Danke, ich **weiß Bescheid**.", vi: "Cảm ơn, tớ nắm được rồi.", note: "Bescheid wissen = đã nắm được chuyện" },
          ],
        },
        {
          type: "tip",
          variant: "note",
          title: "“Biết” làm gì đó thì là können",
          content:
            "“Biết bơi”, “biết tiếng Đức” là khả năng, nên dùng **können**: *Ich **kann** schwimmen. Ich **kann** Deutsch.*",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich weiß deine Schwester.", right: "Ich kenne deine Schwester.", why: "Quen một người → **kennen**." },
    { wrong: "Ich kenne, dass du viel arbeitest.", right: "Ich weiß, dass du viel arbeitest.", why: "Phía sau là câu có *dass* → **wissen**." },
    { wrong: "Ich weiß Deutsch sprechen.", right: "Ich kann Deutsch sprechen.", why: "Biết làm một việc là khả năng → **können**." },
  ],
  realQuery: { q: "ich kenne", intro: "Để ý phần đứng sau ich kenne trong từng câu: người, nơi hay vật?" },
  quiz: [
    {
      question: "___ du, wo mein Schlüssel ist?",
      options: ["Kennst", "Weißt", "Kannst"],
      answer: 1,
      explanation: "Phía sau là cả câu *wo mein Schlüssel ist* → **Weißt**.",
    },
    {
      question: "Ich ___ deinen Bruder schon lange.",
      options: ["weiß", "kann", "kenne"],
      answer: 2,
      explanation: "Quen một người → **kenne**.",
    },
    {
      question: "Wie alt ist er? – Das ___ ich nicht.",
      options: ["weiß", "kenne", "kennt"],
      answer: 0,
      explanation: "*Das* ở đây thay cho thông tin “anh ấy bao nhiêu tuổi” → **weiß**.",
    },
  ],
  links: [
    { href: "/ngu-phap/menh-de-phu-nebensaetze-va-dass-ob", label: "Ngữ pháp: mệnh đề phụ với dass và ob" },
    { href: "/blog/doch-nghia-la-gi", label: "Doch nghĩa là gì? 6 cách dùng" },
  ],
};
