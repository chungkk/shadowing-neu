import type { CamNangSource } from "./cam-nang-types";

export type NewcomerLang = "vi" | "en" | "de";

export type LocalizedText = {
  vi: string;
  en: string;
  de: string;
};

export type NewcomerTask = {
  id: string;
  title: LocalizedText;
  detail: LocalizedText;
  laws: string[];
  articleId: string;
  guideLabel: LocalizedText;
  templateId?: string;
  templateLabel?: LocalizedText;
  aiQuestion: LocalizedText;
};

export type NewcomerPhase = {
  id: string;
  title: LocalizedText;
  tasks: NewcomerTask[];
};

export type NewcomerReminder = {
  id: string;
  text: LocalizedText;
  laws: string[];
  href: string;
  external?: boolean;
  actionLabel: LocalizedText;
  secondaryHref?: string;
  secondaryExternal?: boolean;
  secondaryLabel?: LocalizedText;
};

export const NEWCOMER_LAST_CHECKED = "10/2026";

export const NEWCOMER_UI: Record<
  NewcomerLang,
  {
    pageTitle: string;
    pageSub: string;
    progress: (done: number, total: number) => string;
    filterAll: string;
    filterTodo: string;
    filterDone: string;
    reset: string;
    legalBasis: string;
    readGuide: string;
    openTemplate: string;
    askAi: string;
    remindersHeading: string;
    sourcesHeading: string;
    askAiCta: string;
    disclaimer: string;
    tierLaw: string;
    tierOfficial: string;
    tierTrusted: string;
    emptyFilter: string;
    savedLocally: string;
  }
> = {
  vi: {
    pageTitle: "Việc cần làm khi mới đến Đức",
    pageSub: "Xếp theo thứ tự nên làm. Đánh dấu từng việc khi xong; mỗi việc có hướng dẫn chi tiết.",
    progress: (d, t) => `${d}/${t} việc đã xong`,
    filterAll: "Tất cả",
    filterTodo: "Chưa làm",
    filterDone: "Đã xong",
    reset: "Đặt lại",
    legalBasis: "Cơ sở pháp lý:",
    readGuide: "Xem hướng dẫn",
    openTemplate: "Mẫu đơn / tờ khai",
    askAi: "Hỏi AI",
    remindersHeading: "Cần nhớ",
    sourcesHeading: `Nguồn đối chiếu · Stand ${NEWCOMER_LAST_CHECKED}`,
    askAiCta: "Hỏi AI về trường hợp của bạn",
    disclaimer: "Thông tin chung, không phải tư vấn pháp lý cho trường hợp riêng. Quy định cụ thể có thể khác nhau giữa các thành phố.",
    tierLaw: "Luật",
    tierOfficial: "Chính thức",
    tierTrusted: "Uy tín",
    emptyFilter: "Không có mục nào trong bộ lọc này.",
    savedLocally: "Tiến độ được lưu cục bộ trên trình duyệt của bạn.",
  },
  en: {
    pageTitle: "Your first steps in Germany",
    pageSub: "In the order to do them. Tick each task when it is done; every task has a detailed guide.",
    progress: (d, t) => `${d} of ${t} done`,
    filterAll: "All",
    filterTodo: "To do",
    filterDone: "Done",
    reset: "Reset",
    legalBasis: "Legal basis:",
    readGuide: "Read the guide",
    openTemplate: "Form / letter template",
    askAi: "Ask AI",
    remindersHeading: "Keep in mind",
    sourcesHeading: `Sources · Stand ${NEWCOMER_LAST_CHECKED}`,
    askAiCta: "Ask AI about your situation",
    disclaimer: "General information, not legal advice for your individual case. Exact rules can differ between cities.",
    tierLaw: "Law",
    tierOfficial: "Official",
    tierTrusted: "Trusted",
    emptyFilter: "No tasks match this filter.",
    savedLocally: "Progress is saved locally in your browser.",
  },
  de: {
    pageTitle: "Erste Schritte in Deutschland",
    pageSub: "In der Reihenfolge, in der Sie sie erledigen sollten. Haken Sie jede Aufgabe ab; zu jeder gibt es eine ausführliche Anleitung.",
    progress: (d, t) => `${d} von ${t} erledigt`,
    filterAll: "Alle",
    filterTodo: "Offen",
    filterDone: "Erledigt",
    reset: "Zurücksetzen",
    legalBasis: "Rechtsgrundlage:",
    readGuide: "Zur Anleitung",
    openTemplate: "Formular / Musterbrief",
    askAi: "KI fragen",
    remindersHeading: "Wichtig zu wissen",
    sourcesHeading: `Quellen · Stand ${NEWCOMER_LAST_CHECKED}`,
    askAiCta: "KI zu Ihrer Situation fragen",
    disclaimer: "Allgemeine Informationen, keine Rechtsberatung im Einzelfall. Die Regeln können je nach Stadt abweichen.",
    tierLaw: "Gesetz",
    tierOfficial: "Offiziell",
    tierTrusted: "Vertrauenswürdig",
    emptyFilter: "Keine Aufgaben in diesem Filter.",
    savedLocally: "Ihr Fortschritt wird lokal in Ihrem Browser gespeichert.",
  },
};

