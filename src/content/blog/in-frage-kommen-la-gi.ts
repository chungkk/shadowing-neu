import type { BlogPost } from "./types";

export const IN_FRAGE: BlogPost = {
  slug: "in-frage-kommen-la-gi",
  kind: "cum-tu",
  level: "B1",
  cover: { text: "in Frage kommen", emoji: "❓" },
  title: "In Frage kommen là gì? Và “Das kommt nicht in Frage!”",
  seoTitle: "In Frage kommen là gì? Kommt nicht in Frage",
  description:
    "In Frage kommen là có thể tính tới, phù hợp. Kommt nicht in Frage là “không đời nào”. Cách dùng, phân biệt với in Frage stellen, viết liền hay rời.",
  published: "2027-01-08",
  updated: "2027-01-08",
  answer:
    "**In Frage kommen** nghĩa là **có thể tính tới, phù hợp để chọn**: *Welcher Tag kommt für dich in Frage?* (Hôm nào thì hợp với cậu?). Câu phủ định **Das kommt nicht in Frage!** mạnh hơn nhiều: **“Không đời nào!”, “Miễn bàn!”**. Viết *in Frage* hay *infrage* đều đúng.",
  sections: [
    {
      id: "phu-hop",
      heading: "Có thể tính tới",
      blocks: [
        {
          type: "rule",
          title: "Mẫu câu",
          formula: "etwas / jemand + kommt + für + Akk + in Frage",
          note: "Chủ ngữ là **thứ được cân nhắc**. Người cân nhắc đứng sau *für*: {akk:für mich}, {akk:für uns}.",
        },
        {
          type: "examples",
          items: [
            { de: "Welche Berufe kommen **für** {akk:dich} in Frage?", vi: "Cậu thấy những nghề nào hợp với mình?" },
            { de: "Für die Stelle kommen drei Bewerber in Frage.", vi: "Có ba ứng viên phù hợp với vị trí này." },
            { de: "Eine Wohnung ohne Balkon kommt für uns nicht in Frage.", vi: "Nhà không có ban công thì chúng tớ không tính." },
          ],
        },
      ],
    },
    {
      id: "khong-doi-nao",
      heading: "Kommt nicht in Frage: không đời nào",
      blocks: [
        {
          type: "text",
          content: "Đứng một mình, câu này là lời từ chối dứt khoát. Bố mẹ hay dùng với con, bạn bè dùng khi tranh nhau trả tiền.",
        },
        {
          type: "examples",
          items: [
            { de: "Mama, darf ich bis Mitternacht wegbleiben? – **Kommt nicht in Frage!**", vi: "Mẹ ơi, con đi chơi đến nửa đêm nhé? – Không đời nào!" },
            { de: "Ich zahle. – **Kommt gar nicht in Frage**, du bist mein Gast!", vi: "Để tớ trả. – Miễn bàn, cậu là khách của tớ!", note: "gar nicht: nhấn thêm. Ở đây là thân thiện" },
          ],
        },
        {
          type: "table",
          caption: "Từ chối, xếp từ nhẹ đến mạnh",
          headers: ["Câu", "Nghĩa"],
          rows: [
            ["Das passt mir leider nicht so gut.", "Tiếc là không tiện cho tôi lắm."],
            ["Lieber nicht.", "Thôi thì hơn."],
            ["Auf keinen Fall!", "Nhất định không!"],
            ["Das kommt nicht in Frage!", "Không đời nào, miễn bàn!"],
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Đừng dùng với sếp hay khách",
          content: "Câu này đóng luôn cửa thương lượng. Trong công việc, hãy nói *Das ist leider nicht möglich*.",
        },
      ],
    },
    {
      id: "in-frage-stellen",
      heading: "In Frage stellen lại là chuyện khác",
      blocks: [
        {
          type: "compare",
          leftTitle: "in Frage kommen",
          leftItems: ["**có thể chọn**, phù hợp", "Der Termin **kommt** in Frage.", "Ngày hẹn đó được đấy."],
          rightTitle: "etwas in Frage stellen",
          rightItems: ["**nghi ngờ**, đặt lại vấn đề", "Er **stellt** {akk:den Termin} in Frage.", "Anh ấy thấy ngày hẹn đó không ổn."],
        },
        {
          type: "examples",
          items: [
            { de: "Ich stelle nicht deine Ehrlichkeit in Frage, sondern den Plan.", vi: "Tớ không nghi ngờ sự thật thà của cậu, tớ nghi ngờ kế hoạch." },
            { de: "**Ohne Frage**, das war sein bestes Spiel.", vi: "Khỏi phải bàn, đó là trận hay nhất của cậu ấy.", note: "ohne Frage = chắc chắn" },
          ],
        },
      ],
    },
    {
      id: "in-frage-hay-infrage",
      heading: "In Frage hay infrage?",
      blocks: [
        {
          type: "text",
          content:
            "Cả hai đều đúng chính tả: *Das kommt **in Frage*** và *Das kommt **infrage***. Viết rời thì *Frage* viết hoa, viết liền thì viết thường cả chữ. Trong một bài, bạn chọn một kiểu và giữ đến hết.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich komme nicht in Frage, am Sonntag zu arbeiten.", right: "Am Sonntag zu arbeiten kommt für mich nicht in Frage.", why: "Chủ ngữ là **việc** được cân nhắc, người đứng sau **für**." },
    { wrong: "Das kommt keine Frage.", right: "Das kommt nicht in Frage.", why: "Cụm có giới từ *in* → phủ định bằng **nicht**. Còn *Keine Frage!* là câu khác: “Tất nhiên rồi!”." },
    { wrong: "Das kommt in frage.", right: "Das kommt in Frage.", why: "Viết rời thì *Frage* phải **viết hoa**." },
  ],
  realQuery: { q: "in frage", intro: "Nghe động từ đi cùng: kommen (tính tới được) hay stellen (nghi ngờ)?" },
  quiz: [
    {
      question: "Ein Hund kommt ___ uns nicht in Frage, wir sind nie zu Hause.",
      options: ["für", "mit", "von"],
      answer: 0,
      explanation: "Người cân nhắc đứng sau **für** + Akkusativ.",
    },
    {
      question: "Immer mehr Leute ___ diese Regel in Frage.",
      options: ["kommen", "machen", "stellen"],
      answer: 2,
      explanation: "Nghi ngờ một quy định → in Frage **stellen**.",
    },
    {
      question: "„Kommt nicht in Frage!“ nghĩa là gì?",
      options: ["Đừng hỏi nữa!", "Không đời nào!", "Không thành vấn đề!"],
      answer: 1,
      explanation: "Đây là lời từ chối dứt khoát, không liên quan đến chuyện hỏi.",
    },
  ],
  links: [
    { href: "/blog/nomen-verb-verbindungen-la-gi", label: "36 cụm danh từ + động từ hay gặp" },
    { href: "/blog/das-ist-mir-wurst-nghia-la-gi", label: "Das ist mir wurst nghĩa là gì?" },
    { href: "/tra-cau?q=in%20frage", label: "Tra câu: in Frage trong video và podcast" },
  ],
};
