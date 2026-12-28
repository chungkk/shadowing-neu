import type { BlogPost } from "./types";

export const ENTSCHEIDUNG: BlogPost = {
  slug: "entscheidung-treffen-hay-sich-entscheiden",
  kind: "phan-biet",
  level: "B1",
  cover: { text: "Entscheidung treffen | sich entscheiden", emoji: "⚖️ ✅" },
  title: "Eine Entscheidung treffen hay sich entscheiden?",
  seoTitle: "Entscheidung treffen là gì? So với sich entscheiden",
  description:
    "Eine Entscheidung treffen là đưa ra quyết định, không dùng machen. So sánh với sich entscheiden für, entscheiden über, beschließen, có ví dụ và bài tập.",
  published: "2027-01-07",
  updated: "2027-01-07",
  answer:
    "**Eine Entscheidung treffen** là **đưa ra quyết định**, nhấn vào việc phải quyết. **Sich entscheiden für** là **chọn** một thứ trong nhiều thứ. *Wir müssen eine Entscheidung treffen* (Phải quyết thôi). *Ich entscheide mich für das blaue Auto* (Tớ chọn chiếc xe xanh). Không dùng *machen* ở đây.",
  sections: [
    {
      id: "khac-nhau",
      heading: "Khác nhau ở đâu?",
      blocks: [
        {
          type: "compare",
          leftTitle: "eine Entscheidung treffen",
          leftItems: ["Nói về **việc quyết**, chưa cần nói chọn gì", "Hay thêm tính từ: {akk:eine schwere Entscheidung} treffen", "Hợp với công việc, bài viết"],
          rightTitle: "sich entscheiden",
          rightItems: ["Nói về **lựa chọn**: für + Akk, gegen + Akk", "Cần mich, dich, sich…", "Hợp với mọi tình huống hằng ngày"],
        },
        {
          type: "examples",
          items: [
            { de: "Du musst nicht sofort {akk:eine Entscheidung} **treffen**.", vi: "Cậu không cần quyết định ngay đâu." },
            { de: "Ich habe mich **für** {akk:die Ausbildung} entschieden.", vi: "Tớ đã chọn học nghề." },
            { de: "Sie hat sich **gegen** {akk:den Umzug} entschieden.", vi: "Chị ấy đã quyết định không chuyển nhà." },
          ],
        },
      ],
    },
    {
      id: "chon-dong-tu",
      heading: "Bốn cách nói “quyết định”",
      blocks: [
        {
          type: "table",
          headers: ["Cách nói", "Ý chính", "Ví dụ"],
          rows: [
            ["sich entscheiden für / gegen + Akk", "chọn hoặc không chọn", "Er entscheidet sich für den Kaffee."],
            ["entscheiden über + Akk", "có quyền quyết một việc", "Die Chefin entscheidet über den Urlaub."],
            ["beschließen, … zu …", "quyết sẽ làm gì", "Wir haben beschlossen, zu heiraten."],
            ["eine Entscheidung treffen", "đưa ra quyết định", "Heute treffen wir eine Entscheidung."],
          ],
        },
        {
          type: "tip",
          variant: "note",
          title: "Eine Entscheidung fällen",
          content: "*Fällen* cùng nghĩa với *treffen* nhưng nặng và trang trọng hơn, hay gặp trong tin về toà án, chính trị.",
        },
      ],
    },
    {
      id: "chia-qua-khu",
      heading: "Chia ở hiện tại và quá khứ",
      blocks: [
        {
          type: "table",
          headers: ["Thì", "treffen", "sich entscheiden"],
          rows: [
            ["Präsens", "sie **trifft** eine Entscheidung", "sie **entscheidet** sich"],
            ["Präteritum", "sie **traf** eine Entscheidung", "sie **entschied** sich"],
            ["Perfekt", "sie hat eine Entscheidung **getroffen**", "sie hat sich **entschieden**"],
          ],
        },
        {
          type: "text",
          content: "*Entscheiden* có tiền tố không tách nên Perfekt không có *ge-*. Xem thêm bài [động từ tách và không tách](/ngu-phap/dong-tu-tach-va-khong-tach).",
        },
      ],
    },
    {
      id: "chua-quyet-duoc",
      heading: "Khi chưa quyết được",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Ich kann mich nicht entscheiden.", vi: "Tớ không chọn được." },
            { de: "Ich brauche noch etwas Bedenkzeit.", vi: "Tôi cần thêm chút thời gian suy nghĩ.", note: "Lịch sự, dùng được khi nhận lời mời làm việc" },
            { de: "Lass mich eine Nacht darüber schlafen.", vi: "Để tớ ngủ một đêm rồi tính.", note: "Người Đức cũng “ngủ một đêm” như mình" },
            { de: "Das ist deine Entscheidung.", vi: "Cái đó là do cậu quyết." },
          ],
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich muss eine Entscheidung machen.", right: "Ich muss eine Entscheidung treffen.", why: "*Entscheidung* đi với **treffen**, không dịch từ *make a decision*." },
    { wrong: "Ich entscheide für das rote Kleid.", right: "Ich entscheide mich für das rote Kleid.", why: "Chọn một thứ → **sich** entscheiden für." },
    { wrong: "Ich habe mich für ein Studium geentschieden.", right: "Ich habe mich für ein Studium entschieden.", why: "Tiền tố *ent-* không tách → không thêm **ge-**." },
  ],
  realQuery: { q: "entscheidung treffen", intro: "Để ý chữ đứng trước Entscheidung: schwere, richtige, wichtige…" },
  quiz: [
    {
      question: "Bis Freitag müssen wir eine Entscheidung ___.",
      options: ["machen", "treffen", "geben"],
      answer: 1,
      explanation: "eine Entscheidung **treffen**.",
    },
    {
      question: "Hast du ___ schon für ein Hotel entschieden?",
      options: ["dir", "sich", "dich"],
      answer: 2,
      explanation: "Ngôi du, Akkusativ → **dich**.",
    },
    {
      question: "Wir haben ___, ein Haus zu kaufen.",
      options: ["beschlossen", "getroffen", "gewählt"],
      answer: 0,
      explanation: "Quyết sẽ làm gì, có *zu* → **beschlossen**.",
    },
  ],
  links: [
    { href: "/blog/nomen-verb-verbindungen-la-gi", label: "36 cụm danh từ + động từ hay gặp" },
    { href: "/ngu-phap/dong-tu-phan-than-reflexive-verben", label: "Ngữ pháp: động từ phản thân" },
    { href: "/tra-cau?q=entscheidung%20treffen", label: "Tra câu: Entscheidung treffen trong video và podcast" },
  ],
};
