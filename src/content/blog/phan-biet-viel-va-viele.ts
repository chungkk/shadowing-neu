import type { BlogPost } from "./types";

export const VIEL_VIELE: BlogPost = {
  slug: "phan-biet-viel-va-viele",
  kind: "phan-biet",
  level: "A1",
  cover: { text: "viel | viele", emoji: "💧 🍇" },
  title: "Viel, viele và sehr khác nhau thế nào?",
  seoTitle: "Phân biệt viel và viele (và sehr) trong tiếng Đức",
  description:
    "Viel đi với thứ không đếm được, viele đi với thứ đếm được, còn sehr đi với tính từ. Mẹo chọn nhanh, wie viel hay wie viele, lỗi hay mắc và bài tự kiểm tra.",
  published: "2027-01-01",
  updated: "2027-01-01",
  answer:
    "**Viele** đi với thứ **đếm được, số nhiều**: *viele Freunde* (nhiều bạn). **Viel** đi với thứ **không đếm được**: *viel Zeit* (nhiều thời gian). Còn khi muốn nói **“rất”** trước tính từ thì dùng **sehr**: *sehr gut* (rất tốt).",
  sections: [
    {
      id: "dem-duoc-khong",
      heading: "Đếm được một, hai, ba không?",
      blocks: [
        {
          type: "compare",
          leftTitle: "Không đếm được → viel",
          leftItems: ["Ich habe **viel** Arbeit.", "Trinkst du **viel** Wasser?", "Das kostet **viel** Geld."],
          rightTitle: "Đếm được → viele",
          rightItems: ["Ich habe **viele** Termine.", "Trinkst du **viele** Säfte?", "Hier wohnen **viele** Leute."],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Mẹo: nhìn động từ",
          content: "Nếu cả cụm làm chủ ngữ mà động từ chia số nhiều thì là *viele*: *Viele Leute kommen.* Chia số ít thì là *viel*: *Viel Zeit bleibt nicht mehr.*",
        },
        {
          type: "text",
          content: "Để ý *das Geld* (tiền) không đếm được, dù trong đầu mình vẫn “đếm tiền”. Bạn đếm Euro, không đếm *Geld*: *viel Geld*, nhưng *viele Euro*.",
        },
      ],
    },
    {
      id: "wie-viel",
      heading: "Wie viel hay wie viele?",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Wie viel** kostet das?", vi: "Cái này bao nhiêu tiền?" },
            { de: "**Wie viel** Zeit haben wir noch?", vi: "Mình còn bao nhiêu thời gian?" },
            { de: "**Wie viele** Kinder haben Sie?", vi: "Anh/chị có mấy cháu?" },
            { de: "**Wie viel** Uhr ist es?", vi: "Mấy giờ rồi?", note: "Hỏi giờ luôn là wie viel" },
          ],
        },
      ],
    },
    {
      id: "sehr",
      heading: "Còn sehr thì sao?",
      blocks: [
        {
          type: "text",
          content: "Tiếng Việt nói “rất nhiều”, “rất đẹp”, “yêu nhiều lắm”. Tiếng Đức chia việc rõ hơn:",
        },
        {
          type: "table",
          headers: ["Đứng cùng", "Dùng", "Ví dụ"],
          rows: [
            ["Tính từ", "**sehr**", "Das ist **sehr** schön."],
            ["Động từ chỉ cảm xúc", "**sehr**", "Ich liebe dich **sehr**."],
            ["Động từ chỉ việc làm", "**viel**", "Er arbeitet **viel**."],
            ["So sánh hơn", "**viel**", "Das ist **viel** besser."],
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "sehr gut nhưng viel besser",
          content: "Tính từ thường đi với *sehr*, tính từ so sánh hơn đi với *viel*. Vì vậy là *sehr teuer* nhưng *viel teurer*.",
        },
      ],
    },
    {
      id: "cum-quen",
      heading: "Mấy cụm nên thuộc luôn",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Viel Spaß**!", vi: "Đi chơi vui nhé!" },
            { de: "**Viel Erfolg**!", vi: "Chúc thành công!" },
            { de: "**Vielen Dank**!", vi: "Cảm ơn nhiều!", note: "Có -en vì là Akkusativ giống đực" },
            { de: "Das ist **zu viel**.", vi: "Thế này thì nhiều quá." },
          ],
        },
        {
          type: "text",
          content: "Về *Vielen Dank* và các câu cảm ơn khác, xem bài [cảm ơn tiếng Đức](/blog/cam-on-tieng-duc).",
        },
      ],
    },
    {
      id: "wenig",
      heading: "Ngược lại: wenig và wenige",
      blocks: [
        {
          type: "text",
          content: "Quy tắc y hệt: *wenig Zeit* (ít thời gian), *wenige Leute* (ít người). Học một được hai.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich habe viele Arbeit.", right: "Ich habe viel Arbeit.", why: "*Arbeit* ở đây không đếm được → **viel**." },
    { wrong: "Das Essen ist viel gut.", right: "Das Essen ist sehr gut.", why: "“Rất” trước tính từ → **sehr**." },
    { wrong: "Ich liebe dich viel.", right: "Ich liebe dich sehr.", why: "Cảm xúc mạnh hay nhẹ → **sehr**." },
  ],
  realQuery: { q: "viel zeit", intro: "Nghe viel Zeit trong câu thật. Không câu nào có viele, vì thời gian không đếm được:" },
  quiz: [
    {
      question: "In meiner Klasse sind ___ Vietnamesen.",
      options: ["viel", "viele", "sehr"],
      answer: 1,
      explanation: "Đếm được từng người, số nhiều → **viele**.",
    },
    {
      question: "Heute ist es ___ kälter als gestern.",
      options: ["sehr", "viele", "viel"],
      answer: 2,
      explanation: "*kälter* là so sánh hơn → **viel**.",
    },
    {
      question: "___ Geschwister hast du?",
      options: ["Wie viele", "Wie viel", "Wie sehr"],
      answer: 0,
      explanation: "Anh chị em đếm được → **wie viele**.",
    },
  ],
  links: [
    { href: "/ngu-phap/so-sanh-tinh-tu-komparativ-superlativ", label: "Ngữ pháp: so sánh tính từ" },
    { href: "/blog/phan-biet-seit-va-vor", label: "Seit và vor khác nhau thế nào?" },
    { href: "/tra-cau?q=zu%20viel", label: "Tra câu: zu viel trong video và podcast" },
  ],
};