export const NEWCOMER_PHASES: NewcomerPhase[] = [
  {
    id: "first-2-weeks",
    title: {
      vi: "Trong 2 tuần đầu",
      en: "In the first 2 weeks",
      de: "In den ersten 2 Wochen",
    },
    tasks: [
      {
        id: "anmeldung",
        title: {
          vi: "Đăng ký địa chỉ (Anmeldung)",
          en: "Register your address (Anmeldung)",
          de: "Wohnung anmelden",
        },
        detail: {
          vi: "Bắt buộc trong 2 tuần sau khi dọn vào, tại Bürgeramt. Xin chủ nhà giấy Wohnungsgeberbestätigung trước và đặt lịch sớm, vì nhiều nơi kín lịch.",
          en: "Required within 2 weeks of moving in, at the Bürgeramt. Get the Wohnungsgeberbestätigung from your landlord first and book early, as many offices are booked out.",
          de: "Pflicht innerhalb von 2 Wochen nach dem Einzug beim Bürgeramt. Holen Sie vorher die Wohnungsgeberbestätigung und buchen Sie früh einen Termin, viele Ämter sind ausgebucht.",
        },
        laws: ["§ 17 Abs. 1 BMG", "§ 19 Abs. 1 BMG"],
        articleId: "anmeldung",
        guideLabel: {
          vi: "Đăng ký cư trú",
          en: "Registering your address",
          de: "Anmeldung der Wohnung",
        },
        templateId: "to-khai-anmeldung",
        templateLabel: {
          vi: "Tờ khai Anmeldung",
          en: "Anmeldung form guide",
          de: "Anmeldeformular",
        },
        aiQuestion: {
          vi: "Tôi mới sang Đức cần làm đăng ký địa chỉ (Anmeldung) thì chuẩn bị giấy tờ gì và xử lý thế nào nếu hết lịch hẹn?",
          en: "I just arrived in Germany and need to do my Anmeldung. What documents do I need and what if there are no appointments?",
          de: "Ich bin neu in Deutschland und muss meine Wohnung anmelden. Welche Unterlagen brauche ich und was mache ich, wenn es keine Termine gibt?",
        },
      },
      {
        id: "krankenkasse",
        title: {
          vi: "Chọn Krankenkasse",
          en: "Choose a Krankenkasse",
          de: "Krankenkasse wählen",
        },
        detail: {
          vi: "Ai sống ở Đức cũng phải có bảo hiểm y tế. Azubi và người đi làm tự chọn một Krankenkasse rồi báo ngay cho Betrieb; quá 2 tuần thì Betrieb tự đăng ký cho bạn.",
          en: "Everyone living in Germany needs health insurance. Trainees and employees choose a Krankenkasse and tell their employer at once; after 2 weeks the employer registers them itself.",
          de: "Wer in Deutschland wohnt, muss krankenversichert sein. Azubis und Beschäftigte wählen eine Krankenkasse und melden sie sofort dem Betrieb; nach 2 Wochen meldet der Betrieb Sie selbst an.",
        },
        laws: ["§ 193 Abs. 3 VVG", "§ 5 Abs. 1 SGB V", "§ 175 Abs. 3 SGB V"],
        articleId: "krankenversicherung",
        guideLabel: {
          vi: "Bảo hiểm y tế: ai phải có, chọn Kasse thế nào",
          en: "Health insurance: who needs it and how to choose a Kasse",
          de: "Krankenversicherung: Pflicht und Wahl der Krankenkasse",
        },
        templateId: "to-khai-krankenkasse",
        templateLabel: {
          vi: "Tờ khai đăng ký Krankenkasse",
          en: "Krankenkasse form guide",
          de: "Krankenkassen-Antrag",
        },
        aiQuestion: {
          vi: "Mới sang Đức làm Azubi hoặc đi làm thì nên chọn Krankenkasse thế nào và đăng ký ra sao?",
          en: "How do I choose and register with a Krankenkasse as a new arrival in Germany?",
          de: "Wie wähle ich als Neuankömmling in Deutschland eine Krankenkasse aus und melde mich an?",
        },
      },
      {
        id: "notruf",
        title: {
          vi: "Lưu số khẩn cấp",
          en: "Save the emergency numbers",
          de: "Notrufnummern speichern",
        },
        detail: {
          vi: "112: cấp cứu và cứu hoả. 110: cảnh sát. 116117: bác sĩ trực khi phòng khám đã đóng cửa.",
          en: "112: ambulance and fire brigade. 110: police. 116117: on-call doctor when practices are closed.",
          de: "112: Rettungsdienst und Feuerwehr. 110: Polizei. 116117: ärztlicher Bereitschaftsdienst, wenn die Praxen geschlossen sind.",
        },
        laws: ["§ 164 TKG"],
        articleId: "notruf-nummern",
        guideLabel: {
          vi: "Gọi khẩn cấp: 112, 110 và 116117",
          en: "Emergency numbers: 112, 110 and 116117",
          de: "Notrufnummern: 112, 110 und 116117",
        },
        aiQuestion: {
          vi: "Khi nào gọi 112, khi nào gọi 110 và khi nào gọi 116117 ở Đức?",
          en: "When should I call 112, 110, or 116117 in Germany?",
          de: "Wann rufe ich in Deutschland 112, 110 oder 116117 an?",
        },
      },
      {
        id: "sim",
        title: {
          vi: "Mua SIM điện thoại",
          en: "Get a SIM card",
          de: "SIM-Karte besorgen",
        },
        detail: {
          vi: "SIM trả trước (Prepaid) phải xác minh bằng hộ chiếu hoặc thẻ cư trú. Hợp đồng trả sau có thể ràng buộc tới 24 tháng: đọc kỹ trước khi ký.",
          en: "A prepaid SIM must be verified with your passport or residence permit. Contracts can bind you for up to 24 months, so read them before you sign.",
          de: "Für eine Prepaid-Karte muss Ihre Identität mit Pass oder Aufenthaltstitel geprüft werden. Laufzeitverträge können bis zu 24 Monate binden – lesen Sie vor dem Unterschreiben genau.",
        },
        laws: ["§ 172 Abs. 2 TKG", "§ 56 Abs. 1 TKG"],
        articleId: "handy-internetvertrag",
        guideLabel: {
          vi: "Hợp đồng điện thoại và Internet: ký và hủy",
          en: "Mobile and internet contracts: signing and cancelling",
          de: "Handy- und Internetvertrag: abschließen und kündigen",
        },
        aiQuestion: {
          vi: "Mua SIM điện thoại trả trước và ký hợp đồng mạng ở Đức cần lưu ý gì để không bị ràng buộc?",
          en: "What should I watch out for when buying a prepaid SIM or signing a mobile contract in Germany?",
          de: "Worauf muss ich beim Kauf einer Prepaid-SIM oder beim Abschluss eines Handyvertrags in Deutschland achten?",
        },
      },
    ],
  },
  {
    id: "first-month",
    title: {
      vi: "Trong tháng đầu",
      en: "In the first month",
      de: "Im ersten Monat",
    },
    tasks: [
      {
        id: "aufenthaltstitel",
        title: {
          vi: "Xin thẻ cư trú trước khi visa hết hạn",
          en: "Apply for your residence permit before your visa expires",
          de: "Aufenthaltserlaubnis vor Ablauf des Visums beantragen",
        },
        detail: {
          vi: "Xem ngày hết hạn trên visa và liên hệ Ausländerbehörde ngay sau Anmeldung, vì lịch hẹn thường kín nhiều tuần. Nộp đơn trước ngày đó thì visa vẫn được coi là còn hiệu lực trong lúc chờ quyết định.",
          en: "Check the expiry date on your visa and contact the Ausländerbehörde right after your Anmeldung, as appointments are often weeks away. If you apply before that date, your visa counts as valid until the decision.",
          de: "Prüfen Sie das Ablaufdatum Ihres Visums und melden Sie sich gleich nach der Anmeldung bei der Ausländerbehörde, Termine sind oft wochenlang ausgebucht. Beantragen Sie vor diesem Datum, gilt das Visum bis zur Entscheidung als fortbestehend.",
        },
        laws: ["§ 81 Abs. 4 AufenthG"],
        articleId: "verlaengerung",
        guideLabel: {
          vi: "Gia hạn thẻ cư trú",
          en: "Renewing your residence permit",
          de: "Aufenthaltstitel verlängern",
        },
        templateId: "xin-lich-gia-han-the",
        templateLabel: {
          vi: "Mẫu thư xin lịch gia hạn thẻ",
          en: "Appointment request letter",
          de: "Terminanfrage Ausländerbehörde",
        },
        aiQuestion: {
          vi: "Visa D của tôi sắp hết hạn, tôi cần nộp đơn xin thẻ cư trú tại Ausländerbehörde như thế nào để giữ quyền cư trú?",
          en: "My national visa is expiring soon. How do I apply for my residence permit at the Ausländerbehörde to keep my stay legal?",
          de: "Mein Visum läuft bald ab. Wie beantrage ich rechtzeitig den Aufenthaltstitel bei der Ausländerbehörde?",
        },
      },
      {
        id: "bankkonto",
        title: {
          vi: "Mở tài khoản ngân hàng",
          en: "Open a bank account",
          de: "Girokonto eröffnen",
        },
        detail: {
          vi: "Lương, tiền nhà và bảo hiểm đều trả qua tài khoản. Ai cư trú hợp pháp ở EU cũng có quyền mở Basiskonto; ngân hàng thường hỏi hộ chiếu và Meldebestätigung.",
          en: "Wages, rent and insurance all go through an account. Everyone living legally in the EU has the right to a Basiskonto; banks usually ask for your passport and Meldebestätigung.",
          de: "Lohn, Miete und Versicherungen laufen über das Konto. Wer sich rechtmäßig in der EU aufhält, hat Anspruch auf ein Basiskonto; Banken fragen meist nach Pass und Meldebestätigung.",
        },
        laws: ["§ 31 Abs. 1 ZKG"],
        articleId: "basiskonto-sperrkonto",
        guideLabel: {
          vi: "Tài khoản ngân hàng và Sperrkonto",
          en: "Bank account and blocked account",
          de: "Bankkonto und Sperrkonto",
        },
        templateId: "de-nghi-mo-tai-khoan-basiskonto",
        templateLabel: {
          vi: "Đơn đề nghị mở Basiskonto",
          en: "Basiskonto application letter",
          de: "Antrag auf Basiskonto",
        },
        aiQuestion: {
          vi: "Mới sang Đức muốn mở tài khoản ngân hàng (Girokonto hoặc Basiskonto) cần giấy tờ gì?",
          en: "What documents do I need to open a Girokonto or Basiskonto in Germany?",
          de: "Welche Unterlagen brauche ich, um in Deutschland ein Girokonto oder Basiskonto zu eröffnen?",
        },
      },
      {
        id: "steuer-id",
        title: {
          vi: "Nhận Steuer-ID",
          en: "Get your tax ID",
          de: "Steuer-ID erhalten",
        },
        detail: {
          vi: "Sau Anmeldung, Bundeszentralamt für Steuern tự gửi Steuer-ID qua bưu điện, thường sau vài tuần, nên hãy ghi tên lên hộp thư. Đưa số này cho Betrieb ngay; thiếu nó, lương có thể bị trừ thuế theo Steuerklasse VI, mức cao nhất.",
          en: "After the Anmeldung, the Bundeszentralamt für Steuern posts your tax ID, usually within a few weeks, so put your name on the mailbox. Give the number to your employer at once; without it, tax may be deducted at Steuerklasse VI, the highest.",
          de: "Nach der Anmeldung schickt das Bundeszentralamt für Steuern Ihre Steuer-ID per Post, meist nach einigen Wochen – Ihr Name muss am Briefkasten stehen. Geben Sie sie sofort Ihrem Betrieb; ohne sie kann die Lohnsteuer nach Steuerklasse VI berechnet werden.",
        },
        laws: ["§ 139a Abs. 1 AO", "§ 39c Abs. 1 EStG"],
        articleId: "anmeldung",
        guideLabel: {
          vi: "Đăng ký cư trú",
          en: "Registering your address",
          de: "Anmeldung der Wohnung",
        },
        aiQuestion: {
          vi: "Chưa nhận được Steuer-ID sau khi Anmeldung thì phải làm sao để không bị trừ thuế Steuerklasse VI?",
          en: "I have not received my Steuer-ID after Anmeldung. What should I do to avoid Steuerklasse VI?",
          de: "Ich habe nach der Anmeldung noch keine Steuer-ID erhalten. Was kann ich tun, um Steuerklasse VI zu vermeiden?",
        },
      },
      {
        id: "sozialversicherungsnummer",
        title: {
          vi: "Nhận số bảo hiểm xã hội",
          en: "Get your social insurance number",
          de: "Sozialversicherungsnummer erhalten",
        },
        detail: {
          vi: "Số này được cấp tự động khi bạn bắt đầu công việc hoặc học nghề đầu tiên; Rentenversicherung gửi thư báo số qua bưu điện. Giữ kỹ thư này.",
          en: "It is assigned automatically when you start your first job or apprenticeship; the Rentenversicherung posts you a letter with the number. Keep that letter safe.",
          de: "Sie wird automatisch vergeben, wenn Sie Ihre erste Beschäftigung oder Ausbildung beginnen; die Rentenversicherung schickt Ihnen einen Nachweis per Post. Bewahren Sie ihn gut auf.",
        },
        laws: [],
        articleId: "lohn",
        guideLabel: {
          vi: "Đọc bảng lương",
          en: "Reading your payslip",
          de: "Lohnabrechnung lesen",
        },
        aiQuestion: {
          vi: "Số bảo hiểm xã hội (Sozialversicherungsnummer / Rentenversicherungsnummer) lấy ở đâu nếu bị thất lạc?",
          en: "Where do I get my social insurance number (Sozialversicherungsnummer) if I never received or lost the letter?",
          de: "Wo bekomme ich meine Sozialversicherungsnummer, wenn ich das Schreiben verloren habe?",
        },
      },
      {
        id: "rundfunkbeitrag",
        title: {
          vi: "Đăng ký Rundfunkbeitrag",
          en: "Register for the Rundfunkbeitrag",
          de: "Rundfunkbeitrag anmelden",
        },
        detail: {
          vi: "Mỗi căn hộ đóng một khoản phí phát thanh truyền hình, kể cả khi không có TV. Đăng ký khi dọn vào; ở ghép (WG) thì một người đóng, những người khác báo Beitragsnummer của người đó.",
          en: "Every home pays one broadcasting fee, even without a TV. Register when you move in; in a shared flat (WG) one person pays and the others give that person’s Beitragsnummer.",
          de: "Für jede Wohnung wird ein Beitrag fällig, auch ohne Fernseher. Melden Sie sich beim Einzug an; in einer WG zahlt eine Person, die anderen geben deren Beitragsnummer an.",
        },
        laws: ["§ 2 Abs. 1 RBStV", "§ 8 Abs. 1 RBStV"],
        articleId: "rundfunkbeitrag",
        guideLabel: {
          vi: "Phí phát thanh truyền hình (Rundfunkbeitrag)",
          en: "Broadcasting fee (Rundfunkbeitrag)",
          de: "Rundfunkbeitrag",
        },
        templateId: "to-khai-rundfunkbeitrag",
        templateLabel: {
          vi: "Hướng dẫn đăng ký / xin miễn GEZ",
          en: "Rundfunkbeitrag form guide",
          de: "Rundfunkbeitrag-Formular",
        },
        aiQuestion: {
          vi: "Ở ghép (WG) hoặc là sinh viên/Azubi thì đăng ký và chia phí Rundfunkbeitrag (GEZ) thế nào?",
          en: "How do I register or share the Rundfunkbeitrag in a WG, or apply for an exemption?",
          de: "Wie melde ich den Rundfunkbeitrag in einer WG an oder beantrage eine Befreiung?",
        },
      },
      {
        id: "hausarzt",
        title: {
          vi: "Tìm bác sĩ gia đình (Hausarzt)",
          en: "Find a family doctor (Hausarzt)",
          de: "Hausarzt suchen",
        },
        detail: {
          vi: "Chọn một Hausarzt gần nhà trước khi bị ốm. Khi đi khám, luôn mang thẻ bảo hiểm y tế (eGK).",
          en: "Choose a Hausarzt near you before you get ill. Always bring your health insurance card (eGK) to appointments.",
          de: "Suchen Sie sich einen Hausarzt in der Nähe, bevor Sie krank werden. Bringen Sie zu jedem Termin Ihre Gesundheitskarte (eGK) mit.",
        },
        laws: ["§ 76 SGB V", "§ 15 SGB V"],
        articleId: "arztbesuch",
        guideLabel: {
          vi: "Đi khám bác sĩ: Hausarzt, Facharzt, 116117, 112",
          en: "Seeing a doctor: family doctor, specialist, 116117, 112",
          de: "Arztbesuch: Hausarzt, Facharzt, 116117, 112",
        },
        aiQuestion: {
          vi: "Làm sao tìm bác sĩ gia đình (Hausarzt) và đặt lịch khám bác sĩ chuyên khoa ở Đức?",
          en: "How do I find a Hausarzt and book a specialist appointment in Germany?",
          de: "Wie finde ich einen Hausarzt und bekomme einen Facharzttermin in Deutschland?",
        },
      },
      {
        id: "haftpflicht",
        title: {
          vi: "Cân nhắc bảo hiểm trách nhiệm (Haftpflicht)",
          en: "Consider liability insurance (Haftpflicht)",
          de: "Private Haftpflicht prüfen",
        },
        detail: {
          vi: "Không bắt buộc, nhưng Verbraucherzentrale khuyên ai cũng nên có: lỡ gây thiệt hại cho người khác, bạn phải bồi thường, có khi rất lớn.",
          en: "Not required, but the Verbraucherzentrale recommends it for everyone: if you accidentally cause damage to others, you must pay for it, sometimes a very large amount.",
          de: "Keine Pflicht, aber die Verbraucherzentrale rät allen dazu: Wer anderen aus Versehen einen Schaden zufügt, muss ihn ersetzen, manchmal in sehr großer Höhe.",
        },
        laws: ["§ 823 BGB"],
        articleId: "haftpflichtversicherung",
        guideLabel: {
          vi: "Bảo hiểm trách nhiệm cá nhân (Privathaftpflicht)",
          en: "Personal liability insurance (Privathaftpflicht)",
          de: "Private Haftpflichtversicherung",
        },
        aiQuestion: {
          vi: "Bảo hiểm trách nhiệm cá nhân Privathaftpflicht có cần thiết không và nên chú ý điều khoản nào?",
          en: "Is personal liability insurance (Privathaftpflicht) worth getting in Germany and what should it cover?",
          de: "Ist eine private Haftpflichtversicherung in Deutschland sinnvoll und worauf sollte ich achten?",
        },
      },
    ],
  },
  {
    id: "months-3-to-6",
    title: {
      vi: "Trong 3–6 tháng đầu",
      en: "In the first 3–6 months",
      de: "In den ersten 3–6 Monaten",
    },
    tasks: [
      {
        id: "deutschkurs",
        title: {
          vi: "Đăng ký khoá tiếng Đức có hỗ trợ",
          en: "Sign up for a subsidised German course",
          de: "Geförderten Deutschkurs beginnen",
        },
        detail: {
          vi: "Nếu có quyền học Integrationskurs, quyền này hết 1 năm sau khi được cấp thẻ cư trú. Azubi được học Berufssprachkurs miễn phí.",
          en: "If you are entitled to an integration course, the entitlement ends 1 year after your residence permit is issued. Trainees can take a job-related German course (Berufssprachkurs) for free.",
          de: "Ein Anspruch auf den Integrationskurs erlischt 1 Jahr nach Erteilung des Aufenthaltstitels. Auszubildende besuchen einen Berufssprachkurs kostenlos.",
        },
        laws: ["§ 44 Abs. 2 AufenthG", "§ 4 Abs. 4 Satz 2 Nr. 2 DeuFöV"],
        articleId: "deutschkurs-foerderung",
        guideLabel: {
          vi: "Học tiếng Đức có hỗ trợ: Integrationskurs và Berufssprachkurs",
          en: "Subsidised German courses: integration course and job-related course",
          de: "Geförderte Deutschkurse: Integrationskurs und Berufssprachkurs",
        },
        aiQuestion: {
          vi: "Ai được học Integrationskurs hoặc Berufssprachkurs miễn phí / có hỗ trợ của BAMF?",
          en: "Who qualifies for a subsidised Integrationskurs or free Berufssprachkurs from BAMF?",
          de: "Wer hat Anspruch auf einen geförderten Integrationskurs oder kostenlosen Berufssprachkurs?",
        },
      },
      {
        id: "fuehrerschein",
        title: {
          vi: "Có bằng lái Việt Nam? Đổi trong 6 tháng",
          en: "Vietnamese driving licence? Act within 6 months",
          de: "Vietnamesischer Führerschein? Innerhalb von 6 Monaten handeln",
        },
        detail: {
          vi: "Bằng Việt Nam chỉ dùng được 6 tháng sau khi bạn cư trú ở Đức. Đổi sang bằng Đức phải thi cả lý thuyết lẫn thực hành, nên bắt đầu sớm.",
          en: "A Vietnamese licence is only valid for 6 months after you take up residence in Germany. Converting it means passing both the theory and the practical test, so start early.",
          de: "Er gilt nur 6 Monate nach Begründung des Wohnsitzes in Deutschland. Für die Umschreibung brauchen Sie die theoretische und die praktische Prüfung – fangen Sie früh an.",
        },
        laws: ["§ 29 Abs. 1 FeV"],
        articleId: "fuehrerschein-umschreiben",
        guideLabel: {
          vi: "Đổi bằng lái xe Việt Nam sang bằng Đức",
          en: "Converting a Vietnamese driving licence",
          de: "Vietnamesischen Führerschein umschreiben",
        },
        aiQuestion: {
          vi: "Đổi bằng lái xe Việt Nam sang bằng Đức cần thủ tục gì và có bắt buộc thi lý thuyết, thực hành không?",
          en: "How do I convert a Vietnamese driving licence to a German licence and what exams are required?",
          de: "Wie schreibe ich einen vietnamesischen Führerschein in Deutschland um und welche Prüfungen sind nötig?",
        },
      },
    ],
  },
  {
    id: "settled",
    title: {
      vi: "Khi đã ổn định",
      en: "Once you have settled in",
      de: "Wenn Sie sich eingelebt haben",
    },
    tasks: [
      {
        id: "steuererklaerung",
        title: {
          vi: "Khai thuế cho năm đầu tiên",
          en: "File a tax return for your first year",
          de: "Steuererklärung für das erste Jahr",
        },
        detail: {
          vi: "Azubi và người chỉ đi làm một phần của năm thường được hoàn lại một phần thuế. Nếu không bắt buộc khai, bạn có 4 năm để nộp.",
          en: "Trainees and people who worked only part of the year often get tax back. If you are not required to file, you have 4 years to do it.",
          de: "Azubis und alle, die nur einen Teil des Jahres gearbeitet haben, bekommen oft Lohnsteuer zurück. Wer nicht abgeben muss, hat dafür 4 Jahre Zeit.",
        },
        laws: ["§ 46 Abs. 2 EStG", "§ 169 Abs. 2 AO"],
        articleId: "steuererklaerung",
        guideLabel: {
          vi: "Khai thuế thu nhập",
          en: "Filing your income tax return",
          de: "Steuererklärung abgeben",
        },
        aiQuestion: {
          vi: "Tôi mới sang Đức làm việc/học nghề nửa năm thì có nên khai thuế thu nhập (Steuererklärung) để nhận hoàn thuế không?",
          en: "I worked or trained for part of my first year in Germany. Should I file a tax return to get a refund?",
          de: "Ich habe nur einen Teil meines ersten Jahres in Deutschland gearbeitet. Lohnt sich eine Steuererklärung?",
        },
      },
    ],
  },
];

