import type { BlogPost } from "./types";

export const SEIT_VOR: BlogPost = {
  slug: "phan-biet-seit-va-vor",
  kind: "phan-biet",
  level: "A2",
  cover: { text: "seit | vor", emoji: "⏳ 📅" },
  title: "Seit và vor khác nhau thế nào?",
  seoTitle: "Phân biệt seit và vor trong tiếng Đức, dễ nhớ",
  description:
    "“Sang Đức được 3 năm” và “sang Đức 3 năm trước” dùng hai từ khác nhau: seit và vor. Mẹo chọn nhanh, thì của động từ, Dativ và bài tự kiểm tra.",
  published: "2026-12-29",
  updated: "2026-12-29",
  answer:
    "**Seit** là việc bắt đầu trong quá khứ và **giờ vẫn còn**: *Ich wohne seit drei Jahren hier* (Tớ sống ở đây được ba năm rồi). **Vor** là việc **đã xảy ra xong** cách đây một khoảng thời gian: *Ich bin vor drei Jahren gekommen* (Tớ đến đây ba năm trước). Cả hai đều đi với **Dativ**.",
  sections: [
    {
      id: "con-hay-xong",
      heading: "Hỏi một câu: giờ còn không?",
      blocks: [
        {
          type: "compare",
          leftTitle: "Còn → seit",
          leftItems: ["Ich lerne **seit** {dat:einem Jahr} Deutsch.", "Wir sind **seit** {dat:zwei Wochen} krank.", "Er arbeitet **seit** {dat:Montag} hier."],
          rightTitle: "Xong rồi → vor",
          rightItems: ["Ich habe **vor** {dat:einem Jahr} angefangen.", "Er war **vor** {dat:zwei Wochen} krank.", "Sie hat **vor** {dat:drei Tagen} angerufen."],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Dịch thử sang tiếng Việt",
          content: "Nghe ra **“được … rồi”** hoặc **“từ … đến giờ”** thì chọn *seit*. Nghe ra **“… trước”** hoặc **“cách đây …”** thì chọn *vor*.",
        },
      ],
    },
    {
      id: "thi",
      heading: "Động từ để ở thì nào?",
      blocks: [
        {
          type: "table",
          headers: ["", "Thì thường dùng", "Ví dụ"],
          rows: [
            ["**seit**", "Hiện tại", "Ich **wohne** seit 2020 in Köln."],
            ["**vor**", "Quá khứ", "Ich **bin** vor fünf Jahren nach Köln **gezogen**."],
          ],
        },
        {
          type: "text",
          content:
            "Với *seit*, việc vẫn đang diễn ra nên tiếng Đức dùng thì **hiện tại**. Ai quen tiếng Anh hay nhầm chỗ này, vì tiếng Anh nói *I have lived*. Riêng câu phủ định thì hay dùng Perfekt:",
        },
        {
          type: "examples",
          items: [
            { de: "Ich **habe** ihn seit Monaten nicht **gesehen**.", vi: "Mấy tháng rồi tớ không gặp anh ấy." },
            { de: "Es **hat** seit Wochen nicht **geregnet**.", vi: "Mấy tuần rồi trời không mưa." },
          ],
        },
      ],
    },
    {
      id: "dativ",
      heading: "Cả hai đi với Dativ",
      blocks: [
        {
          type: "table",
          caption: "Chỗ hay quên: chữ -n ở số nhiều",
          headers: ["Danh từ", "Một", "Nhiều"],
          rows: [
            ["der Tag", "seit / vor {dat:einem Tag}", "seit / vor {dat:zwei Tage**n**}"],
            ["die Woche", "seit / vor {dat:einer Woche}", "seit / vor {dat:zwei Wochen}"],
            ["der Monat", "seit / vor {dat:einem Monat}", "seit / vor {dat:zwei Monate**n**}"],
            ["das Jahr", "seit / vor {dat:einem Jahr}", "seit / vor {dat:zwei Jahre**n**}"],
          ],
        },
      ],
    },
    {
      id: "di-voi-gi",
      heading: "Đứng sau là khoảng thời gian hay mốc thời gian?",
      blocks: [
        {
          type: "text",
          content:
            "*Seit* đi được với cả hai: khoảng thời gian (*seit drei Jahren*) và mốc (*seit 2020, seit Montag, seit gestern*). *Vor* thì đổi nghĩa: đi với khoảng thời gian là “cách đây”, đi với mốc là “trước lúc đó”.",
        },
        {
          type: "examples",
          items: [
            { de: "**vor** drei Stunden", vi: "cách đây ba tiếng" },
            { de: "**vor** drei Uhr", vi: "trước ba giờ" },
            { de: "**vor** dem Essen", vi: "trước bữa ăn" },
          ],
        },
        {
          type: "text",
          content: "Các giới từ thời gian khác như *um, am, im, ab, bis* có trong bài [giới từ chỉ thời gian](/ngu-phap/gioi-tu-chi-thoi-gian-temporal).",
        },
      ],
    },
    {
      id: "cau-hoi",
      heading: "Hỏi thế nào?",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Seit wann** lernst du Deutsch? – Seit einem Jahr.", vi: "Cậu học tiếng Đức từ bao giờ? – Được một năm rồi." },
            { de: "**Wie lange** wohnen Sie schon hier? – Seit 2020.", vi: "Anh/chị sống ở đây bao lâu rồi? – Từ năm 2020." },
            { de: "**Wann** bist du nach Deutschland gekommen? – Vor drei Jahren.", vi: "Cậu sang Đức khi nào? – Ba năm trước." },
          ],
        },
        {
          type: "tip",
          variant: "note",
          title: "Hay gặp khi thi nói và phỏng vấn",
          content: "*Seit wann sind Sie in Deutschland?* gần như lần nào cũng được hỏi. Chuẩn bị sẵn một câu với *seit* và một câu với *vor*.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich wohne vor drei Jahren in Deutschland.", right: "Ich wohne seit drei Jahren in Deutschland.", why: "Giờ vẫn sống ở đó → **seit**." },
    { wrong: "Ich bin seit drei Jahren nach Deutschland gekommen.", right: "Ich bin vor drei Jahren nach Deutschland gekommen.", why: "Việc “đến” đã xong từ lâu → **vor**." },
    { wrong: "Ich lerne seit zwei Jahre Deutsch.", right: "Ich lerne seit zwei Jahren Deutsch.", why: "Dativ số nhiều thêm **-n**. Xem bài [cách 3 Dativ](/ngu-phap/cach-3-dativ)." },
  ],
  realQuery: { q: "seit drei jahren", intro: "Để ý động từ trong từng câu: phần lớn ở thì hiện tại, vì việc đó giờ vẫn còn." },
  quiz: [
    {
      question: "Ich arbeite ___ zwei Monaten bei Siemens. (giờ vẫn làm)",
      options: ["vor", "seit", "in"],
      answer: 1,
      explanation: "Giờ vẫn làm, động từ ở hiện tại → **seit**.",
    },
    {
      question: "Wir haben ___ einer Woche geheiratet.",
      options: ["seit", "für", "vor"],
      answer: 2,
      explanation: "Đám cưới đã xong, cách đây một tuần → **vor**.",
    },
    {
      question: "Seit wann bist du hier? – Seit ___ Stunde.",
      options: ["einer", "eine", "einem"],
      answer: 0,
      explanation: "*die Stunde*, Dativ → **einer**.",
    },
  ],
  links: [
    { href: "/ngu-phap/gioi-tu-chi-thoi-gian-temporal", label: "Ngữ pháp: giới từ chỉ thời gian" },
    { href: "/blog/phan-biet-kennen-va-wissen", label: "Kennen và wissen khác nhau thế nào?" },
    { href: "/tra-cau?q=vor%20zwei%20jahren", label: "Tra câu: vor zwei Jahren trong video và podcast" },
  ],
};
