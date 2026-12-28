import type { BlogPost } from "./types";

export const BESCHEID: BlogPost = {
  slug: "bescheid-sagen-la-gi",
  kind: "cum-tu",
  level: "B1",
  cover: { text: "Bescheid sagen", emoji: "📣" },
  title: "Bescheid sagen, Bescheid geben, Bescheid wissen là gì?",
  seoTitle: "Bescheid sagen là gì? So với Bescheid geben, wissen",
  description:
    "Bescheid sagen và Bescheid geben là báo cho ai biết, Bescheid wissen là đã nắm được tin. Cách dùng, mẫu tin nhắn, email và Bescheid trong thư cơ quan.",
  published: "2027-01-06",
  updated: "2027-01-06",
  answer:
    "**Bescheid sagen** và **Bescheid geben** đều là **báo cho ai biết**: *Sag mir Bescheid!* (Báo tớ nhé!). *Geben* nghe trang trọng hơn, hợp với email. **Bescheid wissen** là **đã biết, đã nắm được**: *Ich weiß Bescheid*. Người được báo luôn ở **Dativ**.",
  sections: [
    {
      id: "ba-cum",
      heading: "Ba cụm, hai phía của một tin",
      blocks: [
        {
          type: "table",
          headers: ["Cụm", "Nghĩa", "Dùng nhiều ở"],
          rows: [
            ["jemandem Bescheid **sagen**", "báo cho ai", "Nói chuyện, nhắn tin"],
            ["jemandem Bescheid **geben**", "báo cho ai", "Email, công việc; nói chuyện cũng được"],
            ["Bescheid **wissen** (über + Akk)", "đã biết, nắm rõ", "Mọi nơi"],
          ],
        },
        {
          type: "examples",
          items: [
            { de: "Sag {dat:mir} Bescheid, wenn du zu Hause bist.", vi: "Về đến nhà thì báo tớ nhé." },
            { de: "Können Sie {dat:mir} bis Montag Bescheid geben?", vi: "Anh/chị báo tôi trước thứ Hai được không?" },
            { de: "Danke, jetzt weiß ich Bescheid.", vi: "Cảm ơn, giờ thì tôi nắm được rồi." },
          ],
        },
      ],
    },
    {
      id: "mau-cau",
      heading: "Mẫu câu dùng được ngay",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Ich sage dir **rechtzeitig** Bescheid.", vi: "Tớ sẽ báo cậu kịp lúc." },
            { de: "Ich kann heute nicht kommen. Sagst du den anderen Bescheid?", vi: "Hôm nay tớ không đến được. Cậu báo mọi người giúp tớ nhé?" },
            { de: "Bitte geben Sie mir **kurz** Bescheid, ob der Termin passt.", vi: "Anh/chị báo tôi một câu xem lịch hẹn có hợp không nhé.", note: "kurz = ngắn gọn, làm lời nhờ nhẹ đi" },
            { de: "Warum hat mir niemand Bescheid gesagt?", vi: "Sao không ai báo tớ cả?" },
            { de: "Wissen Ihre Kollegen **über** {akk:den neuen Plan} Bescheid?", vi: "Đồng nghiệp của anh/chị đã biết về kế hoạch mới chưa?" },
          ],
        },
        {
          type: "rule",
          title: "Báo xem “có … không”",
          formula: "Bescheid sagen / geben, + ob … + động từ ở cuối",
          note: "Có hoặc không → **ob**. Khi việc xảy ra thì báo → **wenn** hoặc **sobald**: *Sag Bescheid, **sobald** du fertig bist.*",
        },
      ],
    },
    {
      id: "der-bescheid",
      heading: "Der Bescheid trong thư cơ quan",
      blocks: [
        {
          type: "text",
          content:
            "Khi đứng riêng và có mạo từ, **der Bescheid** là **văn bản quyết định** của cơ quan nhà nước. Thấy chữ này trên thư thì nên đọc kỹ, vì thường có hạn khiếu nại.",
        },
        {
          type: "list",
          items: [
            "**der Steuerbescheid**: quyết định thuế, cho biết bạn được hoàn hay phải nộp thêm",
            "**der Bewilligungsbescheid**: quyết định chấp thuận, ví dụ được nhận trợ cấp",
            "**der Ablehnungsbescheid**: quyết định từ chối",
          ],
        },
        {
          type: "examples",
          items: [{ de: "Ich warte noch auf {akk:den Bescheid} vom Finanzamt.", vi: "Tôi vẫn đang chờ quyết định của sở thuế." }],
        },
      ],
    },
    {
      id: "nghia-mang",
      heading: "Một nghĩa khác: nói cho một trận",
      blocks: [
        {
          type: "text",
          content:
            "Với giọng bực, *jemandem Bescheid sagen* còn là **nói thẳng cho ai một trận**: *Dem habe ich aber Bescheid gesagt!* (Tớ đã nói cho hắn một trận!). Nghe giọng và chữ *aber* là đoán được.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Sag mich Bescheid!", right: "Sag mir Bescheid!", why: "Người được báo ở **Dativ**: mir, dir, ihm, ihr…" },
    { wrong: "Er hat mir keinen Bescheid gesagt.", right: "Er hat mir nicht Bescheid gesagt.", why: "Trong cụm này *Bescheid* không có mạo từ, phủ định bằng **nicht**." },
    { wrong: "Sag mir bescheid.", right: "Sag mir Bescheid.", why: "*Bescheid* là danh từ, luôn **viết hoa**. Người Đức cũng hay viết sai chỗ này." },
  ],
  realQuery: { q: "bescheid", intro: "Nghe câu thật và đoán: đang nhờ báo tin, hay khoe là mình đã biết?" },
  quiz: [
    {
      question: "Kannst du ___ Bescheid sagen, wenn das Paket da ist?",
      options: ["mich", "mein", "mir"],
      answer: 2,
      explanation: "Báo **cho ai** → Dativ: **mir**.",
    },
    {
      question: "Du musst es mir nicht erklären, ich ___ schon Bescheid.",
      options: ["weiß", "sage", "gebe"],
      answer: 0,
      explanation: "Đã nắm được rồi → Bescheid **wissen**.",
    },
    {
      question: "Bitte geben Sie mir Bescheid, ___ Sie am Dienstag Zeit haben.",
      options: ["dass", "ob", "was"],
      answer: 1,
      explanation: "Chưa rõ có hay không → **ob**.",
    },
  ],
  links: [
    { href: "/blog/nomen-verb-verbindungen-la-gi", label: "36 cụm danh từ + động từ hay gặp" },
    { href: "/ngu-phap/cach-3-dativ", label: "Ngữ pháp: cách 3 – Dativ" },
    { href: "/tra-cau?q=bescheid", label: "Tra câu: Bescheid trong video và podcast" },
  ],
};