export const NEWCOMER_TOTAL_TASKS = NEWCOMER_PHASES.reduce((sum, p) => sum + p.tasks.length, 0);

export const NEWCOMER_REMINDERS: NewcomerReminder[] = [
  {
    id: "housing-scam",
    text: {
      vi: "Tìm nhà: không chuyển tiền trước khi xem nhà và ký hợp đồng. Tiền cọc (Kaution) tối đa bằng 3 tháng tiền thuê chưa gồm phí (Kaltmiete).",
      en: "Flat hunting: never send money before you have seen the flat and signed the contract. The deposit (Kaution) is at most 3 months’ rent without utilities (Kaltmiete).",
      de: "Wohnungssuche: Überweisen Sie nie Geld, bevor Sie die Wohnung gesehen und den Vertrag unterschrieben haben. Die Kaution beträgt höchstens 3 Monatsmieten ohne Betriebskosten (Kaltmiete).",
    },
    laws: ["§ 551 Abs. 1 BGB"],
    href: "/cam-nang/wohnung",
    actionLabel: {
      vi: "Xem hướng dẫn: Tìm nhà & tránh lừa đảo",
      en: "Read the guide: Finding a flat and avoiding scams",
      de: "Zur Anleitung: Wohnungssuche und Betrug",
    },
  },
  {
    id: "mailbox-deadlines",
    text: {
      vi: "Mở hộp thư thường xuyên. Thư của Ausländerbehörde, Finanzamt hay Krankenkasse thường có hạn chót (Frist): quét thư để không lỡ hạn.",
      en: "Check your mailbox often. Letters from the Ausländerbehörde, Finanzamt or Krankenkasse often have a deadline (Frist): scan them so you do not miss it.",
      de: "Schauen Sie oft in den Briefkasten. Briefe von Ausländerbehörde, Finanzamt oder Krankenkasse haben oft eine Frist: Scannen Sie sie, damit Sie keine verpassen.",
    },
    laws: [],
    href: "/cam-nang/tro-ly",
    actionLabel: {
      vi: "Quét thư với Trợ lý AI",
      en: "Scan a letter with AI",
      de: "Brief mit KI scannen",
    },
  },
  {
    id: "early-termination",
    text: {
      vi: "Nếu bạn có thẻ cư trú để học hoặc làm việc (không phải công dân EU): khi việc học hay việc làm đó kết thúc sớm, hãy báo Ausländerbehörde trong 2 tuần.",
      en: "If you hold a residence permit for training, studies or a job (not EU citizens) and that training, study course or job ends early, tell the Ausländerbehörde within 2 weeks.",
      de: "Wenn Sie einen Aufenthaltstitel für eine Ausbildung, ein Studium oder eine Erwerbstätigkeit haben (also nicht EU-Bürgerin oder EU-Bürger sind): Endet die Ausbildung, das Studium oder die Erwerbstätigkeit, für die Sie den Titel haben, vorzeitig, melden Sie das innerhalb von 2 Wochen der Ausländerbehörde.",
    },
    laws: ["§ 82 Abs. 6 AufenthG"],
    href: "/cam-nang/betriebswechsel-16a",
    actionLabel: {
      vi: "Xem hướng dẫn: Chuyển chỗ học nghề / báo Sở Ngoại kiều",
      en: "Read the guide: Changing employer / reporting to Ausländerbehörde",
      de: "Zur Anleitung: Betriebswechsel & Meldepflicht",
    },
  },
  {
    id: "six-months-abroad",
    text: {
      vi: "Nếu bạn có thẻ cư trú (không phải công dân EU): ở ngoài nước Đức quá 6 tháng thì thẻ thường mất hiệu lực. Hỏi Ausländerbehörde trước một chuyến đi dài.",
      en: "If you hold a residence permit (not EU citizens): staying outside Germany for more than 6 months usually ends it. Ask the Ausländerbehörde before a long trip.",
      de: "Wenn Sie einen Aufenthaltstitel haben (also nicht EU-Bürgerin oder EU-Bürger sind): Bleiben Sie länger als 6 Monate im Ausland, verlieren Sie ihn meist. Fragen Sie vor langen Reisen die Ausländerbehörde.",
    },
    laws: ["§ 51 Abs. 1 Nr. 7 AufenthG"],
    href: "/cam-nang/reisen-ausland",
    actionLabel: {
      vi: "Xem hướng dẫn: Đi du lịch và về Việt Nam khi có thẻ cư trú Đức",
      en: "Read the guide: Travelling and visiting Vietnam with a German residence permit",
      de: "Zur Anleitung: Reisen mit deutschem Aufenthaltstitel",
    },
  },
  {
    id: "free-counselling",
    text: {
      vi: "Chưa hiểu giấy tờ thì đừng ký. Migrationsberatung (MBE cho người lớn, JMD cho người dưới 27 tuổi) tư vấn miễn phí.",
      en: "Do not sign anything you do not understand. Migration counselling (MBE for adults, JMD for people under 27) is free.",
      de: "Unterschreiben Sie nichts, was Sie nicht verstehen. Die Migrationsberatung (MBE für Erwachsene, JMD für junge Menschen unter 27) ist kostenlos.",
    },
    laws: [],
    href: "/cam-nang/danh-ba",
    actionLabel: {
      vi: "Danh bạ dịch vụ tiếng Việt",
      en: "Vietnamese service directory",
      de: "Vietnamesisches Verzeichnis",
    },
    secondaryHref: "https://bamf-navi.bamf.de/",
    secondaryExternal: true,
    secondaryLabel: {
      vi: "Tìm MBE/JMD (BAMF-NAvI)",
      en: "Find MBE/JMD (BAMF-NAvI)",
      de: "MBE/JMD finden (BAMF-NAvI)",
    },
  },
];

