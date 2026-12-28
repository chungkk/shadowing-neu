import type { BlogPost } from "./types";

export const CUM_NEHMEN: BlogPost = {
  slug: "cum-tu-voi-nehmen",
  kind: "cum-tu",
  level: "B2",
  cover: { text: "nehmen", emoji: "✋" },
  title: "10 cụm với nehmen: Rücksicht nehmen, in Kauf nehmen…",
  seoTitle: "Rücksicht nehmen, in Kauf nehmen là gì? 10 cụm nehmen",
  description:
    "Nehmen trong Rücksicht nehmen, in Kauf nehmen, in Anspruch nehmen, auf den Arm nehmen nghĩa là gì? 10 cụm hay gặp, có ví dụ đời thường và bài tập.",
  published: "2027-01-10",
  updated: "2027-01-10",
  answer:
    "Trong các cụm này, **nehmen** không còn là “cầm, lấy”. **Rücksicht nehmen auf** là để ý, nghĩ cho người khác. **Etwas in Kauf nehmen** là chấp nhận điều bất lợi để được việc. **Etwas in Anspruch nehmen** là sử dụng một quyền lợi, dịch vụ. **Jemanden auf den Arm nehmen** là trêu ai đó.",
  sections: [
    {
      id: "ruecksicht",
      heading: "Rücksicht nehmen auf: nghĩ cho người khác",
      blocks: [
        {
          type: "examples",
          items: [
            { de: "Bitte **nehmt Rücksicht auf** {akk:die Nachbarn}, es ist schon spät.", vi: "Các bạn để ý hàng xóm một chút, muộn rồi." },
            { de: "Er raucht überall und **nimmt** auf niemanden **Rücksicht**.", vi: "Ông ấy hút thuốc khắp nơi, chẳng nghĩ cho ai." },
          ],
        },
        {
          type: "text",
          content: "Ở chung cư Đức bạn sẽ gặp chữ này rất nhiều. Người biết nghĩ cho người khác là *rücksichtsvoll*, ngược lại là *rücksichtslos*.",
        },
      ],
    },
    {
      id: "kauf-anspruch",
      heading: "In Kauf nehmen và in Anspruch nehmen",
      blocks: [
        {
          type: "compare",
          leftTitle: "in Kauf nehmen",
          leftItems: ["**chấp nhận** điều không hay", "Sie nimmt {akk:den langen Weg} in Kauf.", "Chị ấy chịu đi xa."],
          rightTitle: "in Anspruch nehmen",
          rightItems: ["**sử dụng** quyền lợi, dịch vụ", "Sie nimmt {akk:Elternzeit} in Anspruch.", "Chị ấy nghỉ chăm con theo chế độ."],
        },
        {
          type: "examples",
          items: [
            { de: "Wer hier wohnen will, muss hohe Mieten in Kauf nehmen.", vi: "Muốn sống ở đây thì phải chấp nhận tiền thuê cao." },
            { de: "Sie können die Beratung kostenlos in Anspruch nehmen.", vi: "Anh/chị có thể dùng dịch vụ tư vấn miễn phí." },
            { de: "Die Arbeit nimmt viel Zeit in Anspruch.", vi: "Công việc này tốn nhiều thời gian.", note: "Chủ ngữ là vật: “chiếm, tốn”" },
          ],
        },
        {
          type: "tip",
          variant: "note",
          title: "In Kauf không phải là mua",
          content: "*Der Kauf* là việc mua. Hãy nghĩ thế này: bạn “mua” điều mình muốn và phải nhận kèm cả phần không thích.",
        },
      ],
    },
    {
      id: "auf-den-arm",
      heading: "Auf den Arm nehmen: bế hay trêu?",
      blocks: [
        {
          type: "text",
          content: "Nghĩa đen là **bế lên tay**, nghĩa bóng là **trêu, nói đùa để lừa**. Nhìn tình huống là biết ngay:",
        },
        {
          type: "examples",
          items: [
            { de: "Papa, nimmst du mich **auf den Arm**?", vi: "Bố bế con nhé?", note: "Em bé nói" },
            { de: "Du hast im Lotto gewonnen? Willst du mich **auf den Arm nehmen**?", vi: "Cậu trúng số á? Trêu tớ đấy à?" },
          ],
        },
      ],
    },
    {
      id: "sau-cum-nua",
      heading: "Sáu cụm nữa nên biết",
      blocks: [
        {
          type: "table",
          headers: ["Cụm", "Nghĩa", "Ví dụ"],
          rows: [
            ["Platz nehmen", "ngồi xuống (lịch sự)", "Nehmen Sie doch bitte Platz."],
            ["Abschied nehmen von + Dat", "chia tay, từ biệt", "Wir mussten von unserem Hund Abschied nehmen."],
            ["etwas ernst nehmen", "coi trọng", "Nimm die Warnung bitte ernst."],
            ["sich Zeit nehmen für + Akk", "dành thời gian", "Danke, dass Sie sich Zeit für mich nehmen."],
            ["Kontakt aufnehmen mit + Dat", "liên lạc", "Bitte nehmen Sie Kontakt mit der Schule auf."],
            ["sich etwas zu Herzen nehmen", "để bụng, ghi nhớ lời ai", "Nimm dir seine Worte nicht so zu Herzen."],
          ],
        },
        {
          type: "tip",
          variant: "warning",
          title: "Aufnehmen thì tách",
          content: "*Kontakt aufnehmen* dùng động từ tách: *Ich nehme morgen Kontakt mit ihr **auf***. Đừng quên *auf* ở cuối câu.",
        },
      ],
    },
    {
      id: "chia-nehmen",
      heading: "Nhớ nehmen đổi nguyên âm",
      blocks: [
        {
          type: "table",
          headers: ["Ngôi, thì", "Dạng"],
          rows: [
            ["ich", "nehme"],
            ["du", "**nimmst**"],
            ["er / sie / es", "**nimmt**"],
            ["Präteritum", "nahm"],
            ["Perfekt", "hat genommen"],
          ],
        },
        {
          type: "text",
          content: "Câu nhờ với *du* cũng đổi: ***Nimm** Rücksicht!* Xem thêm bài [động từ mạnh đổi nguyên âm](/ngu-phap/dong-tu-manh-doi-nguyen-am).",
        },
      ],
    },
  ],
  mistakes: [
    { wrong: "Nimm Rücksicht für deine Schwester!", right: "Nimm Rücksicht auf deine Schwester!", why: "*Rücksicht nehmen* đi với **auf + Akkusativ**." },
    { wrong: "Ich nehme den Lärm im Kauf.", right: "Ich nehme den Lärm in Kauf.", why: "Cụm cố định là **in Kauf**, không có mạo từ." },
    { wrong: "Willst du mich auf dem Arm nehmen?", right: "Willst du mich auf den Arm nehmen?", why: "*Nehmen* có hướng → **Akkusativ**: auf den Arm." },
  ],
  realQuery: { q: "in kauf", intro: "Nghe xem người nói chấp nhận điều gì bất lợi, và để đổi lấy cái gì." },
  quiz: [
    {
      question: "Für den Traumjob nimmt er weniger Geld in ___.",
      options: ["Anspruch", "Kauf", "Arm"],
      answer: 1,
      explanation: "Chấp nhận điều bất lợi → in **Kauf** nehmen.",
    },
    {
      question: "Autofahrer müssen ___ Kinder Rücksicht nehmen.",
      options: ["für", "über", "auf"],
      answer: 2,
      explanation: "Rücksicht nehmen **auf** + Akkusativ.",
    },
    {
      question: "„Du nimmst mich doch auf den Arm!“ Người nói đang nghĩ gì?",
      options: ["Cậu đang trêu tớ", "Cậu bế tớ đi", "Cậu giúp tớ với"],
      answer: 0,
      explanation: "Người lớn nói với nhau thì gần như luôn là nghĩa bóng: **trêu**.",
    },
  ],
  links: [
    { href: "/blog/nomen-verb-verbindungen-la-gi", label: "36 cụm danh từ + động từ hay gặp" },
    { href: "/ngu-phap/dong-tu-manh-doi-nguyen-am", label: "Ngữ pháp: động từ mạnh đổi nguyên âm" },
    { href: "/tra-cau?q=in%20kauf", label: "Tra câu: in Kauf trong video và podcast" },
  ],
};
