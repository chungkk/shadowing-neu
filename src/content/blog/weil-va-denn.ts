import type { BlogPost } from "./types";

export const WEIL_DENN: BlogPost = {
  slug: "weil-va-denn-khac-nhau-the-nao",
  kind: "phan-biet",
  level: "A2",
  cover: { text: "weil | denn", emoji: "🔗 💡" },
  title: "Weil và denn khác nhau thế nào?",
  seoTitle: "Weil và denn khác nhau thế nào? Khi nào dùng từ nào",
  description:
    "Weil và denn đều là “vì”, khác nhau ở chỗ đặt động từ. Bảng so sánh, câu trả lời cho Warum, vì sao người Đức nói weil nhiều hơn và bài tự kiểm tra.",
  published: "2027-01-03",
  updated: "2027-01-03",
  answer:
    "Cả hai đều nghĩa là **“vì”**. Khác ở chỗ đặt động từ: sau **weil** động từ **đứng cuối** (*…, weil ich müde **bin***), sau **denn** câu giữ **thứ tự bình thường** (*…, denn ich **bin** müde*). Nói hằng ngày dùng *weil* nhiều hơn, *denn* hay gặp khi viết.",
  sections: [
    {
      id: "vi-tri",
      heading: "Khác nhau ở động từ",
      blocks: [
        {
          type: "compare",
          leftTitle: "weil: động từ xuống cuối",
          leftItems: [
            "Ich bleibe zu Hause, **weil** ich krank **bin**.",
            "Er lernt Deutsch, **weil** er hier arbeiten **will**.",
            "Sie kommt nicht, **weil** sie den Bus verpasst **hat**.",
          ],
          rightTitle: "denn: như câu thường",
          rightItems: [
            "Ich bleibe zu Hause, **denn** ich **bin** krank.",
            "Er lernt Deutsch, **denn** er **will** hier arbeiten.",
            "Sie kommt nicht, **denn** sie **hat** den Bus verpasst.",
          ],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Mẹo nhớ",
          content: "*Denn* giống *und, aber, oder*: chỉ nối hai câu, không đụng gì tới thứ tự từ. Bí thứ tự từ khi viết thì dùng *denn* cho an toàn.",
        },
      ],
    },
    {
      id: "chi-weil",
      heading: "Hai việc chỉ weil làm được",
      blocks: [
        {
          type: "text",
          content: "**Trả lời câu hỏi Warum.** Đáp gọn một vế thì phải dùng *weil*:",
        },
        {
          type: "examples",
          items: [
            { de: "Warum lernst du Deutsch? – **Weil** ich in Deutschland arbeiten möchte.", vi: "Sao cậu học tiếng Đức? – Vì tớ muốn làm việc ở Đức." },
          ],
        },
        {
          type: "text",
          content: "**Đứng đầu câu.** Khi đó cả vế *weil* chiếm vị trí 1, nên động từ của câu chính đứng ngay sau dấu phẩy:",
        },
        {
          type: "examples",
          items: [
            { de: "**Weil** es regnet, **bleiben** wir zu Hause.", vi: "Vì trời mưa nên bọn tớ ở nhà.", note: "bleiben wir, không phải wir bleiben" },
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Đừng dịch cả “vì … nên”",
          content: "Tiếng Việt có đôi “vì … nên”. Tiếng Đức chỉ cần một từ: đã có *weil* thì bỏ *deshalb*.",
        },
      ],
    },
    {
      id: "nghe-thay-khac",
      heading: "Sao người Đức lại nói “weil ich bin…”?",
      blocks: [
        {
          type: "text",
          content:
            "Khi nói chuyện, bạn sẽ nghe câu như *…, weil … ich hab keine Zeit*. Người nói ngừng một nhịp sau *weil* rồi nói tiếp như câu thường. Trong lời nói thì rất phổ biến. Khi viết và khi đi thi, bạn vẫn nên để động từ ở cuối.",
        },
      ],
    },
    {
      id: "denn-khac",
      heading: "Denn trong câu hỏi là từ khác",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Was machst du **denn** hier?", vi: "Ơ, cậu làm gì ở đây thế?", note: "Không phải “vì”, chỉ làm câu hỏi tự nhiên hơn" },
            { de: "Wie heißt du **denn**?", vi: "Thế cháu tên là gì nào?", note: "Hay nghe khi nói với trẻ em" },
          ],
        },
        {
          type: "text",
          content: "Cách phân biệt dễ thôi: *denn* đứng giữa một câu hỏi thì không phải “vì”.",
        },
      ],
    },
    {
      id: "tu-khac",
      heading: "Còn da, deshalb và nämlich?",
      blocks: [
        {
          type: "table",
          headers: ["Từ", "Nghĩa", "Ví dụ"],
          rows: [
            ["**da**", "vì (trang trọng, hay đứng đầu)", "**Da** ich krank bin, komme ich nicht."],
            ["**deshalb**", "vì vậy", "Ich bin krank. **Deshalb** komme ich nicht."],
            ["**nämlich**", "vì, là vì", "Ich komme nicht. Ich bin **nämlich** krank."],
          ],
        },
        {
          type: "text",
          content: "Học kỹ hơn về *weil, da, obwohl* ở bài [mệnh đề nguyên nhân](/ngu-phap/menh-de-nguyen-nhan-nhuong-bo-dieu-kien).",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich komme nicht, weil ich bin krank.", right: "Ich komme nicht, weil ich krank bin.", why: "Sau **weil** động từ đứng cuối." },
    { wrong: "Denn ich krank bin, komme ich nicht.", right: "Weil ich krank bin, komme ich nicht.", why: "Vế có *denn* luôn đứng sau. Muốn nói lý do trước thì dùng **weil**." },
    { wrong: "Weil es regnet, deshalb wir bleiben zu Hause.", right: "Weil es regnet, bleiben wir zu Hause.", why: "Bỏ *deshalb*, động từ đứng ngay sau dấu phẩy." },
  ],
  realQuery: { q: "weil ich", intro: "Nghe và chờ động từ: nó đứng cuối câu, hay người nói đặt ngay sau ich như lúc trò chuyện?" },
  quiz: [
    {
      question: "Ich lerne viel, weil ich die Prüfung ___.",
      options: ["bestehen will", "will bestehen", "bestehe will"],
      answer: 0,
      explanation: "Sau *weil*, động từ chia đứng cuối cùng → **bestehen will**.",
    },
    {
      question: "Wir fahren mit dem Bus, ___ das Auto ist kaputt.",
      options: ["weil", "denn", "deshalb"],
      answer: 1,
      explanation: "*ist* đứng ở vị trí bình thường → **denn**.",
    },
    {
      question: "Weil ich keine Zeit habe, ___.",
      options: ["ich komme nicht", "nicht ich komme", "komme ich nicht"],
      answer: 2,
      explanation: "Vế *weil* chiếm vị trí 1 → động từ ngay sau dấu phẩy.",
    },
  ],
  links: [
    { href: "/ngu-phap/menh-de-nguyen-nhan-nhuong-bo-dieu-kien", label: "Ngữ pháp: mệnh đề nguyên nhân với weil và da" },
    { href: "/blog/phan-biet-kennen-va-wissen", label: "Kennen và wissen khác nhau thế nào?" },
    { href: "/tra-cau?q=weil%20ich", label: "Tra câu: weil ich trong video và podcast" },
  ],
};