export const NEWCOMER_SOURCES: CamNangSource[] = [
  { title: "§ 17 BMG – Anmeldung", url: "https://www.gesetze-im-internet.de/bmg/__17.html", tier: "law" },
  { title: "§ 19 BMG – Wohnungsgeberbestätigung", url: "https://www.gesetze-im-internet.de/bmg/__19.html", tier: "law" },
  { title: "§ 193 VVG – Versicherungspflicht Krankenversicherung", url: "https://www.gesetze-im-internet.de/vvg_2008/__193.html", tier: "law" },
  { title: "§ 5 SGB V – Versicherungspflicht", url: "https://www.gesetze-im-internet.de/sgb_5/__5.html", tier: "law" },
  { title: "§ 175 SGB V – Ausübung des Wahlrechts", url: "https://www.gesetze-im-internet.de/sgb_5/__175.html", tier: "law" },
  { title: "§ 164 TKG – Notruf", url: "https://www.gesetze-im-internet.de/tkg_2021/__164.html", tier: "law" },
  { title: "116117 – Patientenservice (KBV)", url: "https://www.116117.de/de/index.php", tier: "official" },
  { title: "§ 172 TKG – Daten für Auskunftsersuchen (Prepaid-Identifizierung)", url: "https://www.gesetze-im-internet.de/tkg_2021/__172.html", tier: "law" },
  { title: "§ 56 TKG – Vertragslaufzeit, Kündigung", url: "https://www.gesetze-im-internet.de/tkg_2021/__56.html", tier: "law" },
  { title: "§ 81 AufenthG – Antrag, Fiktionswirkung", url: "https://www.gesetze-im-internet.de/aufenthg_2004/__81.html", tier: "law" },
  { title: "§ 31 ZKG – Basiskontovertrag", url: "https://www.gesetze-im-internet.de/zkg/__31.html", tier: "law" },
  { title: "§ 139a AO – Identifikationsmerkmal", url: "https://www.gesetze-im-internet.de/ao_1977/__139a.html", tier: "law" },
  { title: "BZSt – Fragen und Antworten zur Steuer-ID", url: "https://www.bzst.de/DE/Privatpersonen/SteuerlicheIdentifikationsnummer/FAQ/faq_node.html", tier: "official" },
  { title: "§ 39c EStG – Lohnsteuerabzug ohne Lohnsteuerabzugsmerkmale", url: "https://www.gesetze-im-internet.de/estg/__39c.html", tier: "law" },
  { title: "Deutsche Rentenversicherung – Die Versicherungsnummer (19.03.2026)", url: "https://www.deutsche-rentenversicherung.de/RheinlandPfalz/DE/Presse/Meldungen/2026-03-19_versicherungsnummer", tier: "official" },
  { title: "Rundfunkbeitragsstaatsvertrag (RBStV) – BAYERN.RECHT", url: "https://www.gesetze-bayern.de/Content/Document/RBeitrStV/true", tier: "law" },
  { title: "§ 76 SGB V – Freie Arztwahl", url: "https://www.gesetze-im-internet.de/sgb_5/__76.html", tier: "law" },
  { title: "§ 15 SGB V – Ärztliche Behandlung, elektronische Gesundheitskarte", url: "https://www.gesetze-im-internet.de/sgb_5/__15.html", tier: "law" },
  { title: "§ 823 BGB – Schadensersatzpflicht", url: "https://www.gesetze-im-internet.de/bgb/__823.html", tier: "law" },
  { title: "Verbraucherzentrale", url: "https://www.verbraucherzentrale.de/", tier: "trusted" },
  { title: "§ 44 AufenthG – Berechtigung zur Teilnahme an einem Integrationskurs", url: "https://www.gesetze-im-internet.de/aufenthg_2004/__44.html", tier: "law" },
  { title: "§ 4 DeuFöV – Teilnahmeberechtigung, Kostenbeitrag", url: "https://www.gesetze-im-internet.de/deuf_v/__4.html", tier: "law" },
  { title: "§ 29 FeV – Ausländische Fahrerlaubnisse", url: "https://www.gesetze-im-internet.de/fev_2010/__29.html", tier: "law" },
  { title: "§ 46 EStG – Veranlagung bei Einkünften aus nichtselbständiger Arbeit", url: "https://www.gesetze-im-internet.de/estg/__46.html", tier: "law" },
  { title: "§ 169 AO – Festsetzungsfrist", url: "https://www.gesetze-im-internet.de/ao_1977/__169.html", tier: "law" },
  { title: "§ 551 BGB – Mietsicherheit (Kaution)", url: "https://www.gesetze-im-internet.de/bgb/__551.html", tier: "law" },
  { title: "Verbraucherzentrale – Fake-Wohnungen im Internet", url: "https://www.verbraucherzentrale.de/wissen/vertraege-reklamation/abzocke/fakewohnungen-im-internet-so-erkennen-sie-falsche-immobilienanzeigen-27576", tier: "trusted" },
  { title: "§ 82 AufenthG – Mitwirkung", url: "https://www.gesetze-im-internet.de/aufenthg_2004/__82.html", tier: "law" },
  { title: "§ 51 AufenthG – Beendigung der Rechtmäßigkeit des Aufenthalts; Fortgeltung von Beschränkungen", url: "https://www.gesetze-im-internet.de/aufenthg_2004/__51.html", tier: "law" },
  { title: "BAMF-NAvI – Migrationsberatung finden", url: "https://bamf-navi.bamf.de/", tier: "official" },
];
