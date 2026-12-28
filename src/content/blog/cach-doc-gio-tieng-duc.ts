import type { BlogPost } from "./types";

export const DOC_GIO: BlogPost = {
  slug: "cach-doc-gio-tieng-duc",
  kind: "loi-hay-gap",
  level: "A1",
  cover: { text: "halb acht", emoji: "⏰" },
  title: "Cách đọc giờ tiếng Đức: halb acht là mấy giờ?",
  seoTitle: "Cách đọc giờ tiếng Đức: halb acht là 7:30",
  description:
    "Halb acht là 7 giờ 30, không phải 8 giờ 30. Cách đọc giờ hằng ngày và giờ chính thức, viertel, vor, nach, câu hỏi giờ và mẹo để không trễ hẹn.",
  published: "2027-01-02",
  updated: "2027-01-02",
  answer:
    "**Halb acht** là **7:30**, tức là “nửa đường tới 8 giờ”. Nói chuyện hằng ngày dùng *nach* (hơn), *vor* (kém), *viertel* (15 phút) và *halb* (rưỡi, tính tới giờ sau). Lịch tàu và giấy hẹn thì đọc thẳng số: 7:30 = *sieben Uhr dreißig*.",
  sections: [
    {
      id: "halb",
      heading: "Halb: lỗi làm người Việt trễ hẹn một tiếng",
      blocks: [
        {
          type: "text",
          content: "Tiếng Việt lấy giờ **đã qua** rồi thêm “rưỡi”: 7 rưỡi. Tiếng Đức nhìn tới giờ **sắp đến**: *halb acht* là đã đi được nửa đường tới 8.",
        },
        {
          type: "table",
          headers: ["Người Đức nói", "Là", "Dễ hiểu nhầm thành"],
          rows: [
            ["**halb eins**", "12:30", "1:30"],
            ["**halb acht**", "7:30", "8:30"],
            ["**halb zehn**", "9:30", "10:30"],
          ],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Mẹo: nghe halb thì trừ một tiếng",
          content: "Nghe *halb zehn* thì lùi về 9 rồi thêm rưỡi. Với hẹn quan trọng, nhắc lại bằng số cho chắc: *Also um 9 Uhr 30, richtig?*",
        },
      ],
    },
    {
      id: "hang-ngay",
      heading: "Đọc giờ hằng ngày",
      blocks: [
        {
          type: "table",
          caption: "Lấy 7 giờ làm ví dụ",
          headers: ["Giờ", "Cách nói"],
          rows: [
            ["7:00", "sieben Uhr / sieben"],
            ["7:05", "fünf **nach** sieben"],
            ["7:15", "**Viertel nach** sieben"],
            ["7:20", "zwanzig nach sieben"],
            ["7:25", "fünf **vor halb** acht"],
            ["7:30", "**halb** acht"],
            ["7:35", "fünf **nach halb** acht"],
            ["7:45", "**Viertel vor** acht"],
            ["7:55", "fünf **vor** acht"],
          ],
        },
        {
          type: "text",
          content: "Kiểu này chỉ đếm tới 12. Muốn rõ sáng hay tối thì thêm *morgens, nachmittags, abends*: *um acht Uhr abends*.",
        },
        {
          type: "tip",
          variant: "note",
          title: "Viertel acht là gì?",
          content: "Ở miền Đông và một phần miền Nam nước Đức, *viertel acht* là **7:15** và *drei viertel acht* là **7:45**. Vẫn cùng cách nghĩ: đi được một phần tư, ba phần tư đường tới 8. Nghe mà không chắc thì hỏi lại.",
        },
      ],
    },
    {
      id: "chinh-thuc",
      heading: "Giờ chính thức: tàu, lịch hẹn, tin tức",
      blocks: [
        {
          type: "rule",
          title: "Công thức",
          formula: "giờ (0 đến 24) + Uhr + phút",
          note: "Viết 19:42 Uhr nhưng đọc chữ Uhr ở giữa.",
        },
        {
          type: "examples",
          items: [
            { de: "Der Zug fährt um **neunzehn Uhr zweiundvierzig**.", vi: "Tàu chạy lúc 19 giờ 42." },
            { de: "Ihr Termin ist um **vierzehn Uhr dreißig**.", vi: "Lịch hẹn của anh/chị là 14 giờ 30." },
            { de: "Es ist **ein Uhr**.", vi: "Bây giờ là một giờ.", note: "ein Uhr, nhưng nói tắt là eins" },
          ],
        },
      ],
    },
    {
      id: "hoi-gio",
      heading: "Hỏi giờ và hẹn giờ",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Wie spät ist es? – Es ist **kurz nach** neun.", vi: "Mấy giờ rồi? – Chín giờ hơn một chút." },
            { de: "**Um wie viel Uhr** treffen wir uns? – **Um** halb sieben.", vi: "Mấy giờ mình gặp nhau? – Sáu rưỡi." },
            { de: "Ich komme **gegen** acht.", vi: "Tớ đến tầm tám giờ.", note: "gegen = khoảng" },
            { de: "Der Laden ist **von** neun **bis** zwanzig Uhr offen.", vi: "Cửa hàng mở từ 9 đến 20 giờ." },
          ],
        },
        {
          type: "text",
          content: "Nói giờ thì luôn dùng **um**. Ngày dùng *am*, tháng dùng *im*, xem bài [giới từ chỉ thời gian](/ngu-phap/gioi-tu-chi-thoi-gian-temporal).",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Halb acht = 8:30", right: "Halb acht = 7:30", why: "*Halb* tính tới giờ **sắp đến**." },
    { wrong: "Wir treffen uns am acht Uhr.", right: "Wir treffen uns um acht Uhr.", why: "Trước giờ giấc luôn là **um**." },
    { wrong: "Es ist eins Uhr.", right: "Es ist ein Uhr. / Es ist eins.", why: "Có *Uhr* thì là **ein**, không có *Uhr* thì là **eins**." },
  ],
  realQuery: { q: "halb acht", intro: "Nghe halb acht trong câu thật rồi tự đổi sang số. Nhớ là 7:30:" },
  quiz: [
    {
      question: "Bạn hẹn „um halb drei“. Bạn phải có mặt lúc:",
      options: ["3:30", "2:30", "3:15"],
      answer: 1,
      explanation: "Nửa đường tới 3 giờ → **2:30**.",
    },
    {
      question: "10:45 nói thế nào?",
      options: ["Viertel vor elf", "Viertel nach zehn", "halb elf"],
      answer: 0,
      explanation: "Kém 15 phút là 11 giờ → **Viertel vor elf**.",
    },
    {
      question: "Der Kurs beginnt ___ neun Uhr.",
      options: ["am", "im", "um"],
      answer: 2,
      explanation: "Giờ giấc → **um**.",
    },
  ],
  links: [
    { href: "/ngu-phap/gioi-tu-chi-thoi-gian-temporal", label: "Ngữ pháp: giới từ chỉ thời gian" },
    { href: "/blog/phan-biet-seit-va-vor", label: "Seit và vor khác nhau thế nào?" },
    { href: "/blog/xin-loi-tieng-duc", label: "Xin lỗi tiếng Đức khi đến muộn" },
  ],
};
