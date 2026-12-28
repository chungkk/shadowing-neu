import type { BlogPost } from "./types";

export const SICH_FREUEN: BlogPost = {
  slug: "sich-freuen-auf-hay-uber",
  kind: "phan-biet",
  level: "B1",
  cover: { text: "freuen auf | freuen über", emoji: "📆 🎁" },
  title: "Sich freuen auf hay über?",
  seoTitle: "Sich freuen auf hay über? Cách phân biệt dễ nhớ",
  description:
    "Freuen auf là mong chờ điều sắp tới, freuen über là vui vì điều đã có. Mẹo nhớ, cách dùng darauf và darüber, câu kết email và bài tự kiểm tra.",
  published: "2026-12-31",
  updated: "2026-12-31",
  answer:
    "**Sich freuen auf** là **mong chờ** điều sắp tới: *Ich freue mich auf das Wochenende* (Tớ mong đến cuối tuần). **Sich freuen über** là **vui vì** điều đã có hoặc đã xảy ra: *Ich freue mich über das Geschenk* (Tớ vui vì món quà). Cả hai đều đi với **Akkusativ**.",
  sections: [
    {
      id: "sap-toi-hay-da-co",
      heading: "Sắp tới hay đã có?",
      blocks: [
        {
          type: "compare",
          leftTitle: "auf: chưa tới, đang mong",
          leftItems: ["Ich freue mich **auf** {akk:den Urlaub}.", "Wir freuen uns **auf** {akk:dich}!", "Freust du dich **auf** {akk:die Party}?"],
          rightTitle: "über: có rồi, thấy vui",
          rightItems: ["Ich freue mich **über** {akk:deine Nachricht}.", "Sie freut sich **über** {akk:die gute Note}.", "Er hat sich **über** {akk:den Besuch} gefreut."],
        },
        {
          type: "tip",
          variant: "tip",
          title: "Cùng một món quà, hai thời điểm",
          content: "Trước sinh nhật, bạn *freust dich **auf** die Geschenke*. Mở quà xong, bạn *freust dich **über** die Geschenke*.",
        },
      ],
    },
    {
      id: "darauf-daruber",
      heading: "Khi phía sau là cả một câu",
      blocks: [
        {
          type: "text",
          content: "Không gắn thẳng một câu vào sau *auf* hay *über* được. Dùng **darauf** và **darüber** để giữ chỗ, rồi mới nói tiếp:",
        },
        {
          type: "examples",
          items: [
            { de: "Ich freue mich **darauf**, dich zu sehen.", vi: "Tớ mong được gặp cậu." },
            { de: "Ich freue mich **darüber**, dass du die Prüfung bestanden hast.", vi: "Tớ vui vì cậu đã thi đỗ." },
            { de: "Ich freue mich, dass du da bist.", vi: "Tớ vui vì cậu ở đây.", note: "Nói hằng ngày hay bỏ luôn darüber" },
          ],
        },
        {
          type: "table",
          caption: "Hỏi và đáp",
          headers: ["", "auf", "über"],
          rows: [
            ["Hỏi về vật, việc", "**Worauf** freust du dich?", "**Worüber** freust du dich?"],
            ["Hỏi về người", "**Auf wen** freust du dich?", "**Über wen** freust du dich?"],
            ["Đáp “về chuyện đó”", "Ich freue mich **darauf**.", "Ich freue mich **darüber**."],
          ],
        },
      ],
    },
    {
      id: "email",
      heading: "Câu kết email dùng cả đời",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Ich freue mich **auf** {akk:Ihre Antwort}.", vi: "Tôi mong nhận được trả lời của anh/chị." },
            { de: "Ich freue mich **auf** {akk:ein persönliches Gespräch}.", vi: "Tôi mong có dịp gặp trực tiếp.", note: "Câu quen thuộc cuối thư xin việc" },
            { de: "**Über** {akk:eine kurze Rückmeldung} würde ich mich freuen.", vi: "Nếu anh/chị phản hồi giúp, tôi sẽ rất vui.", note: "Lịch sự, không gây áp lực. Ở đây dùng über" },
          ],
        },
        {
          type: "text",
          content:
            "Câu cuối dùng *über* vì ý là “nếu có phản hồi thì tôi sẽ vui vì nó”. *Würde* làm câu mềm hơn, xem bài [Konjunktiv 2](/ngu-phap/konjunktiv-2-gia-dinh-va-lich-su).",
        },
      ],
    },
    {
      id: "chia",
      heading: "Đừng quên mich, dich, sich",
      blocks: [
        {
          type: "table",
          headers: ["Ngôi", "sich freuen"],
          rows: [
            ["ich", "freue **mich**"],
            ["du", "freust **dich**"],
            ["er / sie / es", "freut **sich**"],
            ["wir", "freuen **uns**"],
            ["ihr", "freut **euch**"],
            ["sie / Sie", "freuen **sich**"],
          ],
        },
        {
          type: "text",
          content: "Tiếng Việt chỉ nói “tôi vui”, nên người mình hay bỏ quên từ này. Nó luôn phải có. Vị trí của nó trong câu nằm ở bài [động từ phản thân](/ngu-phap/dong-tu-phan-than-reflexive-verben).",
        },
      ],
    },
    {
      id: "cau-gan-giong",
      heading: "Mấy câu gần giống",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Ich freue mich **für** dich!", vi: "Mừng cho cậu!", note: "für = vui thay cho người khác" },
            { de: "**Freut mich**!", vi: "Rất vui được gặp!", note: "Nói khi mới làm quen" },
            { de: "**Das freut mich**.", vi: "Tớ mừng vì chuyện đó.", note: "Đáp lại khi nghe tin vui" },
          ],
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Ich freue auf das Wochenende.", right: "Ich freue mich auf das Wochenende.", why: "Thiếu **mich**." },
    { wrong: "Ich freue mich über den Urlaub nächste Woche.", right: "Ich freue mich auf den Urlaub nächste Woche.", why: "Tuần sau mới đi, đang mong → **auf**." },
    { wrong: "Ich freue mich auf dem Urlaub.", right: "Ich freue mich auf den Urlaub.", why: "Ở đây *auf* luôn đi với **Akkusativ**, không cần xét “ở đâu, đi đâu”." },
  ],
  realQuery: { q: "ich freue mich", intro: "Nghe từng câu và tự hỏi: người nói đang mong chờ hay đang vui vì điều đã có?" },
  quiz: [
    {
      question: "Danke für die Blumen! Ich habe mich sehr ___ gefreut.",
      options: ["darauf", "darüber", "dafür"],
      answer: 1,
      explanation: "Hoa đã nhận rồi → **darüber**.",
    },
    {
      question: "Die Kinder freuen sich ___ Weihnachten. (còn hai tuần nữa)",
      options: ["auf", "über", "für"],
      answer: 0,
      explanation: "Chưa tới, đang mong → **auf**.",
    },
    {
      question: "___ freust du dich am meisten? – Auf das Essen!",
      options: ["Worüber", "Wofür", "Worauf"],
      answer: 2,
      explanation: "Câu đáp có *auf* → **Worauf**.",
    },
  ],
  links: [
    { href: "/ngu-phap/dong-tu-phan-than-reflexive-verben", label: "Ngữ pháp: động từ phản thân" },
    { href: "/blog/phan-biet-seit-va-vor", label: "Seit và vor khác nhau thế nào?" },
    { href: "/tra-cau?q=freue%20mich", label: "Tra câu: freue mich trong video và podcast" },
  ],
};
