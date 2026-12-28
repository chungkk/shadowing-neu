import type { BlogPost } from "./types";

export const XIN_CHAO: BlogPost = {
  slug: "xin-chao-tieng-duc",
  kind: "tinh-huong",
  level: "A1",
  cover: { text: "Hallo!", emoji: "👋" },
  title: "Xin chào tiếng Đức: Hallo, Guten Tag hay Moin?",
  seoTitle: "Xin chào tiếng Đức: Hallo, Guten Tag, Moin, Servus",
  description:
    "Chào thế nào theo giờ, theo vùng và theo người đối diện. Có cách đọc kèm nút nghe, câu chào qua điện thoại, trong email và lỗi hay gặp với Gute Nacht.",
  published: "2027-01-01",
  updated: "2027-01-01",
  answer:
    "Xin chào tiếng Đức phổ biến nhất là **Hallo!**, dùng được gần như mọi lúc. Lịch sự hơn thì chào theo giờ: **Guten Morgen** (sáng), **Guten Tag** (ban ngày), **Guten Abend** (tối). Miền Bắc hay nói **Moin!**, miền Nam và Áo hay nói **Servus!** hoặc **Grüß Gott!**",
  sections: [
    {
      id: "theo-gio",
      heading: "Chào theo giờ",
      blocks: [
        {
          type: "table",
          caption: "Mốc giờ chỉ là thói quen, không có luật",
          headers: ["Khoảng giờ", "Câu chào", "Nghĩa"],
          rows: [
            ["Đến khoảng 10, 11 giờ", "**Guten Morgen!**", "Chào buổi sáng!"],
            ["Ban ngày", "**Guten Tag!**", "Xin chào!"],
            ["Từ khoảng 18 giờ", "**Guten Abend!**", "Chào buổi tối!"],
            ["Trước khi đi ngủ", "**Gute Nacht!**", "Ngủ ngon!"],
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Gute Nacht không phải lời chào khi gặp",
          content: "Gặp nhau lúc 22 giờ vẫn nói *Guten Abend*. **Gute Nacht** chỉ dùng khi chia tay để đi ngủ.",
        },
      ],
    },
    {
      id: "nghe",
      heading: "Nghe và nói theo",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Hallo**, wie geht’s?", vi: "Chào cậu, khoẻ không?" },
            { de: "**Guten Morgen**, Frau Schneider!", vi: "Chào buổi sáng, cô Schneider!", note: "Người xưng Sie: Frau / Herr + họ" },
            { de: "**Guten Tag**, mein Name ist Minh Nguyen.", vi: "Xin chào, tôi tên là Minh Nguyen.", note: "g cuối trong Tag đọc như k" },
            { de: "**Hi**, schön dich zu sehen!", vi: "Chào, gặp cậu vui quá!", note: "Thân mật" },
          ],
        },
      ],
    },
    {
      id: "theo-vung",
      heading: "Mỗi vùng một kiểu",
      blocks: [
        {
          type: "table",
          headers: ["Nghe thấy", "Ở đâu", "Đáp lại"],
          rows: [
            ["**Moin!**", "Miền Bắc: Hamburg, Bremen…", "Moin!"],
            ["**Servus!**", "Bayern, Áo. Cũng dùng khi tạm biệt.", "Servus!"],
            ["**Grüß Gott!**", "Bayern, Baden-Württemberg, Áo", "Grüß Gott! hoặc Guten Tag!"],
            ["**Grüezi!**", "Vùng nói tiếng Đức ở Thuỵ Sĩ", "Grüezi! hoặc Guten Tag!"],
          ],
        },
        {
          type: "text",
          content: "*Moin* nghe như *Morgen* nhưng người ta nói **cả ngày**, kể cả buổi tối. Không quen miệng thì cứ đáp *Hallo*, chẳng ai thấy lạ.",
        },
      ],
    },
    {
      id: "o-dau-cung-chao",
      heading: "Những chỗ người Đức chào mà mình hay quên",
      blocks: [
        {
          type: "list",
          items: [
            "Bước vào **phòng chờ bác sĩ**: chào chung cả phòng một câu *Guten Tag* hoặc *Hallo*.",
            "Vào **cửa hàng nhỏ, tiệm bánh**: chào người bán trước rồi mới gọi đồ.",
            "Gặp **hàng xóm** ở cầu thang: *Hallo* hoặc *Guten Tag*, kể cả khi chưa quen.",
            "Tính tiền ở **siêu thị**: thu ngân nói *Hallo*, bạn đáp *Hallo*.",
          ],
        },
        {
          type: "text",
          content: "Tiếng Việt chào bằng cách gọi: *cháu chào bác*. Tiếng Đức không có kiểu đó, nên im lặng bước vào dễ bị hiểu là lạnh lùng, dù bạn chỉ ngại.",
        },
      ],
    },
    {
      id: "dien-thoai-email",
      heading: "Qua điện thoại và email",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "**Nguyen, guten Tag**.", vi: "Nguyen xin nghe ạ.", note: "Người Đức nhấc máy hay xưng họ luôn" },
            { de: "**Hallo, hier ist** Minh.", vi: "Chào cậu, Minh đây." },
          ],
        },
        {
          type: "table",
          caption: "Mở đầu email",
          headers: ["Gửi cho", "Viết"],
          rows: [
            ["Cơ quan, chưa biết tên", "Sehr geehrte Damen und Herren,"],
            ["Người xưng Sie, biết tên", "Sehr geehrte Frau Weber, / Sehr geehrter Herr Weber,"],
            ["Đồng nghiệp, bạn bè", "Hallo Anna, / Liebe Anna,"],
          ],
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Gute Morgen!", right: "Guten Morgen!", why: "*der Morgen* giống đực, câu đầy đủ là *Ich wünsche dir einen **guten** Morgen*." },
    { wrong: "Guten Nacht!", right: "Gute Nacht!", why: "*die Nacht* giống cái → **gute**." },
    { wrong: "Hallo Frau Anna!", right: "Hallo Anna! / Guten Tag, Frau Schneider!", why: "*Frau* đi với **họ**. Gọi bằng tên thì bỏ *Frau*." },
  ],
  realQuery: { q: "moin", intro: "Nghe người miền Bắc chào nhau. Để ý họ nói rất ngắn:" },
  quiz: [
    {
      question: "20 giờ, bạn bước vào nhà hàng. Bạn chào:",
      options: ["Gute Nacht!", "Guten Abend!", "Guten Morgen!"],
      answer: 1,
      explanation: "Buổi tối khi gặp nhau → **Guten Abend**.",
    },
    {
      question: "Ở Hamburg, 15 giờ, hàng xóm nói „Moin!“ Nghĩa là:",
      options: ["Xin chào!", "Chào buổi sáng, bạn dậy muộn thế!", "Tạm biệt!"],
      answer: 0,
      explanation: "**Moin** dùng được cả ngày.",
    },
    {
      question: "Sehr ___ Frau Müller, (mở đầu email)",
      options: ["geehrter", "geehrte", "geehrten"],
      answer: 1,
      explanation: "Với *Frau* là **geehrte**, với *Herr* là *geehrter*.",
    },
  ],
  links: [
    { href: "/blog/du-va-sie-trong-tieng-duc", label: "Du và Sie: khi nào xưng thế nào?" },
    { href: "/blog/cam-on-tieng-duc", label: "Cảm ơn tiếng Đức nói thế nào cho đúng lúc?" },
    { href: "/tra-cau?q=servus", label: "Tra câu: servus trong video và podcast" },
  ],
};
