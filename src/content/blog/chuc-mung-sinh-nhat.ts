import type { BlogPost } from "./types";

export const SINH_NHAT: BlogPost = {
  slug: "chuc-mung-sinh-nhat-tieng-duc",
  kind: "tinh-huong",
  level: "A1",
  cover: { text: "Alles Gute!", emoji: "🎂" },
  title: "Chúc mừng sinh nhật tiếng Đức nói thế nào?",
  seoTitle: "Chúc mừng sinh nhật tiếng Đức: câu chúc và mẫu thiệp",
  description:
    "Alles Gute zum Geburtstag và nhiều câu chúc khác cho bạn bè, đồng nghiệp, trẻ em. Kèm mẫu tin nhắn, cách chúc muộn và lý do không nên chúc sớm ở Đức.",
  published: "2026-12-31",
  updated: "2026-12-31",
  answer:
    "Câu dùng được với mọi người là **Alles Gute zum Geburtstag!** (Chúc mừng sinh nhật!). Trang trọng hơn: **Herzlichen Glückwunsch zum Geburtstag!** Lỡ quên thì thêm *nachträglich*: *Alles Gute nachträglich!* Chỉ có một điều nên tránh: **đừng chúc trước ngày sinh nhật**.",
  sections: [
    {
      id: "cau-chuc",
      heading: "Các câu chúc hay dùng",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Alles Gute zum Geburtstag**!", vi: "Chúc mừng sinh nhật!", note: "Dùng với ai cũng được" },
            { de: "**Herzlichen Glückwunsch zum Geburtstag**!", vi: "Chúc mừng sinh nhật!", note: "Trang trọng hơn, hay viết trong thiệp" },
            { de: "Ich wünsche dir viel Glück, Gesundheit und Erfolg.", vi: "Chúc cậu may mắn, mạnh khoẻ và thành công." },
            { de: "Lass dich feiern!", vi: "Hôm nay cứ để mọi người chúc mừng cậu nhé!", note: "Thân mật" },
          ],
        },
        {
          type: "text",
          content: "Người có sinh nhật gọi là **das Geburtstagskind**, dù năm nay họ sáu tuổi hay sáu mươi.",
        },
      ],
    },
    {
      id: "khong-chuc-som",
      heading: "Vì sao không nên chúc sớm?",
      blocks: [
        {
          type: "tip",
          variant: "warning",
          title: "Chúc trước bị coi là xui",
          content: "Nhiều người Đức tin rằng chúc sinh nhật trước ngày sẽ mang lại điều không may. Người không tin cũng thấy hơi kỳ. Cứ đợi đúng ngày, hoặc chúc muộn.",
        },
        {
          type: "examples",
          items: [
            { de: "**Alles Gute nachträglich**!", vi: "Chúc mừng sinh nhật muộn nhé!" },
            { de: "Ich habe deinen Geburtstag leider vergessen. **Alles Liebe nachträglich**!", vi: "Tớ quên mất sinh nhật cậu. Chúc cậu mọi điều tốt lành, dù hơi muộn!" },
          ],
        },
        {
          type: "text",
          content: "Muốn chúc đúng lúc 0 giờ thì có từ riêng: **reinfeiern**, tức là tụ tập từ tối hôm trước rồi cùng đón sinh nhật lúc nửa đêm.",
        },
      ],
    },
    {
      id: "mau",
      heading: "Mẫu tin nhắn và thiệp",
      blocks: [
        {
          type: "table",
          headers: ["Gửi cho", "Nội dung"],
          rows: [
            ["Bạn thân", "Alles Gute zum Geburtstag, liebe Anna! Ich wünsche dir einen wunderschönen Tag. Bis Samstag!"],
            ["Đồng nghiệp", "Lieber Thomas, herzlichen Glückwunsch zum Geburtstag! Ich wünsche dir Gesundheit und viel Freude im neuen Lebensjahr."],
            ["Sếp, người xưng Sie", "Sehr geehrte Frau Weber, zu Ihrem Geburtstag wünsche ich Ihnen alles Gute und viel Gesundheit."],
            ["Trẻ em", "Lieber Paul, alles Gute zum 6. Geburtstag! Viel Spaß beim Feiern!"],
          ],
        },
        {
          type: "text",
          content: "Chữ *6.* có dấu chấm là số thứ tự, đọc là *sechsten*: *zum sechsten Geburtstag*.",
        },
      ],
    },
    {
      id: "ngu-phap",
      heading: "Ba chỗ ngữ pháp dễ sai",
      blocks: [
        {
          type: "list",
          items: [
            "**zum** = zu + {dat:dem}, vì *der Geburtstag* giống đực và *zu* đi với Dativ.",
            "**Herzlichen** Glückwunsch: có *-en* vì câu đầy đủ là *Ich sage dir {akk:herzlichen Glückwunsch}*.",
            "**gratulieren** đi với Dativ: *Ich gratuliere {dat:dir}!*",
          ],
        },
        {
          type: "text",
          content: "Các giới từ gộp như *zum, zur, im, am* có trong bài [quy tắc gộp giới từ với mạo từ](/ngu-phap/tong-quan-gioi-tu-va-gop-mao-tu).",
        },
      ],
    },
    {
      id: "phong-tuc",
      heading: "Sinh nhật ở chỗ làm",
      blocks: [
        {
          type: "text",
          content: "Ở nhiều công ty Đức, **người có sinh nhật tự mang bánh** đến mời mọi người, không phải ngồi chờ được tặng. Nếu là sinh nhật bạn, chỉ cần nói:",
        },
        {
          type: "examples",
          items: [{ de: "Ich habe heute Geburtstag und Kuchen mitgebracht. **Bedient euch**!", vi: "Hôm nay sinh nhật mình, mình có mang bánh. Mọi người ăn nhé!" }],
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Alles gut zum Geburtstag!", right: "Alles Gute zum Geburtstag!", why: "Sau *alles* tính từ thành danh từ: viết hoa và có **-e**. *Alles gut* nghĩa là “ổn mà”." },
    { wrong: "Ich gratuliere dich.", right: "Ich gratuliere dir.", why: "**gratulieren** luôn đi với Dativ." },
    { wrong: "Ich bin heute Geburtstag.", right: "Ich habe heute Geburtstag.", why: "Tiếng Đức nói “có sinh nhật” → **haben**." },
  ],
  realQuery: { q: "herzlichen glückwunsch", intro: "Herzlichen Glückwunsch không chỉ dành cho sinh nhật. Nghe xem người ta đang chúc mừng việc gì:" },
  quiz: [
    {
      question: "Hôm qua là sinh nhật bạn của bạn mà bạn quên. Bạn nhắn:",
      options: ["Alles Gute nachträglich!", "Guten Rutsch!", "Alles gut!"],
      answer: 0,
      explanation: "**nachträglich** = muộn, sau khi đã qua.",
    },
    {
      question: "Herzlichen Glückwunsch ___ Geburtstag!",
      options: ["zur", "am", "zum"],
      answer: 2,
      explanation: "zu + dem = **zum**.",
    },
    {
      question: "Wann ___ du Geburtstag?",
      options: ["bist", "hast", "wirst"],
      answer: 1,
      explanation: "*Geburtstag haben* → **hast**.",
    },
  ],
  links: [
    { href: "/blog/chuc-mung-nam-moi-tieng-duc", label: "Chúc mừng năm mới tiếng Đức nói thế nào?" },
    { href: "/ngu-phap/tong-quan-gioi-tu-va-gop-mao-tu", label: "Ngữ pháp: gộp giới từ với mạo từ" },
    { href: "/tra-cau?q=geburtstag", label: "Tra câu: Geburtstag trong video và podcast" },
  ],
};
