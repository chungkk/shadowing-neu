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

export const HOUSING_TEMPLATES: LetterTemplateDefinition[] = [
  {
    id: "cham-dut-hop-dong-thue-nha",
    category: "nha-o",
    format: "din5008",
    title: "Chấm dứt hợp đồng thuê nhà (Kündigung Mietvertrag)",
    englishTitle: "Ending your tenancy",
    germanTitle: "Ordentliche Kündigung des Mietvertrags",
    summary:
      "Đơn chấm dứt hợp đồng thuê nhà đúng thời hạn 3 tháng theo § 573c BGB, yêu cầu xác nhận bằng văn bản và hẹn ngày bàn giao chìa khoá (Wohnungsübergabe).",
    seoTitle: "Mẫu đơn chấm dứt hợp đồng thuê nhà tiếng Đức (Kündigung Mietvertrag) – § 573c BGB",
    seoDescription:
      "Mẫu đơn huỷ hợp đồng thuê nhà tại Đức chuẩn DIN 5008 theo §§ 568, 573c BGB. Lưu ý bắt buộc chữ ký tay tất cả người thuê và hạn báo trước 3 tháng.",
    keywords: [
      "Kündigung Mietvertrag Muster",
      "mẫu đơn chấm dứt hợp đồng thuê nhà Đức",
      "huỷ hợp đồng thuê nhà tiếng Đức",
      "§ 573c BGB",
    ],
    laws: ["§ 568 BGB", "§ 573c BGB", "§ 126 BGB", "§ 549 BGB"],
    sources: [
      {
        title: "§ 568 BGB – Form und Inhalt der Kündigung",
        url: "https://www.gesetze-im-internet.de/bgb/__568.html",
        tier: "law",
      },
      {
        title: "§ 573c BGB – Fristen der ordentlichen Kündigung",
        url: "https://www.gesetze-im-internet.de/bgb/__573c.html",
        tier: "law",
      },
      {
        title: "§ 126 BGB – Schriftform",
        url: "https://www.gesetze-im-internet.de/bgb/__126.html",
        tier: "law",
      },
      {
        title: "§ 549 BGB – Ngoại lệ (phòng có đồ đạc nằm trong nhà chủ đang ở)",
        url: "https://www.gesetze-im-internet.de/bgb/__549.html",
        tier: "law",
      },
    ],
    relatedGuides: ["mietrecht-maengel-auszug", "wohnung", "abmeldung-beitragserstattung"],
    vocab: [
      { term: "Mietvertrag", article: "der", meaning: "hợp đồng thuê nhà" },
      { term: "Kündigungsfrist", article: "die", meaning: "thời hạn báo trước khi huỷ hợp đồng" },
      { term: "Wohnungsübergabe", article: "die", meaning: "buổi bàn giao căn hộ" },
      { term: "Übergabeprotokoll", article: "das", meaning: "biên bản bàn giao nhà" },
    ],
    requiresWetSignature: true,
    wetSignatureNote:
      "Theo § 568 Abs. 1 BGB, đơn huỷ hợp đồng thuê nhà BẮT BUỘC phải là bản giấy có chữ ký tay gốc của TẤT CẢ những người cùng đứng tên trên hợp đồng thuê. Gửi email/WhatsApp/ảnh chụp đều VÔ HIỆU!",
    sendingTips: [
      "Thư phải đến tay chủ nhà chậm nhất vào NGÀY LÀM VIỆC THỨ 3 của tháng đầu tiên trong chu kỳ 3 tháng (vd muốn trả nhà ngày 31.03 thì chủ nhà phải nhận được thư muộn nhất ngày làm việc thứ 3 của tháng 01). Lưu ý: phòng có sẵn đồ đạc nằm trong chính căn hộ chủ nhà đang ở có thể áp dụng thời hạn ngắn hơn (§ 573c Abs. 3 BGB).",
      "Gửi bằng Einwurf-Einschreiben (giữ biên lai và ảnh chụp trước khi bỏ phong bì) hoặc đưa trực tiếp có người làm chứng / chủ nhà ký nhận ngày.",
      "Cụm từ „hilfsweise zum nächstmöglichen Zeitpunkt“ trong mẫu giúp đơn vẫn có hiệu lực cho kỳ gần nhất nếu bạn lỡ tính lệch ngày.",
    ],
    fields: [
      ...standardSenderFields(),
      {
        id: "coTenants",
        label: "Họ tên người cùng đứng tên hợp đồng thuê (nếu có)",
        germanHint: "Weitere Hauptmieter (optional)",
        placeholder: "Trần Thị Bình",
        type: "text",
        section: "sender",
      },
      ...standardRecipientFields({
        nameLabel: "Tên chủ nhà hoặc công ty quản lý (Vermieter / Hausverwaltung)",
        namePlaceholder: "Muster Immobilien GmbH / Herr Max Mustermann",
      }),
      {
        id: "apartmentDesc",
        label: "Địa chỉ / vị trí căn hộ đang thuê",
        germanHint: "Mietobjekt (Adresse, Etage, ggf. Wohnungsnummer)",
        placeholder: "Musterstraße 12, 3. OG links, 10115 Berlin",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "unit",
        label: "Vị trí căn hộ (vd. 2. OG links, không bắt buộc)",
        germanHint: "Lage der Wohnung (optional)",
        placeholder: "2. OG links",
        type: "text",
        section: "details",
      },
      {
        id: "contractDate",
        label: "Ngày ký hợp đồng thuê (nếu nhớ)",
        germanHint: "Datum des Mietvertrags (optional)",
        type: "date",
        section: "details",
      },
      {
        id: "endDate",
        label: "Ngày muốn kết thúc hợp đồng (cuối tháng)",
        germanHint: "Gewünschtes Vertragsende",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "iban",
        label: "IBAN nhận lại tiền đặt cọc (không bắt buộc)",
        germanHint: "IBAN für die Kautionsrückzahlung (optional)",
        placeholder: "DE89 3704 0044 0532 0130 00",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const coTenants = (v.coTenants ?? "").trim();
      const contractDate = (v.contractDate ?? "").trim();
      const unit = (v.unit ?? "").trim();
      const iban = (v.iban ?? "").trim();
      const sigName = coTenants ? `${sender.senderName} & ${coTenants}` : sender.senderName;
      const bodyParagraphs = [
        `hiermit kündige ich${coTenants ? " / kündigen wir" : ""} den bestehenden Mietvertrag${contractDate ? ` vom ${formatDateDe(contractDate)}` : ""} für die Wohnung in ${valOrBlank(v, "apartmentDesc", "Adresse der Mietwohnung")}${unit ? ` (${unit})` : ""} ordentlich und fristgerecht zum ${formatDateDe(v.endDate)}, hilfsweise zum nächstmöglichen gesetzlichen Zeitpunkt.${coTenants ? ` Diese Kündigung wird auch von ${coTenants} (weitere Mieter laut Mietvertrag) erklärt und unterschrieben.` : ""}`,
        "Ich bitte Sie um eine schriftliche Bestätigung des Eingangs dieser Kündigung sowie des genauen Beendigungsdatums.",
        "Zudem bitte ich um frühzeitige Terminvorschläge für die gemeinsame Wohnungsübergabe einschließlich der Erstellung eines Übergabeprotokolls.",
      ];
      if (iban) {
        bodyParagraphs.push(
          `Bitte überweisen Sie die Mietkaution nach Beendigung des Mietverhältnisses auf folgendes Konto: IBAN ${iban}, Kontoinhaber/in: ${sender.senderName}.`,
        );
      }
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: coTenants ? [sender.senderName, coTenants, ...sender.senderLines.slice(1)] : sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Vermieter / Hausverwaltung"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Ordentliche Kündigung des Mietvertrags – ${valOrBlank(v, "apartmentDesc", "Adresse der Mietwohnung")}${unit ? ` (${unit})` : ""}`,
        salutation: buildSalutation(v.recipientContact || v.recipientName),
        bodyParagraphs,
        closing: "Mit freundlichen Grüßen",
        signatureName: sigName,
      };
    },
  },
  {
    id: "bao-hu-hong-can-ho",
    category: "nha-o",
    format: "din5008",
    title: "Báo hư hỏng trong căn hộ cho chủ nhà (Mängelanzeige)",
    englishTitle: "Reporting a defect to your landlord",
    germanTitle: "Mängelanzeige und Bitte um Mängelbeseitigung",
    summary:
      "Thư thông báo chính thức khi căn hộ gặp sự cố (hỏng sưởi, nấm mốc, rò nước, cửa sổ hở…) và đặt thời hạn sửa chữa hợp lý theo §§ 535, 536c BGB.",
    seoTitle: "Mẫu thư báo hư hỏng nhà cho chủ nhà Đức (Mängelanzeige) – § 536c BGB",
    seoDescription:
      "Mẫu thư Mängelanzeige tiếng Đức chuẩn DIN 5008 báo hỏng sưởi, nấm mốc, rò nước cho chủ nhà kèm mốc hạn sửa chữa hợp lý.",
    keywords: [
      "Mängelanzeige Vermieter Muster",
      "báo hỏng nhà cho chủ nhà Đức",
      "nấm mốc sưởi hỏng Mietminderung",
      "§ 536c BGB",
    ],
    laws: ["§ 535 BGB", "§ 536c BGB"],
    sources: [
      {
        title: "§ 535 BGB – Inhalt und Hauptpflichten des Mietvertrags",
        url: "https://www.gesetze-im-internet.de/bgb/__535.html",
        tier: "law",
      },
      {
        title: "§ 536c BGB – Während der Mietzeit auftretende Mängel; Mängelanzeige",
        url: "https://www.gesetze-im-internet.de/bgb/__536c.html",
        tier: "law",
      },
    ],
    relatedGuides: ["mietrecht-maengel-auszug", "wohnung"],
    vocab: [
      { term: "Mängelanzeige", article: "die", meaning: "thông báo hư hỏng" },
      { term: "Mängelbeseitigung", article: "die", meaning: "việc khắc phục hư hỏng" },
      { term: "Heizungsausfall", article: "der", meaning: "sự cố hỏng hệ thống sưởi" },
      { term: "Schimmelbefall", article: "der", meaning: "tình trạng nấm mốc" },
    ],
    sendingTips: [
      "Chụp ảnh, quay video có ngày giờ và ghi nhật ký sự cố (nhiệt độ phòng nếu hỏng sưởi) trước khi gửi.",
      "KHÔNG tự ý trừ tiền thuê nhà (Mietminderung) mà chưa tham vấn Mieterverein hoặc luật sư, vì trừ quá mức có thể dẫn đến rủi ro bị chấm dứt hợp đồng.",
      "Nếu sự cố khẩn cấp (vỡ ống nước, hỏng sưởi giữa mùa đông), gọi điện báo ngay đồng thời gửi văn bản này để lưu bằng chứng.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên chủ nhà / Hausverwaltung",
        namePlaceholder: "Hausverwaltung Muster GmbH",
      }),
      {
        id: "apartmentDesc",
        label: "Địa chỉ căn hộ",
        germanHint: "Mietwohnung",
        placeholder: "Musterstraße 12, 2. OG rechts, 10115 Berlin",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "location",
        label: "Vị trí hư hỏng trong nhà (vd. Bad, Küche, Wohnzimmer)",
        germanHint: "Ort in der Wohnung",
        placeholder: "Wohnzimmer und Schlafzimmer",
        type: "text",
        section: "details",
      },
      {
        id: "noticedDate",
        label: "Ngày phát hiện hư hỏng",
        germanHint: "Festgestellt am",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "defectDesc",
        label: "Mô tả hư hỏng (viết tiếng Đức hoặc tiếng Việt rồi bấm AI dịch)",
        germanHint: "Beschreibung des Mangels (Raum, Art, Ausmaß)",
        placeholder: "Die Heizung im Wohnzimmer und Schlafzimmer bleibt seit dem 02.12.2026 vollständig kalt (Raumtemperatur unter 16 °C).",
        type: "textarea",
        section: "details",
        required: true,
        translateToGerman: true,
      },
      {
        id: "fixDeadline",
        label: "Hạn sửa chữa đề nghị (thường 7–14 ngày; hỏng sưởi mùa đông 2–3 ngày)",
        germanHint: "Frist zur Beseitigung",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "availability",
        label: "Thời gian bạn có nhà để thợ đến (không bắt buộc)",
        germanHint: "Erreichbarkeit für Handwerkertermin (optional)",
        placeholder: "Werktags ab 16:00 Uhr oder samstags ganztags",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const location = (v.location ?? "").trim();
      const availability = (v.availability ?? "").trim();
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Vermieter / Hausverwaltung"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Mängelanzeige für die Wohnung ${valOrBlank(v, "apartmentDesc", "Adresse der Wohnung")}`,
        salutation: buildSalutation(v.recipientContact || v.recipientName),
        bodyParagraphs: [
          `hiermit zeige ich Ihnen gemäß § 536c BGB folgenden Mangel in der von mir gemieteten Wohnung (${valOrBlank(v, "apartmentDesc", "Adresse")}) an, der seit dem ${formatDateDe(v.noticedDate)} besteht:`,
          `${location ? `Ort: ${location}\n` : ""}${valOrBlank(v, "defectDesc", "Beschreibung des Mangels")}`,
          `Ich bitte Sie, den genannten Mangel fachgerecht bis spätestens zum ${formatDateDe(v.fixDeadline)} beseitigen zu lassen und mir kurzfristig mitzuteilen, wann ein Handwerkertermin stattfinden kann.${availability ? ` Für eine Besichtigung oder einen Handwerkertermin bin ich zu folgenden Zeiten erreichbar: ${availability}.` : ""}`,
          "Bis zur vollständigen Behebung des Mangels behalte ich mir meine gesetzlichen Rechte ausdrücklich vor. Für Rückfragen und zur Terminabsprache erreichen Sie mich unter den oben genannten Kontaktdaten.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "doi-tien-dat-coc-nha",
    category: "nha-o",
    format: "din5008",
    title: "Đề nghị hoàn trả tiền đặt cọc thuê nhà (Mietkaution)",
    englishTitle: "Asking for your rental deposit back",
    germanTitle: "Aufforderung zur Abrechnung und Rückzahlung der Mietkaution",
    summary:
      "Thư yêu cầu chủ nhà quyết toán và chuyển lại tiền cọc thuê nhà (kèm lãi phát sinh) sau khi đã bàn giao nhà không hư hỏng theo § 551 BGB.",
    seoTitle: "Mẫu thư đòi lại tiền cọc thuê nhà Đức (Mietkaution zurückfordern) – § 551 BGB",
    seoDescription:
      "Mẫu thư DIN 5008 yêu cầu chủ nhà trả lại tiền đặt cọc Mietkaution kèm IBAN và hạn chuyển khoản rõ ràng.",
    keywords: [
      "Mietkaution zurückfordern Muster",
      "đòi tiền cọc thuê nhà Đức",
      "hoàn trả Mietkaution",
      "§ 551 BGB",
    ],
    laws: ["§ 551 BGB"],
    sources: [
      {
        title: "§ 551 BGB – Begrenzung und Anlage von Mietsicherheiten",
        url: "https://www.gesetze-im-internet.de/bgb/__551.html",
        tier: "law",
      },
    ],
    relatedGuides: ["mietrecht-maengel-auszug", "wohnung", "abmeldung-beitragserstattung"],
    vocab: [
      { term: "Mietkaution", article: "die", meaning: "tiền đặt cọc thuê nhà" },
      { term: "Rückzahlung", article: "die", meaning: "sự hoàn trả tiền" },
      { term: "Prüfungsfrist", article: "die", meaning: "thời gian chủ nhà kiểm tra sau trả nhà" },
    ],
    sendingTips: [
      "Chủ nhà thường có thời gian kiểm tra hợp lý khoảng 3–6 tháng sau khi trả nhà. Nếu còn chờ quyết toán Nebenkosten cuối năm, chủ nhà chỉ được giữ lại một phần tương ứng khoản dự kiến, phần còn lại phải hoàn trả.",
      "Đính kèm bản photo biên bản bàn giao nhà (Übergabeprotokoll) nếu biên bản xác nhận không có hư hỏng.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên chủ nhà cũ / Hausverwaltung",
        namePlaceholder: "Herr / Frau / Hausverwaltung …",
      }),
      {
        id: "oldApartment",
        label: "Địa chỉ căn hộ cũ đã trả",
        germanHint: "Ehemalige Mietwohnung",
        placeholder: "Alte Straße 5, 10115 Berlin",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "tenancyEndDate",
        label: "Ngày kết thúc hợp đồng thuê (không bắt buộc)",
        germanHint: "Ende des Mietverhältnisses (optional)",
        type: "date",
        section: "details",
      },
      {
        id: "handoverDate",
        label: "Ngày bàn giao trả nhà",
        germanHint: "Datum der Wohnungsübergabe",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "depositAmount",
        label: "Số tiền đặt cọc (EUR)",
        germanHint: "Höhe der Kaution",
        placeholder: "1.500,00 EUR",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "iban",
        label: "Số tài khoản IBAN nhận tiền hoàn trả",
        germanHint: "Ihre IBAN (chỉ xử lý trên máy bạn)",
        placeholder: "DE89 3704 0044 0532 0130 00",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "paymentDeadline",
        label: "Hạn chuyển khoản đề nghị (thường sau 14 ngày)",
        germanHint: "Zahlungsfrist",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const tenancyEnd = (v.tenancyEndDate ?? "").trim();
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Ehemaliger Vermieter"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Abrechnung und Rückzahlung der Mietkaution – ${valOrBlank(v, "oldApartment", "ehemalige Wohnung")}`,
        salutation: buildSalutation(v.recipientContact || v.recipientName),
        bodyParagraphs: [
          `das Mietverhältnis über die Wohnung in ${valOrBlank(v, "oldApartment", "ehemalige Wohnung")} ${tenancyEnd ? `endete am ${formatDateDe(tenancyEnd)}` : "ist beendet"}. Die ordnungsgemäße Wohnungsübergabe erfolgte am ${formatDateDe(v.handoverDate)}.`,
          `Zu Beginn des Mietverhältnisses habe ich eine Mietkaution in Höhe von ${valOrBlank(v, "depositAmount", "Betrag")} geleistet. Da mir bislang weder eine Kautionsabrechnung noch eine Rückzahlung vorliegt, bitte ich Sie höflich um Abrechnung der Kaution einschließlich der angefallenen Zinsen gemäß § 551 Abs. 3 BGB sowie um Überweisung des Guthabens bis zum ${formatDateDe(v.paymentDeadline)} auf folgendes Konto:`,
          `Kontoinhaber: ${sender.senderName}\nIBAN: ${valOrBlank(v, "iban", "IBAN")}`,
          "Sollten Sie aufgrund einer noch ausstehenden Betriebskostenabrechnung einen angemessenen Teilbetrag einbehalten müssen, bitte ich um unverzügliche Auszahlung des unstreitigen Restbetrags und eine entsprechende schriftliche Mitteilung.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "xin-giay-xac-nhan-chu-nha",
    category: "nha-o",
    format: "email",
    title: "Xin giấy xác nhận dọn vào của chủ nhà (Wohnungsgeberbestätigung)",
    englishTitle: "Requesting landlord move-in confirmation",
    germanTitle: "Bitte um Ausstellung der Wohnungsgeberbestätigung nach § 19 BMG",
    summary:
      "Email nhắc chủ nhà hoặc người cho thuê lại cấp tờ giấy Wohnungsgeberbestätigung trong vòng 2 tuần kể từ ngày dọn vào để bạn kịp đi đăng ký hộ khẩu (Anmeldung).",
    seoTitle: "Mẫu email xin Wohnungsgeberbestätigung từ chủ nhà Đức – § 19 BMG",
    seoDescription:
      "Mẫu email tiếng Đức chuẩn yêu cầu chủ nhà cấp giấy xác nhận dọn vào Wohnungsgeberbestätigung theo § 19 BMG để làm Anmeldung.",
    keywords: [
      "Wohnungsgeberbestätigung anfordern Muster",
      "xin giấy xác nhận chủ nhà Đức",
      "§ 19 BMG",
      "Anmeldung Đức",
    ],
    laws: ["§ 17 BMG", "§ 19 BMG"],
    sources: [
      {
        title: "§ 19 BMG – Mitwirkung des Wohnungsgebers",
        url: "https://www.gesetze-im-internet.de/bmg/__19.html",
        tier: "law",
      },
      {
        title: "§ 17 BMG – Anmeldung, Abmeldung",
        url: "https://www.gesetze-im-internet.de/bmg/__17.html",
        tier: "law",
      },
    ],
    relatedGuides: ["anmeldung", "wohnung"],
    vocab: [
      { term: "Wohnungsgeberbestätigung", article: "die", meaning: "giấy xác nhận của chủ nhà khi dọn vào" },
      { term: "Einzugsdatum", article: "das", meaning: "ngày dọn vào ở" },
      { term: "Meldebehörde", article: "die", meaning: "cơ quan đăng ký cư trú (Bürgeramt)" },
    ],
    sendingTips: [
      "Theo § 19 Abs. 1 BMG, chủ nhà CÓ NGHĨA VỤ pháp lý cấp giấy này trong vòng 2 tuần kể từ ngày bạn dọn vào. Hợp đồng thuê nhà thông thường KHÔNG thay thế được Wohnungsgeberbestätigung.",
      "Nếu chủ nhà từ chối hoặc giấy không đến kịp hạn 2 tuần, bạn phải báo ngay cho cơ quan đăng ký cư trú (Meldebehörde) theo § 19 Abs. 2 BMG để tránh bị phạt.",
      "Nếu bạn ở ghép (WG) và ký hợp đồng thuê lại (Untermietvertrag), người đứng tên hợp đồng chính (Hauptmieter) sẽ là Wohnungsgeber ký giấy này cho bạn.",
    ],
    fields: [
      {
        id: "senderName",
        label: "Họ và tên của bạn",
        germanHint: "Vor- und Nachname",
        placeholder: "Nguyễn Văn An",
        type: "text",
        section: "sender",
        required: true,
        persistKey: "name",
      },
      {
        id: "senderPhone",
        label: "Số điện thoại (tuỳ chọn)",
        germanHint: "Telefonnummer",
        placeholder: "+49 170 1234567",
        type: "text",
        section: "sender",
        persistKey: "phone",
      },
      {
        id: "landlordName",
        label: "Tên chủ nhà / công ty quản lý",
        germanHint: "Name des Vermieters / der Hausverwaltung",
        placeholder: "Frau Müller / Hausverwaltung Muster",
        type: "text",
        section: "recipient",
        required: true,
      },
      {
        id: "recipientEmail",
        label: "Email của chủ nhà (tuỳ chọn)",
        germanHint: "E-Mail-Adresse",
        placeholder: "vermieter@example.de",
        type: "text",
        section: "recipient",
      },
      {
        id: "apartmentAddress",
        label: "Địa chỉ căn hộ mới",
        germanHint: "Anschrift der neuen Wohnung",
        placeholder: "Musterstraße 12, 2. OG, 10115 Berlin",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "moveInDate",
        label: "Ngày dọn vào ở",
        germanHint: "Einzugsdatum",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "occupants",
        label: "Họ tên tất cả người cùng dọn vào (mỗi dòng 1 người)",
        germanHint: "Namen aller einziehenden Personen",
        placeholder: "Nguyễn Văn An\nTrần Thị Bình",
        type: "textarea",
        section: "details",
        required: true,
      },
    ],
    render: (v) => {
      const name = valOrBlank(v, "senderName", "Vor- und Nachname");
      const landlord = (v.landlordName ?? "").trim();
      const occupants = linesFromTextarea(v.occupants);
      const occText = occupants.length > 0 ? occupants.map((o) => `• ${o}`).join("\n") : `• ${name}`;
      const salutation = buildSalutation(landlord);
      const sig = [name];
      if ((v.senderPhone ?? "").trim()) sig.push(`Tel.: ${v.senderPhone.trim()}`);
      return {
        kind: "email",
        toEmail: (v.recipientEmail ?? "").trim() || undefined,
        subject: `Bitte um Ausstellung der Wohnungsgeberbestätigung – ${valOrBlank(v, "apartmentAddress", "Adresse")}`,
        salutation,
        bodyParagraphs: [
          `für die fristgerechte Anmeldung meines Wohnsitzes beim Bürgeramt (§ 17 BMG) benötige ich eine ausgefüllte und unterschriebene Wohnungsgeberbestätigung gemäß § 19 BMG.`,
          `Hier die Angaben für das Formular:\nWohnung: ${valOrBlank(v, "apartmentAddress", "Adresse der Wohnung")}\nEinzugsdatum: ${formatDateDe(v.moveInDate)}\nEinziehende Personen:\n${occText}`,
          "Da die Anmeldung innerhalb von zwei Wochen nach dem Einzug erfolgen muss, wäre ich Ihnen für eine baldige Zusendung als PDF per E-Mail oder im Original sehr dankbar. Falls Sie die Bestätigung elektronisch an die Meldebehörde übermitteln, teilen Sie mir bitte das Zuordnungsmerkmal mit. Vielen Dank im Voraus!",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureLines: sig,
      };
    },
  },
  {
    id: "huy-phi-truyen-hinh-rundfunkbeitrag",
    category: "nha-o",
    format: "din5008",
    title: "Huỷ hoặc gộp mã đóng phí truyền hình (Rundfunkbeitrag)",
    englishTitle: "Deregistering from the broadcasting fee",
    germanTitle: "Abmeldung einer Wohnung beim Beitragsservice (ARD, ZDF, Deutschlandradio)",
    summary:
      "Thư gửi Beitragsservice để huỷ mã đóng phí khi bạn chuyển sang ở chung với người đã đóng phí (WG/gia đình) hoặc rời khỏi nước Đức vĩnh viễn.",
    seoTitle: "Mẫu đơn huỷ phí truyền hình Đức (Abmeldung Rundfunkbeitrag) chuẩn DIN 5008",
    seoDescription:
      "Mẫu thư Abmeldung gửi ARD ZDF Beitragsservice khi gộp phòng ở chung hoặc rời khỏi Đức (Abmeldebestätigung). Điền form & tải PDF miễn phí.",
    keywords: [
      "Abmeldung Rundfunkbeitrag Muster",
      "huỷ phí truyền hình ARD ZDF",
      "gộp mã đóng phí truyền hình Đức",
    ],
    laws: ["§ 2 RBStV", "§ 7 RBStV", "§ 8 RBStV"],
    sources: [
      {
        title: "§ 8 RBStV – Anzeigepflicht (An- und Abmeldung)",
        url: "https://www.gesetze-bayern.de/Content/Document/RBeitrStV-8",
        tier: "law",
      },
      {
        title: "§ 7 RBStV – Beginn und Ende der Beitragspflicht",
        url: "https://www.gesetze-bayern.de/Content/Document/RBeitrStV-7",
        tier: "law",
      },
      {
        title: "Cổng chính thức Beitragsservice – Abmelden einer Wohnung",
        url: "https://www.rundfunkbeitrag.de/buergerinnen_und_buerger/formulare/abmelden/index_ger.html",
        tier: "official",
      },
    ],
    relatedGuides: ["rundfunkbeitrag", "abmeldung-beitragserstattung"],
    vocab: [
      { term: "Beitragsnummer", article: "die", meaning: "mã số đóng phí truyền hình (9 chữ số)" },
      { term: "Abmeldung", article: "die", meaning: "việc báo huỷ đăng ký" },
      { term: "Abmeldebestätigung", article: "die", meaning: "giấy xác nhận cắt hộ khẩu khi rời Đức" },
    ],
    sendingTips: [
      "Phí chỉ dừng từ CUỐI THÁNG mà Beitragsservice nhận được thông báo, KHÔNG huỷ ngược về trước được (§ 7, § 8 RBStV) — hãy gửi ngay khi chuyển. Đăng ký/cắt hộ khẩu ở Bürgeramt KHÔNG tự huỷ phí truyền hình.",
      "Mỗi căn hộ ở Đức chỉ phải đóng 1 suất phí (18,36 €/tháng). Nếu chuyển vào ở chung với người đã đóng, chỉ cần ghi mã Beitragsnummer của người đó; nếu rời hẳn Đức thì đính kèm bản photo Abmeldebestätigung.",
      "Cách nhanh nhất là điền miễn phí trực tiếp trên cổng chính thức rundfunkbeitrag.de (tuyệt đối không dùng các trang dịch vụ tư nhân thu phí làm hộ).",
    ],
    fields: [
      ...standardSenderFields(),
      {
        id: "beitragsnummer",
        label: "Mã số đóng phí của bạn (Beitragsnummer – 9 chữ số)",
        germanHint: "Ihre Beitragsnummer",
        placeholder: "123 456 789",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "reasonType",
        label: "Lý do huỷ mã đóng phí",
        type: "select",
        section: "details",
        required: true,
        defaultValue: "shared",
        options: [
          { value: "shared", label: "Chuyển sang ở chung căn hộ đã có người đóng phí" },
          { value: "abroad", label: "Chuyển hẳn ra nước ngoài (rời khỏi Đức)" },
          { value: "nebenwohnung", label: "Trả căn hộ phụ (Aufgabe einer Nebenwohnung)" },
        ],
      },
      {
        id: "moveOutDate",
        label: "Ngày rời khỏi căn hộ cũ / ngày rời Đức",
        germanHint: "Auszugsdatum",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "newAddress",
        label: "Địa chỉ mới (kể cả khi ở nước ngoài, tuỳ chọn)",
        germanHint: "Neue Anschrift (optional, auch im Ausland)",
        placeholder: "Số 12 Phố Huế, Hà Nội, Vietnam",
        type: "text",
        section: "details",
      },
      {
        id: "otherPayerName",
        label: "Họ tên người đang đóng phí ở căn hộ mới (nếu ở chung)",
        germanHint: "Name des Beitragszahlers (nur bei Zusammenzug)",
        placeholder: "Trần Thị Bình",
        type: "text",
        section: "details",
      },
      {
        id: "otherBeitragsnummer",
        label: "Mã Beitragsnummer của người đang đóng (nếu ở chung)",
        germanHint: "Beitragsnummer der anderen Person",
        placeholder: "987 654 321",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const nr = valOrBlank(v, "beitragsnummer", "Beitragsnummer");
      const newAddr = (v.newAddress ?? "").trim();
      const isAbroad = v.reasonType === "abroad";
      const isNeben = v.reasonType === "nebenwohnung";
      const bodyParagraphs = isAbroad
        ? [
            `hiermit melde ich meine bisherige Wohnung unter der Beitragsnummer ${nr} zum ${formatDateDe(v.moveOutDate)} ab, da ich meinen Wohnsitz dauerhaft ins Ausland verlege.${newAddr ? `\nMeine neue Anschrift lautet: ${newAddr}` : ""}`,
            "Als Nachweis füge ich eine Kopie meiner amtlichen Abmeldebestätigung bei.",
            "Ich bitte Sie, mein Beitragskonto zu schließen, ein eventuell bestehendes SEPA-Lastschriftmandat zu beenden und mir eine schriftliche Abmeldebestätigung (sowie ggf. eine Erstattung zu viel gezahlter Beiträge) zuzusenden.",
          ]
        : isNeben
          ? [
              `hiermit melde ich meine bisherige Nebenwohnung unter der Beitragsnummer ${nr} zum ${formatDateDe(v.moveOutDate)} ab, da ich diese Wohnung aufgegeben habe.${newAddr ? `\nMeine aktuelle Anschrift lautet: ${newAddr}` : ""}`,
              "Nachweise (z. B. die Abmeldebestätigung des Einwohnermeldeamts) reiche ich auf Verlangen gern nach. Bitte bestätigen Sie mir die Abmeldung schriftlich und beenden Sie ein ggf. erteiltes SEPA-Lastschriftmandat.",
            ]
          : [
              `hiermit melde ich mein Beitragskonto (Beitragsnummer: ${nr}) zum ${formatDateDe(v.moveOutDate)} ab, da ich in eine gemeinsame Wohnung eingezogen bin, für die der Rundfunkbeitrag bereits angemeldet ist.${newAddr ? `\nMeine neue Anschrift lautet: ${newAddr}` : ""}`,
              `Der Rundfunkbeitrag für diese Wohnung wird bereits entrichtet von:\nName: ${valOrBlank(v, "otherPayerName", "Name des Beitragszahlers")}\nBeitragsnummer: ${valOrBlank(v, "otherBeitragsnummer", "Beitragsnummer")}`,
              "Ich bitte um schriftliche Bestätigung der Abmeldung sowie um Beendigung meines ggf. erteilten SEPA-Lastschriftmandats.",
            ];
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: ["ARD ZDF Deutschlandradio", "Beitragsservice", "50656 Köln"],
        metaLines: [
          { label: "Beitragsnummer", value: nr },
          { label: "Datum", value: todayDe },
        ],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Abmeldung meiner Wohnung – Beitragsnummer ${nr}`,
        salutation: "Sehr geehrte Damen und Herren,",
        bodyParagraphs,
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
        attachments: isAbroad ? ["Kopie der Abmeldebestätigung"] : undefined,
      };
    },
  },
  {
    id: "xin-phep-cho-thue-lai-phong",
    category: "nha-o",
    format: "din5008",
    title: "Xin phép chủ nhà cho thuê lại một phòng (Untervermietung)",
    englishTitle: "Asking permission to sublet a room",
    germanTitle: "Bitte um Erlaubnis zur Untervermietung gemäß § 553 BGB",
    summary:
      "Thư xin sự đồng ý bằng văn bản của chủ nhà khi bạn muốn cho thuê lại một phần căn hộ (đi thực tập, đi công tác/trao đổi hoặc chia sẻ chi phí sinh hoạt).",
    seoTitle: "Mẫu đơn xin phép chủ nhà cho thuê lại phòng ở Đức (Untervermietung) – § 553 BGB",
    seoDescription:
      "Mẫu thư DIN 5008 xin phép chủ nhà cho thuê lại phòng (Untervermietung) theo §§ 540, 553 BGB tại Đức.",
    keywords: [
      "Untervermietung Erlaubnis Muster",
      "xin phép cho thuê lại phòng ở Đức",
      "§ 553 BGB",
    ],
    laws: ["§ 540 BGB", "§ 543 BGB", "§ 553 BGB"],
    sources: [
      {
        title: "§ 553 BGB – Gestattung der Gebrauchsüberlassung an Dritte",
        url: "https://www.gesetze-im-internet.de/bgb/__553.html",
        tier: "law",
      },
      {
        title: "§ 540 & § 543 BGB – Cho thuê lại trái phép & chấm dứt hợp đồng không báo trước",
        url: "https://www.gesetze-im-internet.de/bgb/__540.html",
        tier: "law",
      },
      {
        title: "BGH, Urteil vom 28.01.2026 – VIII ZR 228/23 (không được cho thuê lại để kiếm lời)",
        url: "https://www.bundesgerichtshof.de/SharedDocs/Pressemitteilungen/DE/2026/2026024.html",
        tier: "official",
      },
    ],
    relatedGuides: ["mietrecht-maengel-auszug", "wohnung", "reisen-ausland"],
    vocab: [
      { term: "Untervermietung", article: "die", meaning: "việc cho thuê lại nhà/phòng" },
      { term: "Untermieter", article: "der", meaning: "người thuê lại" },
      { term: "Erlaubnis", article: "die", meaning: "sự cho phép" },
    ],
    sendingTips: [
      "Tuyệt đối KHÔNG tự ý cho thuê lại khi chưa có văn bản đồng ý của chủ nhà (§ 540 BGB), vì chủ nhà có thể chấm dứt hợp đồng không báo trước (§ 543 BGB).",
      "Quyền xin phép theo § 553 BGB áp dụng cho một phần căn hộ với lý do chính đáng mới phát sinh SAU khi ký hợp đồng (vd. bạn ở chung dọn đi, thu nhập giảm, đi thực tập/công tác xa). Lưu ý án lệ BGH 28.01.2026 (VIII ZR 228/23): KHÔNG có quyền cho thuê lại với giá cao hơn chi phí nhà thực tế của bạn để kiếm lời.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên chủ nhà / Hausverwaltung",
        namePlaceholder: "Hausverwaltung Muster GmbH",
      }),
      {
        id: "apartmentDesc",
        label: "Địa chỉ căn hộ",
        germanHint: "Mietwohnung",
        placeholder: "Musterstraße 12, 10115 Berlin",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "roomDesc",
        label: "Phần cho thuê lại (tiếng Đức, vd. ein Zimmer mit ca. 12 m²)",
        germanHint: "Teil der Wohnung (optional)",
        placeholder: "ein Zimmer mit ca. 12 m²",
        type: "text",
        section: "details",
      },
      {
        id: "subtenantName",
        label: "Họ tên người thuê lại dự kiến",
        germanHint: "Name des Untermieters",
        placeholder: "Lê Minh Tuấn",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "fromDate",
        label: "Cho thuê lại từ ngày",
        germanHint: "Beginn",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "toDate",
        label: "Đến ngày (tuỳ chọn, nếu có thời hạn)",
        germanHint: "Befristet bis (optional)",
        type: "date",
        section: "details",
      },
      {
        id: "reason",
        label: "Lý do chính đáng mới phát sinh sau khi ký hợp đồng (có nút AI dịch sang tiếng Đức)",
        germanHint: "Berechtigtes Interesse auf Deutsch",
        placeholder: "Aufgrund eines sechsmonatigen Pflichtpraktikums in einer anderen Stadt möchte ich ein Zimmer vorübergehend untervermieten.",
        type: "textarea",
        section: "details",
        required: true,
        translateToGerman: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const toDate = (v.toDate ?? "").trim();
      const roomDesc = (v.roomDesc ?? "").trim();
      const period = toDate
        ? `vom ${formatDateDe(v.fromDate)} bis zum ${formatDateDe(toDate)}`
        : `ab dem ${formatDateDe(v.fromDate)}`;
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Vermieter / Hausverwaltung"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Bitte um Erlaubnis zur teilweisen Untervermietung – ${valOrBlank(v, "apartmentDesc", "Adresse")}`,
        salutation: buildSalutation(v.recipientContact || v.recipientName),
        bodyParagraphs: [
          `hiermit bitte ich Sie gemäß § 553 BGB um Ihre schriftliche Erlaubnis, einen Teil meiner Wohnung in ${valOrBlank(v, "apartmentDesc", "Adresse")}${roomDesc ? ` (${roomDesc})` : ""} im Zeitraum ${period} unterzuvermieten.`,
          `Hintergrund meines berechtigten Interesses: ${valOrBlank(v, "reason", "Begründung")}`,
          `Als Untermieter ist folgende Person vorgesehen: ${valOrBlank(v, "subtenantName", "Name des Untermieters")}. Selbstverständlich bleibe ich weiterhin Ihr alleiniger Vertragspartner und hafte vollumfänglich für die Einhaltung der Hausordnung sowie aller Pflichten aus dem Mietvertrag.`,
          "Ich bitte um eine kurze schriftliche Rückmeldung innerhalb von zwei Wochen. Für eventuelle Rückfragen stehe ich Ihnen gerne zur Verfügung.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "xin-xem-chung-tu-nebenkosten",
    category: "nha-o",
    format: "din5008",
    title: "Xin xem chứng từ bảng quyết toán phí phụ (Nebenkosten)",
    englishTitle: "Asking to see receipts for your utility bill",
    germanTitle: "Bitte um Belegeinsicht zur Betriebskostenabrechnung",
    summary:
      "Thư yêu cầu chủ nhà cho kiểm tra hoá đơn, chứng từ gốc của bảng quyết toán phí phụ (Nebenkostenabrechnung) trước khi thanh toán khoản truy thu cao bất thường.",
    seoTitle: "Mẫu thư xin xem hoá đơn gốc Nebenkostenabrechnung (Belegeinsicht) – § 556 BGB",
    seoDescription:
      "Mẫu thư DIN 5008 yêu cầu Belegeinsicht kiểm tra chứng từ quyết toán phí phụ Nebenkosten theo §§ 556, 259 BGB.",
    keywords: [
      "Belegeinsicht Nebenkostenabrechnung Muster",
      "kiểm tra hoá đơn Nebenkosten Đức",
      "phản đối quyết toán phí phụ thuê nhà",
      "§ 556 BGB",
    ],
    laws: ["§ 556 Abs. 3 & 4 BGB", "§ 259 BGB"],
    sources: [
      {
        title: "§ 556 BGB – Betriebskosten, Abrechnung und Belegeinsicht (gồm bản điện tử từ 2025)",
        url: "https://www.gesetze-im-internet.de/bgb/__556.html",
        tier: "law",
      },
      {
        title: "§ 259 BGB – Umfang der Rechenschaftspflicht (Belege)",
        url: "https://www.gesetze-im-internet.de/bgb/__259.html",
        tier: "law",
      },
      {
        title: "BGH, Urteil vom 09.12.2020 – VIII ZR 118/19 (chứng từ thanh toán & quyền tạm giữ Nachzahlung)",
        url: "https://www.bundesgerichtshof.de/SharedDocs/Entscheidungen/DE/Zivilsenate/VIII_ZS/2019/VIII_ZR_118-19.pdf",
        tier: "official",
      },
    ],
    relatedGuides: ["nebenkostenabrechnung"],
    vocab: [
      { term: "Betriebskostenabrechnung", article: "die", meaning: "bảng quyết toán phí vận hành / phí phụ" },
      { term: "Belegeinsicht", article: "die", meaning: "quyền xem chứng từ, hoá đơn gốc" },
      { term: "Nachzahlung", article: "die", meaning: "khoản tiền phải đóng bổ sung (truy thu)" },
    ],
    sendingTips: [
      "Bạn có thời hạn 12 tháng kể từ ngày nhận bảng quyết toán Nebenkosten để phản đối (§ 556 Abs. 3 BGB). Từ năm 2025, chủ nhà được phép cung cấp chứng từ ở dạng điện tử (§ 556 Abs. 4 BGB).",
      "Chưa được xem chứng từ thì tạm chưa phải đóng khoản đòi thêm (Nachforderung theo án lệ BGH VIII ZR 118/19); tuy nhiên tiền thuê nhà hàng tháng vẫn phải đóng đủ bình thường, và sau khi kiểm tra xong thì phần tính đúng vẫn phải thanh toán.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên chủ nhà / Hausverwaltung",
        namePlaceholder: "Hausverwaltung Muster GmbH",
      }),
      {
        id: "apartmentDesc",
        label: "Địa chỉ căn hộ",
        germanHint: "Mietwohnung",
        placeholder: "Musterstraße 12, 10115 Berlin",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "billingYear",
        label: "Kỳ quyết toán (năm)",
        germanHint: "Abrechnungszeitraum",
        placeholder: "2025",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "billingDate",
        label: "Ngày ghi trên bảng quyết toán",
        germanHint: "Datum der Abrechnung",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "positions",
        label: "Các khoản mục muốn kiểm tra chứng từ (tiếng Đức, tuỳ chọn)",
        germanHint: "Einzelne Positionen (optional, z. B. Heizkosten, Hausmeister, Wasser)",
        placeholder: "Heizkosten, Warmwasser, Hausmeisterkosten, Gebäudeversicherung",
        type: "textarea",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const pos = (v.positions ?? "").trim();
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Vermieter / Hausverwaltung"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Bitte um Belegeinsicht zur Betriebskostenabrechnung ${valOrBlank(v, "billingYear", "Jahr")} – ${valOrBlank(v, "apartmentDesc", "Adresse")}`,
        salutation: buildSalutation(v.recipientContact || v.recipientName),
        bodyParagraphs: [
          `vielen Dank für die Übersendung der Betriebskostenabrechnung für das Jahr ${valOrBlank(v, "billingYear", "Jahr")} vom ${formatDateDe(v.billingDate)}.`,
          `Zur sachlichen Prüfung der abgerechneten Positionen bitte ich gemäß § 556 Abs. 4 BGB i. V. m. § 259 BGB um Einsichtnahme in die zugrunde liegenden Belege einschließlich der Zahlungsbelege${pos ? ` – insbesondere zu folgenden Positionen: ${pos}` : ""}.`,
          "Bitte stellen Sie mir die Belege elektronisch zur Verfügung oder nennen Sie mir zwei bis drei Terminvorschläge, an denen ich die Unterlagen einsehen kann.",
          "Bis zur erfolgten Belegeinsicht stelle ich die Zahlung einer Nachforderung aus dieser Abrechnung zurück. Einwendungen gegen die Abrechnung behalte ich mir ausdrücklich vor.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
];
