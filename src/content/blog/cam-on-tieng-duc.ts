import type { BlogPost } from "./types";

export const CAM_ON: BlogPost = {
  slug: "cam-on-tieng-duc",
  kind: "tinh-huong",
  level: "A1",
  cover: { text: "Danke schön!", emoji: "🙏" },
  title: "Cảm ơn tiếng Đức nói thế nào cho đúng lúc?",
  seoTitle: "Cảm ơn tiếng Đức: cách nói, cách đọc và cách đáp lại",
  description:
    "Danke, Danke schön, Vielen Dank khác nhau ra sao? Cách đọc kèm nút nghe, cách cảm ơn vì một việc cụ thể, cách đáp lại, và lúc nói Danke lại bị hiểu là “không”.",
  published: "2026-12-28",
  updated: "2026-12-28",
  answer:
    "Cảm ơn tiếng Đức là **Danke**. Trang trọng hơn một chút là **Danke schön** hoặc **Vielen Dank**. Cảm ơn vì điều gì thì thêm *für*: *Danke für deine Hilfe!* (Cảm ơn cậu đã giúp!). Người kia thường đáp *Bitte!* hoặc *Gern!*",
  sections: [
    {
      id: "cac-cau",
      heading: "Từ câu ngắn đến câu trang trọng",
      blocks: [
        {
          type: "table",
          headers: ["Câu", "Dùng khi nào"],
          rows: [
            ["**Danke!**", "Mọi lúc: người ta giữ cửa, đưa đồ, trả tiền thừa."],
            ["**Danke schön! / Danke sehr!**", "Lịch sự hơn, với ai cũng được."],
            ["**Vielen Dank!**", "Người ta thật sự giúp mình. Hợp cả khi viết email."],
            ["**Herzlichen Dank!**", "Ấm áp, hay viết trong thiệp."],
            ["**Tausend Dank!**", "Thân mật: “cảm ơn cậu nghìn lần”."],
            ["**Ich danke Ihnen.**", "Trang trọng, sau buổi hẹn hoặc cuộc họp."],
          ],
        },
      ],
    },
    {
      id: "cach-doc",
      heading: "Đọc thế nào?",
      blocks: [
        {
          type: "text",
          content: "Bấm nút nghe rồi nói theo. Cách viết bằng âm tiếng Việt chỉ gần giống, đừng dựa hẳn vào nó.",
        },
        {
          type: "examples",
          items: [
            { de: "**Danke**!", vi: "Cảm ơn!", note: "Gần như “đang-kờ”, nhấn ở đang, kờ đọc lướt" },
            { de: "**Danke schön**!", vi: "Cảm ơn nhiều!", note: "Chữ ö: giữ lưỡi như đọc “ê”, chu tròn môi" },
            { de: "**Vielen Dank**!", vi: "Cảm ơn rất nhiều!", note: "V đọc là ph: “phi-lần”. Âm k cuối bật nhẹ" },
          ],
        },
        {
          type: "tip",
          variant: "note",
          title: "Đừng bỏ âm cuối",
          content: "Nhiều người Việt nuốt mất âm *k* trong *Dank*. Bật nhẹ nó ra là nghe rõ hơn hẳn.",
        },
      ],
    },
    {
      id: "cam-on-vi",
      heading: "Cảm ơn vì một việc cụ thể",
      blocks: [
        {
          type: "rule",
          title: "Công thức",
          formula: "Danke für + {akk:danh từ}  ·  Danke, dass + câu",
          note: "Sau *für* luôn là Akkusativ. Sau *dass* động từ đứng cuối câu.",
        },
        {
          type: "examples",
          items: [
            { de: "Danke **für** {akk:deine Hilfe}!", vi: "Cảm ơn cậu đã giúp!" },
            { de: "Vielen Dank **für** {akk:den schönen Abend}.", vi: "Cảm ơn vì buổi tối thật vui." },
            { de: "Danke, **dass** du gekommen bist.", vi: "Cảm ơn cậu đã đến." },
            { de: "Vielen Dank **für** {akk:Ihre Nachricht}.", vi: "Cảm ơn tin nhắn của anh/chị.", note: "Câu mở đầu email rất hay gặp" },
          ],
        },
      ],
    },
    {
      id: "dap-lai",
      heading: "Người ta cảm ơn mình thì đáp gì?",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Bitte**! / **Bitte schön**!", vi: "Không có gì!", note: "Dùng được với mọi người" },
            { de: "**Gern**! / **Gern geschehen**!", vi: "Tớ rất sẵn lòng!" },
            { de: "**Kein Problem**!", vi: "Có gì đâu!", note: "Thân mật" },
            { de: "Ich danke **dir**!", vi: "Tớ mới phải cảm ơn cậu!", note: "Nhấn vào dir" },
          ],
        },
        {
          type: "text",
          content: "Ở miền Bắc nước Đức bạn sẽ còn nghe *Da nicht für!* Nghe lạ tai nhưng cũng chỉ là “có gì đâu mà cảm ơn”.",
        },
      ],
    },
    {
      id: "danke-la-khong",
      heading: "Khi Danke nghĩa là “không”",
      blocks: [
        {
          type: "tip",
          variant: "warning",
          title: "Được mời mà chỉ nói Danke là dễ mất phần",
          content: "Người ta hỏi *Möchten Sie noch Kaffee?* mà bạn chỉ đáp *Danke*, họ thường hiểu là bạn từ chối. Hãy nói rõ có hay không.",
        },
        {
          type: "examples",
          items: [
            { de: "Möchten Sie noch Kaffee? – **Ja, gern**!", vi: "Anh/chị uống thêm cà phê không? – Vâng, cho tôi xin!" },
            { de: "Möchten Sie noch Kaffee? – **Nein, danke**.", vi: "Anh/chị uống thêm cà phê không? – Thôi, cảm ơn." },
          ],
        },
        {
          type: "text",
          content:
            "Ở quán ăn cũng vậy: đưa tờ tiền rồi nói *Danke* thì người phục vụ có thể hiểu là bạn cho luôn phần thừa. Muốn cho tiền boa thì nói *Stimmt so!* Muốn nhận lại tiền thừa thì cứ chờ, nhận xong hãy cảm ơn.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Viele Dank!", right: "Vielen Dank!", why: "Câu đầy đủ là *Ich sage vielen Dank*. *Dank* giống đực, Akkusativ → **vielen**." },
    { wrong: "Ich danke dich.", right: "Ich danke dir.", why: "**danken** luôn đi với Dativ. Xem thêm bài [cách 3 Dativ](/ngu-phap/cach-3-dativ)." },
    { wrong: "Danke für dein Hilfe.", right: "Danke für deine Hilfe.", why: "*die Hilfe* là giống cái → **deine**." },
  ],
  realQuery: { q: "danke für", intro: "Người Đức cảm ơn nhau vì những gì? Nghe phần đứng sau danke für:" },
  quiz: [
    {
      question: "„Möchten Sie noch ein Stück Kuchen?“ Bạn muốn ăn thêm. Bạn nói:",
      options: ["Danke.", "Ja, gern!", "Bitte schön."],
      answer: 1,
      explanation: "Chỉ nói *Danke* dễ bị hiểu là từ chối.",
    },
    {
      question: "Vielen Dank für ___ Hilfe, Frau Schneider!",
      options: ["Ihre", "Ihr", "Ihnen"],
      answer: 0,
      explanation: "*die Hilfe*, Akkusativ, gọi bằng Sie → **Ihre**.",
    },
    {
      question: "„Vielen Dank!“ Câu đáp nào hợp?",
      options: ["Bitte sehr, danke.", "Nein, danke.", "Gern geschehen!"],
      answer: 2,
      explanation: "**Gern geschehen** = tôi rất sẵn lòng.",
    },
  ],
  links: [
    { href: "/blog/chuc-mung-nam-moi-tieng-duc", label: "Chúc mừng năm mới tiếng Đức nói thế nào?" },
    { href: "/ngu-phap/cach-3-dativ", label: "Ngữ pháp: cách 3 Dativ" },
    { href: "/tra-cau?q=vielen%20dank", label: "Tra câu: vielen Dank trong video và podcast" },
  ],
};
