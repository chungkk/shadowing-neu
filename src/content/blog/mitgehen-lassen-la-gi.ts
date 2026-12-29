import type { BlogPost } from "./types";

export const MITGEHEN_LASSEN: BlogPost = {
  slug: "mitgehen-lassen-la-gi",
  kind: "cum-tu",
  level: "B2",
  cover: { text: "mitgehen lassen", emoji: "🤏" },
  title: "“Etwas mitgehen lassen” nghĩa là gì?",
  seoTitle: "Mitgehen lassen nghĩa là gì? Khác klauen thế nào?",
  description:
    "“Etwas mitgehen lassen” nghe như cho đồ vật đi cùng, thật ra là cuỗm đồ của người khác. Xem cách dùng, thì Perfekt dễ sai và khác gì klauen, mitnehmen.",
  published: "2026-12-29",
  updated: "2026-12-29",
  answer:
    "**Etwas mitgehen lassen** nghĩa là **cuỗm, tiện tay lấy trộm** một thứ của người khác: *Er hat einen Löffel mitgehen lassen* (Anh ta cuỗm mất một cái thìa). Đây là cách nói tránh trong văn nói, nghe nhẹ và hơi hóm hỉnh, nhưng việc được kể vẫn là **ăn trộm**.",
  sections: [
    {
      id: "nghia",
      heading: "“Cho đi cùng” sao lại thành ăn trộm?",
      blocks: [
        {
          type: "text",
          content:
            "Ghép từng chữ thì *mitgehen* là đi cùng, *lassen* là để cho. Người nói làm như cái thìa tự muốn theo về, còn mình chỉ “để cho nó đi cùng”. Cách nói này giống tiếng Việt hay đùa là đồ vật “không cánh mà bay”, chỉ khác là ở đây nói rõ ai lấy.",
        },
        {
          type: "examples",
          items: [
            { de: "Jemand hat {akk:meinen Regenschirm} **mitgehen lassen**.", vi: "Ai đó cuỗm mất cái ô của tớ rồi." },
            { de: "Viele Gäste **lassen** im Hotel {akk:ein Handtuch} **mitgehen**.", vi: "Nhiều khách ở khách sạn tiện tay lấy luôn cái khăn." },
            { de: "Hast du {akk:den Kuli} etwa **mitgehen lassen**?", vi: "Đừng bảo là cậu cuỗm cái bút đấy nhé?", note: "der Kuli = bút bi; etwa cho thấy người hỏi ngạc nhiên" },
          ],
        },
        {
          type: "text",
          content:
            "Cụm này hợp nhất với thứ **cầm đi được** và lấy lúc không ai để ý: bút, cốc, khăn, đồ trong cửa hàng. Báo chí cũng dùng khi đưa tin trộm cắp, kể cả khi đồ bị lấy có giá trị lớn.",
        },
      ],
    },
    {
      id: "cac-thi",
      heading: "Chia ở các thì: Perfekt dễ sai nhất",
      blocks: [
        {
          type: "rule",
          title: "Công thức",
          formula: "{nom:jemand} + lässt + {akk:etwas} + mitgehen",
          note: "Chia **lassen**, còn *mitgehen* giữ nguyên và đứng cuối câu. Món đồ bị lấy ở **Akkusativ**.",
        },
        {
          type: "table",
          headers: ["Thì", "Ví dụ"],
          rows: [
            ["Präsens", "Er **lässt** eine Tasse **mitgehen**."],
            ["Präteritum", "Er **ließ** eine Tasse **mitgehen**."],
            ["Perfekt", "Er **hat** eine Tasse **mitgehen lassen**."],
            ["Plusquamperfekt", "Er **hatte** eine Tasse **mitgehen lassen**."],
            ["Nguyên thể có zu", "Er versuchte, eine Tasse **mitgehen zu lassen**."],
          ],
        },
        {
          type: "text",
          content:
            "Ở Perfekt có hai điểm cần nhớ. Trợ động từ là **haben**, vì động từ chính ở đây là *lassen*, dù *mitgehen* đứng riêng thì đi với *sein*. Và *lassen* giữ nguyên thể, không đổi thành *gelassen*, vì trước nó đã có một động từ khác. Phần này có giải thích thêm ở bài [werden và lassen](/ngu-phap/dong-tu-werden-va-lassen).",
        },
        {
          type: "tip",
          variant: "note",
          title: "Trong câu phụ",
          content:
            "*Hat* đứng **trước** hai động từ nguyên thể, không đứng cuối câu: *Ich glaube, dass er die Tasse **hat mitgehen lassen**.* (Tớ nghĩ là anh ta cuỗm cái cốc rồi.)",
        },
      ],
    },
    {
      id: "so-sanh",
      heading: "Khác gì klauen, stehlen và mitnehmen?",
      blocks: [
        {
          type: "table",
          headers: ["Từ", "Sắc thái", "Dùng khi"],
          rows: [
            ["**mitnehmen**", "Trung tính: mang theo", "Lấy đồ của mình, hoặc đồ được phép lấy"],
            ["**mitgehen lassen**", "Nói tránh, hơi hóm hỉnh", "Kể chuyện ai đó tiện tay lấy trộm"],
            ["**klauen**", "Văn nói, nói thẳng", "Bạn bè, đời thường: bị mất xe, mất ví"],
            ["**stehlen**", "Chuẩn, dùng được ở mọi nơi", "Báo công an, viết thư, làm giấy tờ"],
          ],
        },
        {
          type: "examples",
          items: [
            { de: "Darf ich {akk:den Prospekt} **mitnehmen**?", vi: "Tôi lấy tờ giới thiệu này về được không?" },
            { de: "{dat:Mir} wurde {nom:das Fahrrad} **geklaut**.", vi: "Tớ bị mất trộm xe đạp." },
            { de: "{dat:Mir} wurde {nom:der Geldbeutel} **gestohlen**.", vi: "Tôi bị lấy trộm ví.", note: "Câu nên dùng khi đi trình báo" },
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Đừng đùa nhầm chỗ",
          content:
            "Câu này nghe vui, nhưng nói ai *hat etwas mitgehen lassen* tức là nói người đó ăn trộm. Với đồng nghiệp hay người chưa thân, khi chưa chắc thì nên hỏi: *Haben Sie vielleicht meinen Stift gesehen?* (Anh/chị có thấy cái bút của tôi không?)",
        },
      ],
    },
    {
      id: "nghia-den",
      heading: "Khi mitgehen lassen chỉ là “cho đi cùng”",
      blocks: [
        {
          type: "text",
          content:
            "Nếu sau *lassen* là **người**, câu thường mang nghĩa đen: cho phép ai đi cùng. Nhìn xem đối tượng là người hay đồ vật là phân biệt được.",
        },
        {
          type: "compare",
          leftTitle: "Người → cho đi cùng",
          leftItems: ["*Sie lässt **ihren Bruder** mitgehen.*", "Cô ấy cho em trai đi cùng."],
          rightTitle: "Đồ vật → cuỗm mất",
          rightItems: ["*Sie lässt **eine Flasche Wein** mitgehen.*", "Cô ấy cuỗm một chai rượu vang."],
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Er hat die Tasse mitgehen gelassen.", right: "Er hat die Tasse mitgehen lassen.", why: "Có động từ khác đi cùng thì *lassen* giữ **nguyên thể** ở Perfekt." },
    { wrong: "Er ist die Tasse mitgehen lassen.", right: "Er hat die Tasse mitgehen lassen.", why: "Động từ chính là *lassen* → dùng **haben**." },
    { wrong: "Ich habe meine Jacke mitgehen lassen.", right: "Ich habe meine Jacke mitgenommen.", why: "Mang theo đồ **của mình** thì dùng *mitnehmen*. *Mitgehen lassen* là lấy trộm." },
  ],
  realQuery: { q: "mitgehen lassen", intro: "Cụm này ở ngoài đời nghe thế nào? Nghe và để ý *lassen* luôn giữ nguyên thể:" },
  quiz: [
    {
      question: "„Jemand hat meinen Kuli mitgehen lassen.“ nghĩa là:",
      options: ["Ai đó cho tớ mượn bút.", "Ai đó cuỗm bút của tớ.", "Ai đó để quên bút ở chỗ tớ."],
      answer: 1,
      explanation: "**Etwas mitgehen lassen** = tiện tay lấy trộm.",
    },
    {
      question: "Sie hat im Hotel ein Handtuch mitgehen ___.",
      options: ["lassen", "gelassen", "lässt"],
      answer: 0,
      explanation: "Đi cùng *mitgehen* nên giữ nguyên thể: **lassen**.",
    },
    {
      question: "Bạn bị trộm ví và đi báo công an. Từ nào hợp nhất?",
      options: ["mitgehen lassen", "mitnehmen", "stehlen"],
      answer: 2,
      explanation: "**Stehlen** là từ chuẩn, rõ nghĩa. *Mitgehen lassen* nghe như đùa, còn *mitnehmen* không nói rõ là trộm.",
    },
  ],
  links: [
    { href: "/ngu-phap/dong-tu-werden-va-lassen", label: "Ngữ pháp: werden và lassen" },
    { href: "/blog/das-ist-mir-wurst-nghia-la-gi", label: "“Das ist mir wurst” nghĩa là gì?" },
    { href: "/tra-cau?q=mitgehen%20lassen", label: "Tra câu: mitgehen lassen trong video" },
  ],
};
