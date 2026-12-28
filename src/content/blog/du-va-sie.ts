import type { BlogPost } from "./types";

export const DU_SIE: BlogPost = {
  slug: "du-va-sie-trong-tieng-duc",
  kind: "tinh-huong",
  level: "A2",
  cover: { text: "du | Sie", emoji: "😄 👔" },
  title: "Du và Sie: khi nào xưng thế nào?",
  seoTitle: "Du và Sie trong tiếng Đức: khi nào dùng từ nào?",
  description:
    "Gọi sếp, hàng xóm, bác sĩ hay bạn cùng lớp là du hay Sie? Cách chọn an toàn, ai được mời chuyển sang du, câu nói sẵn và cách chữa khi lỡ gọi nhầm.",
  published: "2026-12-30",
  updated: "2026-12-30",
  answer:
    "**Du** dùng với bạn bè, gia đình, trẻ em và người đã đồng ý xưng du. **Sie** dùng với người lớn chưa quen, ở cơ quan, phòng khám, cửa hàng. **Không chắc thì nói Sie** và chờ người kia mời chuyển: *Wollen wir uns duzen?*",
  sections: [
    {
      id: "chon",
      heading: "Chọn nhanh theo nơi",
      blocks: [
        {
          type: "table",
          headers: ["Ở đâu, với ai", "Thường dùng"],
          rows: [
            ["Bạn bè, gia đình, trẻ em", "**du**"],
            ["Bạn cùng lớp, sinh viên với nhau", "**du**"],
            ["Phòng tập, câu lạc bộ thể thao", "**du**"],
            ["Đồng nghiệp", "Tuỳ công ty. Nghe mọi người gọi nhau rồi theo."],
            ["Hàng xóm lớn tuổi, phụ huynh của bạn con", "**Sie**, đến khi có người mời du"],
            ["Bác sĩ, cơ quan, ngân hàng, cảnh sát", "**Sie**"],
          ],
        },
        {
          type: "text",
          content:
            "Khác với tiếng Việt, ở đây **tuổi không phải yếu tố chính** mà là độ thân. Anh nhân viên trẻ hơn bạn mười tuổi vẫn là *Sie*. Còn bà cụ trong nhóm hát có thể là *du* ngay buổi đầu.",
        },
      ],
    },
    {
      id: "moi-du",
      heading: "Chuyển từ Sie sang du",
      blocks: [
        {
          type: "text",
          content: "Theo phép lịch sự, người **lớn tuổi hơn** hoặc **cấp trên** là người mời. Bạn trẻ hơn hoặc mới vào làm thì cứ chờ.",
        },
        {
          type: "examples",
          items: [
            { de: "Wollen wir uns **duzen**? Ich bin Thomas.", vi: "Mình xưng du nhé? Tôi là Thomas." },
            { de: "Gern! Ich bin Minh.", vi: "Vâng ạ! Em là Minh.", note: "Đáp lại bằng tên gọi của mình" },
            { de: "Wir **duzen** uns hier alle.", vi: "Ở đây mọi người đều xưng du." },
            { de: "Ich würde lieber beim **Sie** bleiben.", vi: "Tôi muốn giữ cách xưng Sie hơn.", note: "Từ chối lịch sự, không có gì xấu" },
          ],
        },
        {
          type: "tip",
          variant: "note",
          title: "Đã du thì không quay lại Sie",
          content: "Khi hai người đã xưng *du* mà đột nhiên đổi về *Sie*, người kia sẽ thấy như bạn đang giận hoặc muốn giữ khoảng cách.",
        },
      ],
    },
    {
      id: "dong-tu",
      heading: "Đổi cách xưng thì đổi cả động từ",
      blocks: [
        {
          type: "table",
          headers: ["", "du", "Sie"],
          rows: [
            ["Tên bạn là gì?", "Wie heißt **du**?", "Wie heißen **Sie**?"],
            ["Bạn khoẻ không?", "Wie geht es **dir**?", "Wie geht es **Ihnen**?"],
            ["Tôi hiểu bạn.", "Ich verstehe **dich**.", "Ich verstehe **Sie**."],
            ["Đây là túi của bạn à?", "Ist das **deine** Tasche?", "Ist das **Ihre** Tasche?"],
            ["Mời bạn vào!", "**Komm** rein!", "**Kommen Sie** rein!"],
          ],
        },
        {
          type: "text",
          content:
            "Nói với **nhiều người** mà bạn xưng du với từng người thì dùng **ihr**: *Habt ihr Zeit?* Còn *Sie* thì một hay nhiều người đều như nhau. Bảng đầy đủ ở bài [đại từ nhân xưng](/ngu-phap/dai-tu-nhan-xung-personalpronomen).",
        },
        {
          type: "tip",
          variant: "warning",
          title: "Sie, Ihnen, Ihr luôn viết hoa",
          content: "Khi viết cho người bạn xưng Sie, ba từ này viết hoa ở mọi chỗ trong câu. Viết thường thì *sie* thành “cô ấy” hoặc “họ”.",
        },
      ],
    },
    {
      id: "chao-ten",
      heading: "Gọi tên cho khớp",
      blocks: [
        {
          type: "list",
          items: [
            "**Sie** đi với **Herr / Frau + họ**: *Guten Tag, Frau Schneider!*",
            "**du** đi với **tên**: *Hallo, Anna!*",
            "Ở một số công ty bạn sẽ gặp kiểu trộn **tên + Sie**: *Anna, können Sie mir kurz helfen?*",
          ],
        },
        {
          type: "text",
          content: "Tên người Việt hay làm người Đức lúng túng, không biết đâu là họ. Bạn có thể nói luôn: *Mein Nachname ist Nguyen, mein Vorname ist Minh.*",
        },
      ],
    },
    {
      id: "lo-nham",
      heading: "Lỡ gọi nhầm thì sao?",
      blocks: [
        {
          type: "text",
          content: "Người Đức biết bạn đang học, hầu như không ai để bụng. Sửa một câu là xong:",
        },
        {
          type: "examples",
          items: [
            { de: "Entschuldigung, ich meinte natürlich **Sie**.", vi: "Xin lỗi, ý tôi là Sie ạ." },
            { de: "Sagen wir **du** oder **Sie**?", vi: "Mình xưng du hay Sie nhỉ?", note: "Không chắc thì hỏi thẳng" },
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Riêng với cảnh sát thì luôn dùng Sie",
          content: "Cố tình gọi cảnh sát là *du* có thể bị xem là xúc phạm.",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Guten Tag, Frau Anna!", right: "Guten Tag, Frau Schneider!", why: "Sau *Frau / Herr* là **họ**, không phải tên gọi như “cô Lan” trong tiếng Việt." },
    { wrong: "Wie heißt Sie?", right: "Wie heißen Sie?", why: "*Sie* luôn đi với động từ đuôi **-en**." },
    { wrong: "Können Sie mir dein Handy geben?", right: "Können Sie mir Ihr Handy geben?", why: "Đã dùng *Sie* thì “của bạn” là **Ihr**, đừng trộn hai kiểu xưng." },
  ],
  realQuery: { q: "duzen", intro: "Người Đức cũng hay bàn chuyện này. Nghe họ nói về duzen:" },
  quiz: [
    {
      question: "Bạn gọi điện đến phòng khám. Bạn nói:",
      options: ["Kannst du mir helfen?", "Können Sie mir helfen?", "Könnt ihr mir helfen?"],
      answer: 1,
      explanation: "Người lạ, nơi làm việc → **Sie**.",
    },
    {
      question: "Sếp nói: „Wollen wir uns duzen? Ich bin Petra.“ Bạn đáp:",
      options: ["Gern, ich bin Minh.", "Danke, Frau Petra.", "Wie heißen Sie?"],
      answer: 0,
      explanation: "Nhận lời và nói tên của mình.",
    },
    {
      question: "Wie geht es ___, Herr Weber?",
      options: ["dir", "Sie", "Ihnen"],
      answer: 2,
      explanation: "*Es geht* đi với Dativ: Sie → **Ihnen**.",
    },
  ],
  links: [
    { href: "/blog/bitte-nghia-la-gi", label: "Bitte nghĩa là gì? 6 cách dùng hằng ngày" },
    { href: "/ngu-phap/dai-tu-nhan-xung-personalpronomen", label: "Ngữ pháp: đại từ nhân xưng" },
    { href: "/tra-cau?q=duzen", label: "Tra câu: duzen trong video và podcast" },
  ],
};
