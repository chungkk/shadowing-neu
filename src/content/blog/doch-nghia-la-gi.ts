import type { BlogPost } from "./types";

export const DOCH: BlogPost = {
  slug: "doch-nghia-la-gi",
  kind: "tu-nho",
  level: "A2",
  cover: { text: "Doch!", emoji: "☝️" },
  title: "Doch nghĩa là gì? 6 cách dùng hay gặp",
  seoTitle: "Doch nghĩa là gì? 6 cách dùng hay gặp kèm ví dụ",
  description:
    "Doch trong tiếng Đức có khi là “có chứ”, có khi là “mà”, “đi”, “rốt cuộc vẫn” hoặc “nhưng”. Xem 6 cách dùng, mẹo nhận ra từng nghĩa và câu trong video thật.",
  published: "2026-12-27",
  updated: "2026-12-27",
  answer:
    "**Doch** không có một nghĩa cố định. Hay gặp nhất là **“có chứ!”** khi bạn cãi lại một câu phủ định: *Kommst du nicht mit? – Doch!* (Cậu không đi cùng à? – Có chứ!). Nằm giữa câu, nó thường giống chữ **“mà”** hoặc **“đi”** của tiếng Việt: *Das weißt du doch!* (Cậu biết mà!), *Setz dich doch!* (Ngồi xuống đi!).",
  sections: [
    {
      id: "co-chu",
      heading: "1. “Có chứ!”: cãi lại câu phủ định",
      blocks: [
        {
          type: "text",
          content:
            "Khi ai đó hỏi hoặc nói một câu phủ định (có *nicht, kein, nie, nichts, niemand*), mà sự thật thì ngược lại, bạn đáp **doch**. Tiếng Đức có hẳn một từ riêng cho việc này, nên *ja* ở đây nghe rất mơ hồ.",
        },
        {
          type: "table",
          caption: "Trả lời câu hỏi “Hast du keinen Hunger?” (Cậu không đói à?)",
          headers: ["Bạn đáp", "Nghĩa là"],
          rows: [
            ["**Doch!**", "Có chứ, tớ đói."],
            ["**Nein.**", "Ừ, tớ không đói."],
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Ngược với thói quen tiếng Việt",
          content:
            "Người Việt hay đáp “Ừ, tớ không đói”, tức là “ừ” với cả câu phủ định. Tiếng Đức thì đáp **Nein**, vì họ trả lời theo sự thật (không đói), không theo câu hỏi.",
        },
        {
          type: "examples",
          items: [
            { de: "Du hast mich nicht angerufen. – **Doch**, zweimal sogar!", vi: "Cậu có gọi cho tớ đâu. – Có chứ, tận hai lần!" },
            { de: "Magst du keinen Kaffee? – **Doch**, aber nicht so spät.", vi: "Cậu không thích cà phê à? – Có chứ, nhưng không uống muộn thế này." },
          ],
        },
      ],
    },
    {
      id: "ma",
      heading: "2. “Mà, đấy thôi”: nhắc điều người kia đã biết",
      blocks: [
        {
          type: "text",
          content:
            "Ở đây *doch* đọc lướt, không nhấn. Người nói ngầm bảo: chuyện này cậu biết rồi. Tuỳ giọng, câu có thể là nhắc nhẹ, thanh minh hoặc trách.",
        },
        {
          type: "examples",
          items: [
            { de: "Das habe ich dir **doch** gestern gesagt.", vi: "Hôm qua tớ nói với cậu rồi mà." },
            { de: "Heute ist **doch** Sonntag, da haben die Läden zu.", vi: "Hôm nay Chủ nhật mà, cửa hàng đóng hết." },
            { de: "Das ist **doch** unglaublich!", vi: "Thật không tin nổi!", note: "Cũng *doch* đọc lướt, thêm ý ngạc nhiên hoặc bực." },
          ],
        },
      ],
    },
    {
      id: "di",
      heading: "3. “Đi”: mời hoặc khuyên cho thân thiện",
      blocks: [
        {
          type: "text",
          content:
            "Câu mệnh lệnh trơ trọi như *Setz dich!* nghe như ra lệnh. Thêm *doch* và nói giọng nhẹ nhàng thì thành lời mời. Người Đức còn hay ghép thành **doch mal** cho nhẹ hơn nữa. Nhưng nói gắt thì *doch* lại thành sốt ruột: *Hör **doch** auf!* (Thôi đi!)",
        },
        {
          type: "examples",
          items: [
            { de: "Setzen Sie sich **doch**!", vi: "Mời anh/chị ngồi!" },
            { de: "Frag **doch mal** deine Kollegin.", vi: "Thử hỏi chị đồng nghiệp của cậu xem." },
          ],
        },
      ],
    },
    {
      id: "rot-cuoc-van",
      heading: "4. “Rốt cuộc vẫn”: kết quả khác dự tính",
      blocks: [
        {
          type: "text",
          content:
            "Lần này *doch* được **nhấn giọng**. Việc xảy ra trái với điều người ta nghĩ hoặc đã định. Cụm **doch noch** nghĩa là cuối cùng cũng kịp, cũng được.",
        },
        {
          type: "examples",
          items: [
            { de: "Ich wollte zu Hause bleiben, aber dann bin ich **doch** mitgegangen.", vi: "Tớ định ở nhà, nhưng rồi cuối cùng vẫn đi cùng." },
            { de: "Wir haben den Zug **doch noch** bekommen.", vi: "Cuối cùng bọn tớ vẫn kịp chuyến tàu." },
          ],
        },
      ],
    },
    {
      id: "nhung",
      heading: "5. “Nhưng”: nối hai câu",
      blocks: [
        {
          type: "text",
          content:
            "Ở nghĩa này *doch* giống *aber*, gặp nhiều trong báo và truyện hơn là khi nói chuyện. Sau nó thường là chủ ngữ rồi đến động từ. Trong văn viết bạn cũng sẽ gặp kiểu đảo động từ lên trước (*doch war mein Akku leer*), cả hai đều đúng.",
        },
        {
          type: "examples",
          items: [{ de: "Ich wollte dich anrufen, **doch** mein Akku war leer.", vi: "Tớ định gọi cho cậu, nhưng điện thoại hết pin." }],
        },
      ],
    },
    {
      id: "phai-khong",
      heading: "6. “…đúng không?”: hỏi để chắc chắn",
      blocks: [
        {
          type: "text",
          content: "Câu có dạng câu kể, thường thêm *oder?* ở cuối. Người nói gần như chắc rồi, chỉ muốn nghe bạn xác nhận. *Doch* cùng nhóm với *ja, mal, eben*, xem thêm bài [tiểu từ tình thái](/ngu-phap/tieu-tu-va-tieu-tu-tinh-thai-modalpartikel).",
        },
        {
          type: "examples",
          items: [{ de: "Du kommst **doch** morgen, oder?", vi: "Mai cậu đến mà, đúng không?" }],
        },
      ],
    },
    {
      id: "nhan-ra",
      heading: "Làm sao biết doch đang mang nghĩa nào?",
      blocks: [
        {
          type: "table",
          headers: ["Bạn thấy", "Nghĩa"],
          rows: [
            ["Đứng một mình, sau câu có *nicht / kein*", "Có chứ!"],
            ["Giữa câu mệnh lệnh", "đi, thử… xem"],
            ["Giữa câu kể, đọc lướt", "mà, đấy thôi"],
            ["Giữa câu kể, nhấn giọng", "rốt cuộc vẫn"],
            ["Sau dấu phẩy, nối hai câu", "nhưng"],
            ["Câu kể có dấu hỏi, hay kèm *oder?*", "…mà, đúng không?"],
          ],
        },
      ],
    },
  ],
  mistakes: [
    {
      wrong: "Hast du keine Zeit? – Ja, ich habe Zeit.",
      right: "Hast du keine Zeit? – Doch, ich habe Zeit.",
      why: "Câu hỏi có *keine* mà bạn muốn nói “có” thì đáp **doch**, không đáp *ja*.",
    },
    {
      wrong: "Kommst du nicht mit? – Ja, ich komme nicht mit.",
      right: "Kommst du nicht mit? – Nein, ich komme nicht mit.",
      why: "Bạn đồng ý với câu phủ định thì đáp **nein**. Chữ “ừ” của tiếng Việt ở đây không dịch thành *ja* được.",
    },
  ],
  realQuery: { q: "doch", intro: "Nghe vài câu rồi thử đoán: doch ở đây là “mà”, “đi” hay “rốt cuộc vẫn”?" },
  quiz: [
    {
      question: "Bạn có xe. Người ta hỏi: „Hast du kein Auto?“ Bạn đáp:",
      options: ["Ja.", "Doch.", "Nein."],
      answer: 1,
      explanation: "Câu hỏi phủ định mà sự thật là “có” → **Doch**.",
    },
    {
      question: "„Probier doch mal den Kuchen!“ nghĩa là:",
      options: ["Nhưng thử bánh à?", "Thử miếng bánh đi!", "Cậu thử bánh rồi mà!"],
      answer: 1,
      explanation: "*Doch mal* trong câu mệnh lệnh làm lời mời thân thiện hơn.",
    },
    {
      question: "„Er hat die Prüfung doch noch bestanden.“ nghĩa là:",
      options: ["Cuối cùng anh ấy vẫn đỗ.", "Anh ấy chưa đỗ.", "Anh ấy vẫn đang thi."],
      answer: 0,
      explanation: "**Doch noch** = cuối cùng cũng được, dù trước đó tưởng là không.",
    },
  ],
  links: [
    { href: "/tra-cau?q=doch", label: "Tra câu: nghe thêm doch trong video và podcast" },
    { href: "/blog/das-ist-mir-wurst-nghia-la-gi", label: "“Das ist mir wurst” nghĩa là gì?" },
    { href: "/blog/phan-biet-kennen-va-wissen", label: "Kennen và wissen khác nhau thế nào?" },
  ],
};
