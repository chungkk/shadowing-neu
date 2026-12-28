import type { BlogPost } from "./types";

export const KEINE_AHNUNG: BlogPost = {
  slug: "keine-ahnung-nghia-la-gi",
  kind: "cum-tu",
  level: "A2",
  cover: { text: "Keine Ahnung!", emoji: "🤷" },
  title: "Keine Ahnung nghĩa là gì?",
  seoTitle: "Keine Ahnung nghĩa là gì? Cách nói “không biết”",
  description:
    "Keine Ahnung là “chịu, không biết”. Khi nào nói được, khi nào nghe cộc lốc, cách dùng Ahnung von, Ahnung haben và các câu “không biết” lịch sự hơn.",
  published: "2027-01-05",
  updated: "2027-01-05",
  answer:
    "**Keine Ahnung** nghĩa là **“chịu”, “tớ không biết”**. Đây là câu nói tắt của *Ich habe keine Ahnung*. Với bạn bè thì rất tự nhiên. Với sếp, giáo viên hay ở cơ quan, nói trống không như vậy nghe hơi cộc, nên đổi sang *Das weiß ich leider nicht*.",
  sections: [
    {
      id: "dung-the-nao",
      heading: "Dùng thế nào?",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Wo ist mein Schlüssel? – **Keine Ahnung**.", vi: "Chìa khoá của tớ đâu nhỉ? – Chịu." },
            { de: "Ich habe **keine Ahnung**, wie das funktioniert.", vi: "Tớ chẳng biết cái này chạy thế nào." },
            { de: "**Hast du eine Ahnung**, wann der Film anfängt?", vi: "Cậu có biết mấy giờ phim bắt đầu không?" },
          ],
        },
        {
          type: "text",
          content:
            "*Die Ahnung* vốn là linh cảm, cảm giác mơ hồ về điều gì đó. “Không có lấy một linh cảm” tức là không biết tí gì, mạnh hơn *Ich weiß es nicht* một chút.",
        },
        {
          type: "rule",
          title: "Khi phía sau là một câu",
          formula: "Ich habe keine Ahnung, + wo / wann / wie / ob … + động từ ở cuối",
          note: "*Ich habe keine Ahnung, wo er **wohnt**.* Trước từ hỏi có dấu phẩy.",
        },
      ],
    },
    {
      id: "ahnung-von",
      heading: "Ahnung von: rành hay mù tịt",
      blocks: [
        {
          type: "text",
          content: "Thêm **von + Dativ** thì câu nói về **kiến thức**: có hiểu biết về lĩnh vực đó hay không.",
        },
        {
          type: "examples",
          items: [
            { de: "Ich habe keine Ahnung **von** {dat:Autos}.", vi: "Tớ mù tịt về ô tô." },
            { de: "Frag Minh, der hat Ahnung **von** {dat:Computern}.", vi: "Hỏi Minh ấy, cậu ấy rành máy tính." },
            { de: "Davon habe ich keine Ahnung.", vi: "Cái đó tớ không biết gì đâu.", note: "davon = về chuyện đó" },
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Cẩn thận với du",
          content: "*Du hast doch keine Ahnung!* nghĩa là “Cậu thì biết cái gì!”. Nói về mình thì vô hại, nói về người khác là chê.",
        },
      ],
    },
    {
      id: "lich-su-hon",
      heading: "Muốn lịch sự hơn thì nói gì?",
      blocks: [
        {
          type: "table",
          headers: ["Câu", "Dùng khi", "Sắc thái"],
          rows: [
            ["Keine Ahnung.", "Bạn bè, gia đình", "Thoải mái"],
            ["Weiß ich nicht.", "Bạn bè, đồng nghiệp thân", "Bình thường"],
            ["Das weiß ich leider nicht.", "Khách hàng, người lạ, sếp", "Lịch sự"],
            ["Da bin ich überfragt.", "Đồng nghiệp, giáo viên", "Nhẹ nhàng: câu này khó quá"],
            ["Da muss ich kurz nachfragen.", "Khi đang làm việc", "Không biết nhưng sẽ hỏi giúp"],
          ],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Trong giờ thi nói",
          content: "Đừng im lặng hay nói *Keine Ahnung*. Câu *Darüber habe ich noch nie nachgedacht, aber …* (Tôi chưa nghĩ tới chuyện này, nhưng…) cho bạn thêm vài giây.",
        },
      ],
    },
    {
      id: "manh-hon",
      heading: "Nhấn mạnh: không biết một tí gì",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Ich habe **überhaupt keine** Ahnung.", vi: "Tớ hoàn toàn không biết gì." },
            { de: "Ich habe **nicht die leiseste** Ahnung.", vi: "Tớ chẳng có chút khái niệm nào.", note: "leise = khẽ. Nghĩa đen: không có cả linh cảm khẽ nhất" },
            { de: "Null Ahnung!", vi: "Mù tịt!", note: "Kiểu nói của người trẻ" },
          ],
        },
        {
          type: "text",
          content:
            "Bạn cũng sẽ nghe người trẻ chêm *keine Ahnung* giữa câu, như ta nói “kiểu như là”: *Wir waren, keine Ahnung, drei Stunden da.* Lúc đó họ chỉ đang ước chừng, không phải không biết.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich habe nicht Ahnung.", right: "Ich habe keine Ahnung.", why: "*Ahnung* là danh từ nên phủ định bằng **keine**." },
    { wrong: "Ich weiß keine Ahnung.", right: "Ich habe keine Ahnung.", why: "Cụm này đi với **haben**. Dùng *wissen* thì nói *Ich weiß es nicht*." },
    { wrong: "Ich habe keine Ahnung über Autos.", right: "Ich habe keine Ahnung von Autos.", why: "*Ahnung* đi với **von + Dativ**." },
  ],
  realQuery: { q: "keine ahnung", intro: "Nghe giọng người nói: chịu thật, chê ai đó, hay chỉ chêm vào cho có?" },
  quiz: [
    {
      question: "Ich habe keine Ahnung ___ Fußball.",
      options: ["über", "von", "für"],
      answer: 1,
      explanation: "Mù tịt về một lĩnh vực: keine Ahnung **von** + Dativ.",
    },
    {
      question: "Ich habe keine Ahnung, wo ___.",
      options: ["er wohnt", "wohnt er", "er wohnen"],
      answer: 0,
      explanation: "Câu phụ → động từ đứng **cuối**.",
    },
    {
      question: "Khách hỏi một điều bạn không biết. Câu nào hợp nhất?",
      options: ["Null Ahnung!", "Keine Ahnung.", "Das weiß ich leider nicht."],
      answer: 2,
      explanation: "*Leider* làm câu lịch sự, hợp với người lạ và khách hàng.",
    },
  ],
  links: [
    { href: "/blog/phan-biet-kennen-va-wissen", label: "Kennen và wissen khác nhau thế nào?" },
    { href: "/blog/nomen-verb-verbindungen-la-gi", label: "36 cụm danh từ + động từ hay gặp" },
    { href: "/ngu-phap/mao-tu-phu-dinh-kein-va-nullartikel", label: "Ngữ pháp: mạo từ phủ định kein" },
  ],
};
