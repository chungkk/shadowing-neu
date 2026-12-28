import type { BlogPost } from "./types";

export const ZUR_VERFUEGUNG: BlogPost = {
  slug: "zur-verfuegung-stehen-hay-stellen",
  kind: "phan-biet",
  level: "B1",
  cover: { text: "zur Verfügung stehen | zur Verfügung stellen", emoji: "🛎️ 📦" },
  title: "Zur Verfügung stehen hay zur Verfügung stellen?",
  seoTitle: "Zur Verfügung stellen là gì? Khác stehen ra sao",
  description:
    "Zur Verfügung stehen là có sẵn để dùng, zur Verfügung stellen là đưa cho ai dùng. Mẹo nhớ, câu kết email công việc, cách nói ngắn hơn và bài tập.",
  published: "2027-01-09",
  updated: "2027-01-09",
  answer:
    "**Zur Verfügung stehen** là **có sẵn để dùng**: *Der Drucker steht allen zur Verfügung* (Máy in ai cũng dùng được). **Zur Verfügung stellen** là **đưa ra cho người khác dùng**: *Die Firma stellt mir ein Handy zur Verfügung* (Công ty cấp cho tôi điện thoại). Người dùng luôn ở **Dativ**.",
  sections: [
    {
      id: "stehen-stellen",
      heading: "Mẹo nhớ: stehen là trạng thái, stellen là hành động",
      blocks: [
        {
          type: "compare",
          leftTitle: "stehen: đã có sẵn",
          leftItems: ["Đồ vật làm chủ ngữ", "{nom:Der Raum} **steht** {dat:uns} zur Verfügung.", "Quá khứ: hat … zur Verfügung **gestanden**"],
          rightTitle: "stellen: ai đó đưa ra",
          rightItems: ["Người, tổ chức làm chủ ngữ", "{nom:Die Schule} **stellt** {dat:uns} {akk:den Raum} zur Verfügung.", "Quá khứ: hat … zur Verfügung **gestellt**"],
        },
        {
          type: "text",
          content:
            "Giống hệt lọ hoa trên bàn: bạn *stellst* nó lên bàn, sau đó nó *steht* ở đó. Công ty *stellt* máy tính cho bạn, từ lúc đó máy *steht* cho bạn dùng.",
        },
      ],
    },
    {
      id: "vi-du",
      heading: "Gặp ở đâu trong đời sống?",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "In der Küche **steht** {dat:den Mitarbeitern} kostenloser Kaffee zur Verfügung.", vi: "Trong bếp có cà phê miễn phí cho nhân viên." },
            { de: "Der Vermieter **stellt** {dat:uns} einen Parkplatz zur Verfügung.", vi: "Chủ nhà cho chúng tôi một chỗ đỗ xe." },
            { de: "Wie viel Geld **steht** {dat:Ihnen} im Monat zur Verfügung?", vi: "Mỗi tháng anh/chị có bao nhiêu tiền để chi tiêu?", note: "Hay gặp khi thuê nhà, làm hồ sơ" },
            { de: "Der Aufzug **steht** heute leider nicht zur Verfügung.", vi: "Rất tiếc hôm nay thang máy không dùng được." },
          ],
        },
      ],
    },
    {
      id: "email",
      heading: "Câu kết email công việc",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Für Fragen **stehe ich Ihnen gerne zur Verfügung**.", vi: "Nếu có câu hỏi, tôi luôn sẵn sàng trả lời." },
            { de: "Für ein persönliches Gespräch stehe ich Ihnen jederzeit zur Verfügung.", vi: "Tôi sẵn sàng gặp trao đổi trực tiếp bất cứ lúc nào.", note: "Hợp với thư xin việc" },
          ],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Muốn bớt trang trọng",
          content: "Với đồng nghiệp quen, viết *Melde dich gern, wenn du Fragen hast* là đủ, nghe gần gũi hơn hẳn.",
        },
      ],
    },
    {
      id: "noi-ngan",
      heading: "Khi nói chuyện thì nói ngắn thôi",
      blocks: [
        {
          type: "table",
          headers: ["Trong thư, thông báo", "Khi nói"],
          rows: [
            ["Mir steht ein Auto zur Verfügung.", "Ich **habe** ein Auto."],
            ["Er stellt uns sein Auto zur Verfügung.", "Er **leiht** uns sein Auto. / Er **gibt** uns sein Auto."],
            ["Der Raum steht nicht zur Verfügung.", "Der Raum ist **nicht frei**."],
            ["Die Unterlagen stehen online zur Verfügung.", "Die Unterlagen **gibt es** online."],
          ],
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Die Firma steht mir einen Laptop zur Verfügung.", right: "Die Firma stellt mir einen Laptop zur Verfügung.", why: "Công ty **đưa** máy cho dùng → **stellen**." },
    { wrong: "Ich stehe Sie gerne zur Verfügung.", right: "Ich stehe Ihnen gerne zur Verfügung.", why: "Người dùng ở **Dativ**: Ihnen." },
    { wrong: "Der Raum steht für Verfügung.", right: "Der Raum steht zur Verfügung.", why: "Cụm cố định là **zur** (= zu der) Verfügung." },
  ],
  realQuery: { q: "zur verfügung", intro: "Nghe xem đi với steht hay stellt, rồi tự tìm người được dùng ở Dativ." },
  quiz: [
    {
      question: "Die Stadt ___ den Familien einen Garten zur Verfügung.",
      options: ["steht", "stellt", "gibt"],
      answer: 1,
      explanation: "Thành phố đưa ra cho dùng, có Akkusativ *einen Garten* → **stellt**.",
    },
    {
      question: "Der Computer steht ___ ab morgen zur Verfügung.",
      options: ["dir", "dich", "du"],
      answer: 0,
      explanation: "Người dùng ở Dativ → **dir**.",
    },
    {
      question: "Man hat uns ein Zimmer zur Verfügung ___.",
      options: ["gestanden", "stellen", "gestellt"],
      answer: 2,
      explanation: "*Man* là người đưa ra → stellen → **gestellt**.",
    },
  ],
  links: [
    { href: "/blog/nomen-verb-verbindungen-la-gi", label: "36 cụm danh từ + động từ hay gặp" },
    { href: "/ngu-phap/cach-3-dativ", label: "Ngữ pháp: cách 3 – Dativ" },
    { href: "/tra-cau?q=zur%20verf%C3%BCgung", label: "Tra câu: zur Verfügung trong video và podcast" },
  ],
};
