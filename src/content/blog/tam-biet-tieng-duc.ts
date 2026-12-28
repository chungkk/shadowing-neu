import type { BlogPost } from "./types";

export const TAM_BIET: BlogPost = {
  slug: "tam-biet-tieng-duc",
  kind: "tinh-huong",
  level: "A1",
  cover: { text: "Tschüss!", emoji: "🚶" },
  title: "Tạm biệt tiếng Đức: Tschüss, Auf Wiedersehen và hơn thế",
  seoTitle: "Tạm biệt tiếng Đức: Tschüss, Auf Wiedersehen, Bis dann",
  description:
    "Tschüss đọc thế nào, khi nào nên nói Auf Wiedersehen, Bis gleich khác gì Bis später? Có nút nghe, câu chào qua điện thoại, trong email và lỗi hay mắc.",
  published: "2027-01-03",
  updated: "2027-01-03",
  answer:
    "Tạm biệt tiếng Đức phổ biến nhất là **Tschüss!**, dùng được với gần như mọi người, kể cả ở cửa hàng. Trang trọng hơn là **Auf Wiedersehen!** Sắp gặp lại thì nói **Bis …**: *Bis morgen!* (Mai gặp!). Qua điện thoại có câu riêng: **Auf Wiederhören!**",
  sections: [
    {
      id: "cac-cau",
      heading: "Chọn câu theo người và nơi",
      blocks: [
        {
          type: "table",
          headers: ["Câu", "Dùng khi nào"],
          rows: [
            ["**Tschüss!**", "Mọi lúc, cả với người lạ ở tiệm bánh."],
            ["**Auf Wiedersehen!**", "Cơ quan, phòng khám, sau buổi phỏng vấn."],
            ["**Auf Wiederhören!**", "Kết thúc cuộc gọi trang trọng."],
            ["**Ciao! / Bye!**", "Bạn bè."],
            ["**Mach’s gut!**", "Bạn bè, khi có thể lâu mới gặp lại."],
            ["**Servus! / Pfiat di!**", "Bayern và Áo."],
          ],
        },
      ],
    },
    {
      id: "doc-tschuss",
      heading: "Tschüss đọc thế nào?",
      blocks: [
        {
          type: "text",
          content: "*Tsch* gần như chữ **ch** đọc nặng, bật hơi. *Ü* thì giữ lưỡi như đọc **i** rồi chu tròn môi. Cuối từ là âm **s** rõ. Nghe rồi nói theo vài lần:",
        },
        {
          type: "examples",
          items: [
            { de: "**Tschüss**!", vi: "Tạm biệt!" },
            { de: "**Tschüss**, bis morgen!", vi: "Tạm biệt, mai gặp!" },
            { de: "**Auf Wiedersehen**, Frau Weber!", vi: "Tạm biệt cô Weber!" },
          ],
        },
      ],
    },
    {
      id: "bis",
      heading: "Bis gleich, bis später, bis bald",
      blocks: [
        {
          type: "table",
          caption: "Từ sớm nhất đến muộn nhất",
          headers: ["Câu", "Gặp lại lúc nào"],
          rows: [
            ["**Bis gleich!**", "Vài phút nữa"],
            ["**Bis später!**", "Lát nữa, trong ngày"],
            ["**Bis morgen!**", "Ngày mai"],
            ["**Bis Montag!**", "Thứ Hai"],
            ["**Bis nächste Woche!**", "Tuần sau"],
            ["**Bis bald!**", "Sớm thôi, chưa hẹn ngày"],
            ["**Bis dann!**", "Đúng lúc đã hẹn"],
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Bis gleich không phải tạm biệt lâu",
          content: "Nói *Bis gleich* là người ta chờ bạn quay lại ngay. Đi về nhà rồi thì nói *Bis morgen* hoặc *Bis bald*.",
        },
      ],
    },
    {
      id: "chuc-them",
      heading: "Chúc thêm một câu cho ấm",
      blocks: [
        {
          type: "text",
          content: "Người Đức rất hay chúc nhau lúc chia tay, kể cả với thu ngân siêu thị. Đáp lại chỉ cần *Danke, gleichfalls!* hoặc *Danke, Ihnen auch!*",
        },
        {
          type: "examples",
          items: [
            { de: "**Schönen Tag noch**!", vi: "Chúc một ngày vui!" },
            { de: "**Schönes Wochenende**!", vi: "Cuối tuần vui nhé!", note: "Nghe từ trưa thứ Sáu" },
            { de: "**Schönen Feierabend**!", vi: "Tan làm nghỉ ngơi vui nhé!", note: "Nói với đồng nghiệp khi hết giờ" },
            { de: "**Komm gut nach Hause**!", vi: "Về nhà cẩn thận nhé!" },
            { de: "**Gute Besserung**!", vi: "Mau khoẻ nhé!", note: "Nói với người đang ốm" },
          ],
        },
      ],
    },
    {
      id: "email",
      heading: "Kết thư và email",
      blocks: [
        {
          type: "table",
          headers: ["Gửi cho", "Viết"],
          rows: [
            ["Cơ quan, người xưng Sie", "**Mit freundlichen Grüßen**"],
            ["Đồng nghiệp, người quen", "**Viele Grüße** / **Beste Grüße**"],
            ["Bạn thân, gia đình", "**Liebe Grüße**"],
          ],
        },
        {
          type: "text",
          content: "Khác tiếng Việt, sau các câu này **không có dấu phẩy**. Xuống dòng rồi viết tên là xong.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Auf Wiedersehen! (cuối cuộc gọi điện)", right: "Auf Wiederhören!", why: "Qua điện thoại là “nghe” nhau chứ không “thấy”. Nói *Tschüss* cũng được." },
    { wrong: "Schöne Tag noch!", right: "Schönen Tag noch!", why: "*der Tag*, câu đầy đủ là *Ich wünsche dir einen **schönen** Tag*." },
    { wrong: "Bis nächster Woche!", right: "Bis nächste Woche!", why: "Sau *bis* là Akkusativ, *die Woche* → **nächste**." },
  ],
  realQuery: { q: "bis später", intro: "Nghe người Đức chào nhau khi còn gặp lại trong ngày:" },
  quiz: [
    {
      question: "Bạn ra ngoài mua cà phê, năm phút nữa quay lại. Bạn nói:",
      options: ["Auf Wiedersehen!", "Bis gleich!", "Mach’s gut!"],
      answer: 1,
      explanation: "Vài phút nữa → **Bis gleich!**",
    },
    {
      question: "Thu ngân nói „Schönen Tag noch!“ Bạn đáp:",
      options: ["Danke, gleichfalls!", "Bitte schön!", "Guten Tag!"],
      answer: 0,
      explanation: "**Gleichfalls** = chúc bạn cũng vậy.",
    },
    {
      question: "Cuối email gửi văn phòng, bạn viết:",
      options: ["Liebe Grüße", "Tschüss", "Mit freundlichen Grüßen"],
      answer: 2,
      explanation: "Trang trọng → **Mit freundlichen Grüßen**.",
    },
  ],
  links: [
    { href: "/blog/xin-chao-tieng-duc", label: "Xin chào tiếng Đức: Hallo, Guten Tag hay Moin?" },
    { href: "/blog/du-va-sie-trong-tieng-duc", label: "Du và Sie: khi nào xưng thế nào?" },
    { href: "/tra-cau?q=tsch%C3%BCss", label: "Tra câu: tschüss trong video và podcast" },
  ],
};
