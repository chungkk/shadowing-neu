import {
  buildRecipientLines,
  buildSalutation,
  buildSenderBlock,
  formatDateDe,
  linesFromTextarea,
  standardRecipientFields,
  standardSenderFields,
  valOrBlank,
  type LetterTemplateDefinition,
} from "./types";

export const AUTHORITY_TEMPLATES: LetterTemplateDefinition[] = [
  {
    id: "xin-lich-gia-han-the",
    category: "co-quan-nha-nuoc",
    format: "email",
    title: "Xin lịch hẹn gia hạn thẻ cư trú (Ausländerbehörde)",
    englishTitle: "Asking for a permit renewal appointment",
    germanTitle: "Antrag auf Verlängerung des Aufenthaltstitels & Terminanfrage",
    summary:
      "Email gửi Sở Ngoại kiều trước khi thẻ cư trú hết hạn để nộp đơn giữ hiệu lực tự động theo § 81 Abs. 4 AufenthG và xin lịch hẹn hoặc Fiktionsbescheinigung.",
    seoTitle: "Mẫu email xin lịch hẹn gia hạn thẻ cư trú Đức (Ausländerbehörde) – § 81 AufenthG",
    seoDescription:
      "Mẫu email tiếng Đức chuẩn gửi Ausländerbehörde xin gia hạn thẻ cư trú (Aufenthaltstitel) và Fiktionsbescheinigung, điền form xem trước và copy miễn phí.",
    keywords: [
      "xin lịch hẹn Ausländerbehörde",
      "mẫu email gia hạn thẻ cư trú Đức",
      "Terminanfrage Ausländerbehörde",
      "Fiktionsbescheinigung § 81 Abs. 4 AufenthG",
    ],
    laws: ["§ 81 Abs. 4 AufenthG"],
    sources: [
      {
        title: "§ 81 AufenthG – Beantragung des Aufenthaltstitels",
        url: "https://www.gesetze-im-internet.de/aufenthg_2004/__81.html",
        tier: "law",
      },
    ],
    relatedGuides: ["verlaengerung", "aufenthaltszweck-wechsel"],
    vocab: [
      { term: "Aufenthaltstitel", article: "der", meaning: "giấy phép / thẻ cư trú" },
      { term: "Verlängerung", article: "die", meaning: "sự gia hạn" },
      { term: "Fiktionsbescheinigung", article: "die", meaning: "giấy xác nhận gia hạn tạm thời" },
      { term: "Aktenzeichen", article: "das", meaning: "mã hồ sơ tại cơ quan" },
    ],
    sendingTips: [
      "Gửi email càng sớm càng tốt — lý tưởng là 8 đến 12 tuần trước ngày hết hạn thẻ cư trú (tuyệt đối không để quá hạn).",
      "Đính kèm bản scan PDF rõ nét của hộ chiếu, mặt trước/sau thẻ cư trú hiện tại và giấy tờ chứng minh mục đích cư trú mới (hợp đồng làm việc, xác nhận học tập…).",
      "Lưu lại email đã gửi (Sent) và email trả lời tự động (Eingangsbestätigung) làm bằng chứng nộp đơn đúng hạn theo § 81 Abs. 4 AufenthG.",
    ],
    fields: [
      {
        id: "senderName",
        label: "Họ và tên (đúng như trên hộ chiếu)",
        germanHint: "Vor- und Nachname",
        placeholder: "Nguyễn Văn An",
        type: "text",
        section: "sender",
        required: true,
        persistKey: "name",
      },
      {
        id: "senderDob",
        label: "Ngày sinh",
        germanHint: "Geburtsdatum",
        type: "date",
        section: "sender",
        required: true,
        persistKey: "dob",
      },
      {
        id: "senderAddress",
        label: "Địa chỉ hiện tại tại Đức",
        germanHint: "Aktuelle Anschrift",
        placeholder: "Musterstraße 12, 10115 Berlin",
        type: "text",
        section: "sender",
        required: true,
      },
      {
        id: "senderPhone",
        label: "Số điện thoại liên hệ",
        germanHint: "Telefonnummer",
        placeholder: "+49 170 1234567",
        type: "text",
        section: "sender",
        persistKey: "phone",
      },
      {
        id: "recipientEmail",
        label: "Email của Sở Ngoại kiều (tuỳ chọn)",
        germanHint: "E-Mail der Ausländerbehörde",
        placeholder: "auslaenderbehoerde@stadt.de",
        type: "text",
        section: "recipient",
      },
      {
        id: "aktenzeichen",
        label: "Mã hồ sơ / Số AZR (nếu có)",
        germanHint: "Aktenzeichen (optional)",
        placeholder: "ABH-123456",
        type: "text",
        section: "details",
      },
      {
        id: "nationality",
        label: "Quốc tịch (tiếng Đức)",
        germanHint: "Staatsangehörigkeit",
        placeholder: "vietnamesisch",
        type: "text",
        section: "details",
        defaultValue: "vietnamesisch",
      },
      {
        id: "permitType",
        label: "Diện cư trú hiện tại (tiếng Đức)",
        germanHint: "Aktueller Aufenthaltstitel / Paragraf",
        placeholder: "Aufenthaltserlaubnis nach § 16a AufenthG (Ausbildung)",
        type: "text",
        section: "details",
        required: true,
        defaultValue: "Aufenthaltserlaubnis nach § 16a AufenthG",
      },
      {
        id: "expiryDate",
        label: "Ngày hết hạn ghi trên thẻ cư trú",
        germanHint: "Gültig bis",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "extraNote",
        label: "Ghi chú thêm (nếu cần Fiktionsbescheinigung để đi làm / bay)",
        germanHint: "Zusatzhinweis auf Deutsch (optional)",
        placeholder: "Da ich weiterhin in Ausbildung bin, bitte ich bei längerer Bearbeitungszeit um eine Fiktionsbescheinigung.",
        type: "textarea",
        section: "details",
      },
    ],
    render: (v) => {
      const name = valOrBlank(v, "senderName", "Vor- und Nachname");
      const dob = formatDateDe(v.senderDob, "[Geburtsdatum]");
      const addr = valOrBlank(v, "senderAddress", "Aktuelle Anschrift");
      const permit = valOrBlank(v, "permitType", "Aufenthaltstitel");
      const expiry = formatDateDe(v.expiryDate, "[Ablaufdatum]");
      const nat = (v.nationality ?? "").trim() || "vietnamesisch";
      const az = (v.aktenzeichen ?? "").trim();
      const extra = (v.extraNote ?? "").trim();
      const bodyParagraphs = [
        `hiermit beantrage ich fristgerecht die Verlängerung meines bestehenden Aufenthaltstitels (${permit}), der am ${expiry} abläuft, und bitte um die Vergabe eines Vorsprachetermins.`,
        `Meine persönlichen Daten:\nName: ${name}\nGeburtsdatum: ${dob}\nStaatsangehörigkeit: ${nat}\nAnschrift: ${addr}${az ? `\nAktenzeichen: ${az}` : ""}`,
        "Sollte vor Ablauf meiner Aufenthaltserlaubnis kein Termin frei sein, bitte ich um eine kurze Mitteilung, wie ich den Antrag fristwahrend stellen kann (z. B. online oder per Post), sowie um eine Eingangsbestätigung und ggf. die Ausstellung einer Fiktionsbescheinigung gemäß § 81 Abs. 4 AufenthG.",
      ];
      if (extra) bodyParagraphs.push(extra);
      const signatureLines = [name];
      if ((v.senderPhone ?? "").trim()) signatureLines.push(`Tel.: ${v.senderPhone.trim()}`);
      return {
        kind: "email",
        toEmail: (v.recipientEmail ?? "").trim() || undefined,
        subject: `Antrag auf Verlängerung des Aufenthaltstitels & Terminanfrage – ${name}${az ? ` (Az.: ${az})` : ""}`,
        salutation: "Sehr geehrte Damen und Herren,",
        bodyParagraphs,
        closing: "Mit freundlichen Grüßen",
        signatureLines,
      };
    },
  },
  {
    id: "xin-gia-han-thoi-han",
    category: "co-quan-nha-nuoc",
    format: "din5008",
    title: "Xin gia hạn thời hạn nộp giấy tờ với cơ quan nhà nước",
    englishTitle: "Asking an authority for a deadline extension",
    germanTitle: "Bitte um Fristverlängerung",
    summary:
      "Thư DIN 5008 xin lùi hạn nộp hồ sơ bổ sung khi cơ quan (Sở Ngoại kiều, Finanzamt, Jobcenter, Familienkasse…) đặt thời hạn nhưng bạn chưa kịp nhận giấy tờ từ bên thứ ba.",
    seoTitle: "Mẫu đơn xin gia hạn thời hạn nộp hồ sơ tiếng Đức (Fristverlängerung) – § 31 VwVfG",
    seoDescription:
      "Mẫu thư DIN 5008 xin gia hạn thời hạn (Bitte um Fristverlängerung) gửi cơ quan nhà nước Đức theo § 31 Abs. 7 VwVfG. Điền form và tải PDF miễn phí.",
    keywords: [
      "xin gia hạn thời hạn Đức",
      "Bitte um Fristverlängerung Muster",
      "§ 31 VwVfG",
      "mẫu thư gửi cơ quan nhà nước Đức",
    ],
    laws: ["§ 31 Abs. 7 VwVfG"],
    sources: [
      {
        title: "§ 31 VwVfG – Fristen und Termine",
        url: "https://www.gesetze-im-internet.de/vwvfg/__31.html",
        tier: "law",
      },
    ],
    relatedGuides: ["verlaengerung", "steuererklaerung"],
    vocab: [
      { term: "Fristverlängerung", article: "die", meaning: "sự gia hạn thời hạn" },
      { term: "Schreiben", article: "das", meaning: "công văn / lá thư" },
      { term: "Eingangsbestätigung", article: "die", meaning: "xác nhận đã tiếp nhận" },
    ],
    sendingTips: [
      "Phải gửi thư TRƯỚC khi thời hạn cũ kết thúc (ít nhất 3–5 ngày làm việc).",
      "Lưu ý: Chỉ thời hạn do cơ quan tự ấn định (behördliche Frist) mới xin gia hạn được theo § 31 Abs. 7 VwVfG; thời hạn luật định (gesetzliche Frist như hạn 1 tháng khiếu nại Widerspruch) không thể gia hạn bằng mẫu này.",
      "Gửi kèm bằng chứng bạn đã đặt lịch hoặc đã yêu cầu giấy tờ (nếu có) để cơ quan dễ chấp thuận.",
    ],
    fields: [
      ...standardSenderFields({ withDob: true }),
      ...standardRecipientFields({
        nameLabel: "Tên cơ quan nhà nước",
        namePlaceholder: "Ausländerbehörde / Finanzamt / Familienkasse …",
        contactLabel: "Cán bộ phụ trách (nếu ghi trên thư)",
        contactPlaceholder: "Frau / Herr …",
      }),
      {
        id: "aktenzeichen",
        label: "Mã hồ sơ (Aktenzeichen / Geschäftszeichen)",
        germanHint: "Ghi ở góc trên bên phải thư của cơ quan",
        placeholder: "AZ 12345/2026",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "letterDate",
        label: "Ngày ghi trên thư của cơ quan",
        germanHint: "Datum des Behördenschreibens",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "requestedItems",
        label: "Giấy tờ / yêu cầu mà cơ quan đề nghị (tiếng Đức)",
        germanHint: "Was wurde angefordert?",
        placeholder: "die angeforderten Einkommensnachweise",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "currentDeadline",
        label: "Hạn chót hiện tại",
        germanHint: "Aktuelle Frist",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "newDeadline",
        label: "Hạn mới bạn đề nghị",
        germanHint: "Gewünschte neue Frist",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "reason",
        label: "Lý do ngắn gọn (viết tiếng Đức hoặc tiếng Việt rồi bấm AI dịch)",
        germanHint: "Kurze Begründung auf Deutsch",
        placeholder: "Die erforderliche Bescheinigung meines Arbeitgebers liegt mir trotz rechtzeitiger Anfrage noch nicht vor.",
        type: "textarea",
        section: "details",
        required: true,
        translateToGerman: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const az = valOrBlank(v, "aktenzeichen", "Aktenzeichen");
      const metaLines = [{ label: "Aktenzeichen", value: az }];
      if ((v.senderDob ?? "").trim()) {
        metaLines.push({ label: "Geburtsdatum", value: formatDateDe(v.senderDob) });
      }
      metaLines.push({ label: "Datum", value: todayDe });
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Behörde"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Bitte um Fristverlängerung – Ihr Schreiben vom ${formatDateDe(v.letterDate)}`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `vielen Dank für Ihr Schreiben vom ${formatDateDe(v.letterDate)}, in dem Sie mich um ${valOrBlank(v, "requestedItems", "die angeforderten Unterlagen")} bis zum ${formatDateDe(v.currentDeadline)} gebeten haben.`,
          `Leider ist es mir aus folgenden Gründen nicht möglich, diese Frist einzuhalten: ${valOrBlank(v, "reason", "Begründung")}`,
          `Ich bitte Sie daher höflich um eine Verlängerung der Frist gemäß § 31 Abs. 7 VwVfG bis zum ${formatDateDe(v.newDeadline)}. Sobald mir die Unterlagen vorliegen, reiche ich diese umgehend bei Ihnen ein.`,
          "Über eine kurze schriftliche Bestätigung der Fristverlängerung wäre ich Ihnen sehr dankbar.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "nop-bo-sung-giay-to",
    category: "co-quan-nha-nuoc",
    format: "din5008",
    title: "Nộp bổ sung giấy tờ cho cơ quan nhà nước",
    englishTitle: "Sending missing documents to an authority",
    germanTitle: "Nachreichung von Unterlagen",
    summary:
      "Thư đính kèm (Anschreiben) khi gửi bổ sung giấy tờ cho hồ sơ đang xử lý để cán bộ dễ khớp đúng mã hồ sơ (Aktenzeichen) và không bị thất lạc.",
    seoTitle: "Mẫu thư nộp bổ sung giấy tờ tiếng Đức (Nachreichung von Unterlagen) chuẩn DIN 5008",
    seoDescription:
      "Mẫu thư hành chính DIN 5008 gửi bổ sung giấy tờ cho Sở Ngoại kiều, Finanzamt, BAMF hoặc Familienkasse kèm danh mục Anlagen rõ ràng.",
    keywords: [
      "nộp bổ sung giấy tờ tiếng Đức",
      "Nachreichung von Unterlagen Muster",
      "mẫu thư bổ sung hồ sơ Ausländerbehörde",
    ],
    laws: ["§ 26 VwVfG", "§ 82 AufenthG"],
    sources: [
      {
        title: "§ 82 AufenthG – Mitwirkung des Ausländers",
        url: "https://www.gesetze-im-internet.de/aufenthg_2004/__82.html",
        tier: "law",
      },
    ],
    relatedGuides: ["verlaengerung", "einbuergerung", "familiennachzug"],
    vocab: [
      { term: "Nachreichung", article: "die", meaning: "việc nộp bổ sung" },
      { term: "Unterlagen", article: "die", meaning: "giấy tờ, hồ sơ (số nhiều)" },
      { term: "Anlage", article: "die", meaning: "tài liệu đính kèm" },
    ],
    sendingTips: [
      "Chỉ gửi bản PHOTO (Kopie), KHÔNG gửi hộ chiếu gốc hay giấy khai sinh gốc qua đường bưu điện trừ khi cơ quan yêu cầu rõ ràng.",
      "Ghi mã hồ sơ (Aktenzeichen) lên góc trên bên phải của từng tờ giấy đính kèm để tránh thất lạc.",
      "Nếu gửi bưu điện với hồ sơ quan trọng, chọn hình thức Einwurf-Einschreiben để có mã theo dõi.",
    ],
    fields: [
      ...standardSenderFields({ withDob: true }),
      ...standardRecipientFields({
        nameLabel: "Tên cơ quan tiếp nhận",
        namePlaceholder: "Ausländerbehörde / Einbürgerungsbehörde …",
        contactLabel: "Cán bộ phụ trách (tuỳ chọn)",
      }),
      {
        id: "aktenzeichen",
        label: "Mã hồ sơ (Aktenzeichen)",
        germanHint: "Aktenzeichen / Vorgangsnummer",
        placeholder: "AZ 98765/2026",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "applicationName",
        label: "Tên đơn / hồ sơ liên quan (tiếng Đức)",
        germanHint: "Bezug / Antrag",
        placeholder: "Antrag auf Verlängerung der Aufenthaltserlaubnis",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "requestDate",
        label: "Ngày trên thư yêu cầu bổ sung (nếu có)",
        germanHint: "Datum des Schreibens (optional)",
        type: "date",
        section: "details",
      },
      {
        id: "docsIncluded",
        label: "Danh sách giấy tờ gửi kèm (mỗi dòng 1 loại)",
        germanHint: "Beigefügte Unterlagen (eine pro Zeile)",
        placeholder: "Kopie des aktuellen Arbeitsvertrags\nGehaltsabrechnungen der letzten drei Monate\nAktuelle Meldebestätigung",
        type: "textarea",
        section: "details",
        required: true,
      },
      {
        id: "docsLater",
        label: "Giấy tờ sẽ nộp bổ sung sau (tuỳ chọn)",
        germanHint: "Noch nachzureichende Unterlagen (optional)",
        placeholder: "Mietbescheinigung (wird bis zum 20.12.2026 nachgereicht)",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const az = valOrBlank(v, "aktenzeichen", "Aktenzeichen");
      const reqDate = (v.requestDate ?? "").trim();
      const docs = linesFromTextarea(v.docsIncluded);
      const docsLater = (v.docsLater ?? "").trim();
      const metaLines = [{ label: "Aktenzeichen", value: az }];
      if ((v.senderDob ?? "").trim()) {
        metaLines.push({ label: "Geburtsdatum", value: formatDateDe(v.senderDob) });
      }
      metaLines.push({ label: "Datum", value: todayDe });

      const bodyParagraphs = [
        `bezugnehmend auf meinen ${valOrBlank(v, "applicationName", "Antrag")}${reqDate ? ` sowie Ihr Schreiben vom ${formatDateDe(reqDate)}` : ""} reiche ich hiermit die nachstehend aufgeführten Unterlagen (in Kopie) nach:`,
        docs.length > 0 ? docs.map((d) => `• ${d}`).join("\n") : "• [Aufzählung der beigefügten Unterlagen]",
      ];
      if (docsLater) {
        bodyParagraphs.push(`Folgende Unterlagen liegen mir derzeit noch nicht vor und werden schnellstmöglich nachgereicht: ${docsLater}.`);
      }
      bodyParagraphs.push(
        "Ich bitte um Zuordnung der Unterlagen zu meiner Akte sowie um eine kurze Eingangsbestätigung. Für Rückfragen stehe ich Ihnen gerne zur Verfügung.",
      );
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Behörde"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Nachreichung von Unterlagen – ${valOrBlank(v, "applicationName", "Antrag")}`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs,
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
        attachments: docs.length > 0 ? docs : undefined,
      };
    },
  },
  {
    id: "hoi-tinh-trang-ho-so",
    category: "co-quan-nha-nuoc",
    format: "din5008",
    title: "Hỏi tình trạng xử lý hồ sơ (Sachstandsanfrage)",
    englishTitle: "Asking about application status",
    germanTitle: "Höfliche Sachstandsanfrage",
    summary:
      "Thư lịch sự hỏi tiến độ giải quyết hồ sơ sau nhiều tuần/tháng chờ đợi (gia hạn thẻ cư trú, nhập tịch, công nhận bằng cấp, trợ cấp…).",
    seoTitle: "Mẫu thư hỏi tiến độ hồ sơ tiếng Đức (Sachstandsanfrage) chuẩn DIN 5008",
    seoDescription:
      "Mẫu thư Sachstandsanfrage lịch sự chuẩn hành chính Đức gửi Sở Ngoại kiều, Einbürgerungsbehörde hoặc cơ quan công nhận bằng cấp.",
    keywords: [
      "Sachstandsanfrage Muster",
      "hỏi tiến độ hồ sơ tiếng Đức",
      "hỏi kết quả nhập tịch Đức",
      "§ 75 VwGO",
    ],
    laws: ["§ 75 VwGO"],
    sources: [
      {
        title: "§ 75 VwGO – Untätigkeitsklage (mốc tham khảo 3 tháng)",
        url: "https://www.gesetze-im-internet.de/vwgo/__75.html",
        tier: "law",
      },
    ],
    relatedGuides: ["verlaengerung", "einbuergerung", "anerkennung-abschluss"],
    vocab: [
      { term: "Sachstandsanfrage", article: "die", meaning: "thư hỏi tiến độ xử lý hồ sơ" },
      { term: "Bearbeitungsstand", article: "der", meaning: "trạng thái đang xử lý" },
      { term: "Antragstellung", article: "die", meaning: "thời điểm nộp đơn" },
    ],
    sendingTips: [
      "Giữ giọng văn lịch sự, khách quan; nên chờ ít nhất 6–12 tuần kể từ ngày nộp đủ hồ sơ trước khi gửi Sachstandsanfrage đầu tiên.",
      "Theo § 75 VwGO, nếu cơ quan không giải quyết quá 3 tháng mà không có lý do chính đáng, công dân có quyền cân nhắc tư vấn luật sư về Untätigkeitsklage — nhưng mẫu này là bước hỏi thăm ôn hoà trước.",
    ],
    fields: [
      ...standardSenderFields({ withDob: true }),
      ...standardRecipientFields({
        nameLabel: "Tên cơ quan đang thụ lý hồ sơ",
        namePlaceholder: "Einbürgerungsbehörde / Ausländerbehörde …",
        contactLabel: "Cán bộ phụ trách (tuỳ chọn)",
      }),
      {
        id: "aktenzeichen",
        label: "Mã hồ sơ (Aktenzeichen)",
        germanHint: "Aktenzeichen / Vorgangsnummer",
        placeholder: "AZ 54321/2026",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "applicationName",
        label: "Loại đơn đã nộp (tiếng Đức)",
        germanHint: "Bezeichnung des Antrags",
        placeholder: "Antrag auf Einbürgerung / Antrag auf Aufenthaltserlaubnis",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "submittedDate",
        label: "Ngày đã nộp đơn",
        germanHint: "Datum der Antragstellung",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "permitExpiry",
        label: "Giấy phép cư trú hiện tại hết hạn ngày (nếu liên quan)",
        germanHint: "Aktueller Aufenthaltstitel gültig bis (optional)",
        type: "date",
        section: "details",
      },
      {
        id: "urgencyNote",
        label: "Lý do cần biết tiến độ (tuỳ chọn — có nút AI dịch sang tiếng Đức)",
        germanHint: "Optionaler Hinweis auf Dringlichkeit",
        placeholder: "Mein Arbeitgeber benötigt eine Rückmeldung zur weiteren Beschäftigung ab dem 01.03.2027.",
        type: "textarea",
        section: "details",
        translateToGerman: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const az = valOrBlank(v, "aktenzeichen", "Aktenzeichen");
      const urgency = (v.urgencyNote ?? "").trim();
      const permitExpiry = (v.permitExpiry ?? "").trim();
      const metaLines = [{ label: "Aktenzeichen", value: az }];
      if ((v.senderDob ?? "").trim()) {
        metaLines.push({ label: "Geburtsdatum", value: formatDateDe(v.senderDob) });
      }
      metaLines.push({ label: "Datum", value: todayDe });

      const bodyParagraphs = [
        `am ${formatDateDe(v.submittedDate)} habe ich bei Ihnen meinen ${valOrBlank(v, "applicationName", "Antrag")} eingereicht. Bisher habe ich leider noch keine Rückmeldung zum weiteren Verlauf erhalten.`,
        `Ich erkundige mich daher höflich nach dem aktuellen Bearbeitungsstand meines Antrags und möchte mich vergewissern, ob Ihnen alle erforderlichen Unterlagen vollständig vorliegen oder noch Nachweise benötigt werden.${permitExpiry ? ` Mein derzeitiger Aufenthaltstitel ist gültig bis zum ${formatDateDe(permitExpiry)}.` : ""}`,
      ];
      if (urgency) bodyParagraphs.push(urgency);
      bodyParagraphs.push(
        "Über eine kurze schriftliche Rückmeldung sowie eine unverbindliche Einschätzung zur voraussichtlichen Bearbeitungsdauer wäre ich Ihnen sehr dankbar.",
      );
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Behörde"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Sachstandsanfrage zu meinem ${valOrBlank(v, "applicationName", "Antrag")} vom ${formatDateDe(v.submittedDate)}`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs,
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "khieu-nai-quyet-dinh-widerspruch",
    category: "co-quan-nha-nuoc",
    format: "din5008",
    title: "Khiếu nại quyết định hành chính giữ thời hạn (Widerspruch)",
    englishTitle: "Objecting to an official decision (Widerspruch)",
    germanTitle: "Fristwahrender Widerspruch gegen einen Bescheid",
    summary:
      "Đơn khiếu nại ngắn gọn gửi kịp thời hạn 1 tháng để bảo lưu quyền khiếu nại (fristwahrend) đối với quyết định từ chối/cắt giảm, kèm đề nghị xem hồ sơ (Akteneinsicht) và gửi bản giải trình sau.",
    seoTitle: "Mẫu đơn khiếu nại giữ hạn tiếng Đức (Fristwahrender Widerspruch) – § 70 VwGO",
    seoDescription:
      "Mẫu đơn Fristwahrender Widerspruch chuẩn DIN 5008 theo §§ 68–70 VwGO để kịp giữ thời hạn 1 tháng khi nhận quyết định hành chính tại Đức.",
    keywords: [
      "Widerspruch gegen Bescheid Muster",
      "fristwahrender Widerspruch",
      "khiếu nại quyết định cơ quan Đức",
      "§ 70 VwGO",
    ],
    laws: ["§ 70 VwGO", "§ 84 SGG", "§ 41 VwVfG", "§ 58 VwGO", "§ 347 AO", "§ 84 AufenthG"],
    sources: [
      {
        title: "§ 70 VwGO – Form und Frist des Widerspruchs",
        url: "https://www.gesetze-im-internet.de/vwgo/__70.html",
        tier: "law",
      },
      {
        title: "§ 58 VwGO – Rechtsbehelfsbelehrung (thời hạn 1 năm nếu thiếu/sai hướng dẫn)",
        url: "https://www.gesetze-im-internet.de/vwgo/__58.html",
        tier: "law",
      },
      {
        title: "§ 41 VwVfG – Bekanntgabe (ngày thứ 4 sau ngày gửi bưu điện)",
        url: "https://www.gesetze-im-internet.de/vwvfg/__41.html",
        tier: "law",
      },
      {
        title: "§ 29 VwVfG – Akteneinsicht durch Beteiligte",
        url: "https://www.gesetze-im-internet.de/vwvfg/__29.html",
        tier: "law",
      },
      {
        title: "§ 84 SGG – Widerspruch im Sozialrecht (Jobcenter, Krankenkasse…)",
        url: "https://www.gesetze-im-internet.de/sgg/__84.html",
        tier: "law",
      },
      {
        title: "§ 347 & § 357 AO – Einspruch (quyết định thuế & Kindergeld)",
        url: "https://www.gesetze-im-internet.de/ao_1977/__347.html",
        tier: "law",
      },
      {
        title: "§ 84 AufenthG – Wirkungen von Widerspruch und Klage (không tự hoãn thi hành)",
        url: "https://www.gesetze-im-internet.de/aufenthg_2004/__84.html",
        tier: "law",
      },
    ],
    relatedGuides: ["verlaengerung", "bab-bafoeg"],
    vocab: [
      { term: "Widerspruch", article: "der", meaning: "đơn khiếu nại hành chính" },
      { term: "Bescheid", article: "der", meaning: "quyết định hành chính" },
      { term: "Rechtsbehelfsbelehrung", article: "die", meaning: "mục hướng dẫn quyền & thời hạn khiếu nại cuối thư" },
      { term: "Akteneinsicht", article: "die", meaning: "quyền xem hồ sơ vụ việc" },
    ],
    requiresWetSignature: true,
    wetSignatureNote:
      "Widerspruch theo § 70 VwGO BẮT BUỘC nộp bằng văn bản giấy có chữ ký tay gốc (hoặc tới trực tiếp cơ quan lập biên bản „zur Niederschrift“). Email thông thường KHÔNG hợp lệ!",
    sendingTips: [
      "Chỉ dùng mẫu này khi mục „Rechtsbehelfsbelehrung“ cuối quyết định ghi „Widerspruch“. Nếu ghi „Klage“ (nhiều lĩnh vực ở Bayern, NRW và một số bang khác), bạn phải kiện thẳng ra toà trong cùng thời hạn — KHÔNG dùng mẫu này! Với quyết định thuế & Kindergeld thì gọi là „Einspruch“ (§ 347 AO: thuế tốt nhất gửi qua ELSTER, Kindergeld gửi Familienkasse).",
      "Tính hạn 1 tháng: thư gửi bưu điện thường được tính đã nhận vào ngày thứ 4 sau ngày gửi (§ 41 VwVfG). ĐẶC BIỆT: nếu thư đến bằng phong bì màu vàng (Postzustellungsurkunde), hạn 1 tháng tính ngay từ ngày ghi trên phong bì (KHÔNG cộng 4 ngày). Thiếu hoặc sai hướng dẫn khiếu nại thì hạn là 1 năm (§ 58 VwGO).",
      "Lưu ý § 84 AufenthG: khiếu nại KHÔNG phải lúc nào cũng tạm hoãn nghĩa vụ thi hành (vd. từ chối gia hạn thẻ cư trú, đòi phí hay thuế). Hãy mang quyết định hỏi ngay nơi tư vấn miễn phí (MBE / JMD) hoặc luật sư chuyên ngành (Fachanwalt).",
    ],
    fields: [
      ...standardSenderFields({ withDob: true }),
      ...standardRecipientFields({
        nameLabel: "Cơ quan ban hành quyết định (hoặc cơ quan ghi trong Rechtsbehelfsbelehrung)",
        namePlaceholder: "Agentur für Arbeit / Familienkasse / Ausländerbehörde …",
      }),
      {
        id: "aktenzeichen",
        label: "Mã hồ sơ / Số quyết định (Aktenzeichen / BG-Nummer)",
        germanHint: "Ghi trên quyết định Bescheid",
        placeholder: "AZ 77889/2026",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "bescheidDate",
        label: "Ngày ghi trên quyết định (Bescheid vom)",
        germanHint: "Datum des Bescheids",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "receivedDate",
        label: "Ngày bạn nhận được thư (tuỳ chọn)",
        germanHint: "Zugangsdatum (optional)",
        type: "date",
        section: "details",
      },
      {
        id: "bescheidSubject",
        label: "Nội dung quyết định (tiếng Đức)",
        germanHint: "z. B. Ablehnungsbescheid BAB / Rückforderungsbescheid",
        placeholder: "Bescheid über die Ablehnung von Berufsausbildungsbeihilfe",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "reason",
        label: "Lý do ngắn (không bắt buộc — có thể gửi giải trình chi tiết sau; có nút AI dịch)",
        germanHint: "Kurze Begründung (optional)",
        placeholder: "Die vorgelegten Einkommensnachweise wurden bei der Berechnung nicht vollständig berücksichtigt.",
        type: "textarea",
        section: "details",
        translateToGerman: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const az = valOrBlank(v, "aktenzeichen", "Aktenzeichen");
      const received = (v.receivedDate ?? "").trim();
      const reason = (v.reason ?? "").trim();
      const metaLines = [{ label: "Aktenzeichen", value: az }];
      if ((v.senderDob ?? "").trim()) {
        metaLines.push({ label: "Geburtsdatum", value: formatDateDe(v.senderDob) });
      }
      metaLines.push({ label: "Datum", value: todayDe });

      const bodyParagraphs = [
        `hiermit lege ich gegen Ihren ${valOrBlank(v, "bescheidSubject", "Bescheid")} vom ${formatDateDe(v.bescheidDate)}${received ? `, mir zugegangen am ${formatDateDe(received)}` : ""}, (Aktenzeichen: ${az}) fristgerecht Widerspruch ein.`,
      ];
      if (reason) bodyParagraphs.push(`Vorläufige Begründung: ${reason}`);
      bodyParagraphs.push(
        "Zur Wahrung der gesetzlichen Frist erfolgt dieser Widerspruch zunächst ohne abschließende Begründung. Eine ausführliche Begründung werde ich nach eingehender Prüfung – gegebenenfalls nach erfolgter Akteneinsicht – gesondert nachreichen.",
        "Ich bitte um eine schriftliche Eingangsbestätigung sowie um Gewährung von Akteneinsicht in die dem Bescheid zugrunde liegenden Unterlagen gemäß § 29 VwVfG (bzw. § 25 SGB X).",
      );

      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Behörde"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Fristwahrender Widerspruch gegen Ihren Bescheid vom ${formatDateDe(v.bescheidDate)}`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs,
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
];
