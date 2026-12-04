import {
  buildRecipientLines,
  buildSenderBlock,
  formatDateDe,
  standardRecipientFields,
  standardSenderFields,
  valOrBlank,
  type LetterTemplateDefinition,
} from "./types";

export const CONTRACT_TEMPLATES: LetterTemplateDefinition[] = [
  {
    id: "huy-hop-dong-dich-vu",
    category: "hop-dong-tien",
    format: "din5008",
    title: "Huỷ hợp đồng dịch vụ (mạng, điện thoại, gym, bảo hiểm…)",
    germanTitle: "Ordentliche Kündigung eines Vertrags",
    summary:
      "Mẫu đơn huỷ hợp đồng tiêu dùng thông thường tại Đức (Internet, SIM, Fitnessstudio, bảo hiểm, điện/gas…), kèm huỷ uỷ quyền trừ tiền tự động SEPA-Lastschrift.",
    seoTitle: "Mẫu đơn huỷ hợp đồng tiếng Đức (Kündigung Vertrag) chuẩn DIN 5008",
    seoDescription:
      "Mẫu đơn Kündigung huỷ hợp đồng mạng, điện thoại, phòng gym, bảo hiểm tại Đức theo § 309 Nr. 9 BGB, tự động kèm huỷ SEPA-Lastschrift.",
    keywords: [
      "Kündigung Vertrag Muster",
      "mẫu đơn huỷ hợp đồng mạng Đức",
      "huỷ hợp đồng gym điện thoại Đức",
      "§ 309 Nr. 9 BGB",
    ],
    laws: ["§ 309 Nr. 9 BGB", "§ 56 TKG"],
    sources: [
      {
        title: "§ 309 BGB – Klauselverbote (giới hạn gia hạn tự động tối đa 1 tháng)",
        url: "https://www.gesetze-im-internet.de/bgb/__309.html",
        tier: "law",
      },
      {
        title: "§ 56 TKG – Vertragslaufzeit & Kündigung (viễn thông)",
        url: "https://www.gesetze-im-internet.de/tkg_2021/__56.html",
        tier: "law",
      },
    ],
    relatedGuides: ["handy-internetvertrag", "haftpflichtversicherung"],
    vocab: [
      { term: "Vertragsnummer", article: "die", meaning: "mã số hợp đồng" },
      { term: "Kundennummer", article: "die", meaning: "mã khách hàng" },
      { term: "SEPA-Lastschriftmandat", article: "das", meaning: "uỷ quyền trích nợ tự động" },
      { term: "Kündigungsbestätigung", article: "die", meaning: "giấy xác nhận đã huỷ hợp đồng" },
    ],
    sendingTips: [
      "Từ năm 2022, hầu hết hợp đồng tiêu dùng tại Đức sau khi hết hạn tối thiểu (thường 24 tháng) chỉ còn thời hạn báo huỷ 1 tháng (§ 309 Nr. 9 BGB).",
      "Mọi hợp đồng ký online đều phải có nút „Verträge hier kündigen“ ngay trên website công ty theo § 312k BGB; ngoài ra gửi văn bản/email bằng mẫu này vẫn hoàn toàn hợp lệ.",
      "Luôn lưu giữ Kündigungsbestätigung ghi rõ ngày kết thúc cuối cùng.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên nhà cung cấp / công ty",
        namePlaceholder: "Vodafone GmbH / Telekom / McFIT / Allianz …",
      }),
      {
        id: "contractType",
        label: "Loại hợp đồng muốn huỷ (tiếng Đức)",
        germanHint: "Vertragsart",
        placeholder: "Internet- und Festnetzvertrag / Mobilfunkvertrag / Mitgliedschaft",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "customerNumber",
        label: "Mã khách hàng (Kundennummer)",
        germanHint: "Kundennummer",
        placeholder: "KD-12345678",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "contractNumber",
        label: "Mã hợp đồng / Số điện thoại (tuỳ chọn)",
        germanHint: "Vertragsnummer / Rufnummer (optional)",
        placeholder: "V-987654321",
        type: "text",
        section: "details",
      },
      {
        id: "endDate",
        label: "Ngày kết thúc mong muốn (để trống nếu huỷ kỳ sớm nhất)",
        germanHint: "Gewünschtes Enddatum (optional)",
        type: "date",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const kd = valOrBlank(v, "customerNumber", "Kundennummer");
      const vn = (v.contractNumber ?? "").trim();
      const endDate = (v.endDate ?? "").trim();
      const metaLines = [{ label: "Kundennummer", value: kd }];
      if (vn) metaLines.push({ label: "Vertragsnummer", value: vn });
      metaLines.push({ label: "Datum", value: todayDe });

      const timing = endDate
        ? `zum ${formatDateDe(endDate)}, hilfsweise zum nächstmöglichen Zeitpunkt`
        : "zum nächstmöglichen Zeitpunkt";

      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Vertragspartner"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Ordentliche Kündigung – ${valOrBlank(v, "contractType", "Vertrag")} (Kundennummer: ${kd})`,
        salutation: "Sehr geehrte Damen und Herren,",
        bodyParagraphs: [
          `hiermit kündige ich meinen bestehenden ${valOrBlank(v, "contractType", "Vertrag")} (Kundennummer: ${kd}${vn ? `, Vertragsnummer: ${vn}` : ""}) ordentlich und fristgerecht ${timing}.`,
          "Gleichzeitig widerrufe ich die Ihnen erteilte Einzugsermächtigung (SEPA-Lastschriftmandat) mit Wirkung zum Zeitpunkt der Vertragsbeendigung.",
          "Bitte senden Sie mir eine schriftliche Kündigungsbestätigung unter Angabe des genauen Beendigungsdatums zu. Von telefonischen Rückwerbeversuchen bitte ich abzusehen.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "rut-lai-don-hang-online-widerruf",
    category: "hop-dong-tien",
    format: "email",
    title: "Huỷ đơn mua hàng / hợp đồng online trong 14 ngày (Widerruf)",
    germanTitle: "Widerruf eines Fernabsatzvertrags nach § 355 BGB",
    summary:
      "Mẫu tuyên bố rút lại đơn đặt hàng hoặc hợp đồng ký qua mạng/điện thoại trong thời hạn 14 ngày theo đúng mẫu luật định của Đức (Anlage 2 EGBGB).",
    seoTitle: "Mẫu email huỷ đơn hàng online Đức trong 14 ngày (Widerruf) – § 355 BGB",
    seoDescription:
      "Mẫu Widerruf chuẩn luật Đức theo § 355 BGB & Muster-Widerrufsformular để huỷ đơn hàng hoặc hợp đồng ký từ xa trong 14 ngày.",
    keywords: [
      "Widerruf Muster § 355 BGB",
      "huỷ đơn hàng online Đức 14 ngày",
      "Muster-Widerrufsformular",
    ],
    laws: ["§ 355 BGB", "§ 312g BGB", "Anlage 2 EGBGB"],
    sources: [
      {
        title: "§ 355 BGB – Widerrufsrecht bei Verbraucherverträgen",
        url: "https://www.gesetze-im-internet.de/bgb/__355.html",
        tier: "law",
      },
      {
        title: "§ 312g BGB – Widerrufsrecht (Fernabsatzverträge)",
        url: "https://www.gesetze-im-internet.de/bgb/__312g.html",
        tier: "law",
      },
    ],
    relatedGuides: ["handy-internetvertrag"],
    vocab: [
      { term: "Widerruf", article: "der", meaning: "sự rút lại / huỷ bỏ giao dịch trong hạn 14 ngày" },
      { term: "Widerrufsfrist", article: "die", meaning: "thời hạn rút lại hợp đồng (14 ngày)" },
      { term: "Bestellnummer", article: "die", meaning: "mã đơn hàng" },
    ],
    sendingTips: [
      "Thời hạn 14 ngày tính từ ngày bạn nhận hàng (với hàng hoá) hoặc ngày ký hợp đồng (với dịch vụ). Chỉ cần gửi tuyên bố Widerruf đi trước khi hết ngày thứ 14 là đúng hạn.",
      "Bạn không cần giải thích lý do khi thực hiện quyền Widerruf. Lưu ý một số ngoại lệ không được Widerruf (§ 312g Abs. 2 BGB): hàng làm riêng theo yêu cầu, đồ dễ hỏng, sản phẩm niêm phong vệ sinh đã bóc, vé sự kiện có ngày cố định.",
    ],
    fields: [
      {
        id: "senderName",
        label: "Họ và tên người mua",
        germanHint: "Vor- und Nachname",
        placeholder: "Nguyễn Văn An",
        type: "text",
        section: "sender",
        required: true,
        persistKey: "name",
      },
      {
        id: "senderAddress",
        label: "Địa chỉ của bạn",
        germanHint: "Ihre Anschrift",
        placeholder: "Musterstraße 12, 10115 Berlin",
        type: "text",
        section: "sender",
        required: true,
      },
      {
        id: "shopName",
        label: "Tên cửa hàng / công ty",
        germanHint: "Name des Händlers / Unternehmens",
        placeholder: "Muster Online-Shop GmbH",
        type: "text",
        section: "recipient",
        required: true,
      },
      {
        id: "recipientEmail",
        label: "Email bộ phận chăm sóc khách hàng (tuỳ chọn)",
        germanHint: "E-Mail des Händlers",
        placeholder: "widerruf@shop.de",
        type: "text",
        section: "recipient",
      },
      {
        id: "orderNumber",
        label: "Mã đơn hàng / Mã hợp đồng",
        germanHint: "Bestellnummer / Vertragsnummer",
        placeholder: "ORD-2026-8899",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "itemDesc",
        label: "Tên sản phẩm hoặc dịch vụ muốn huỷ",
        germanHint: "Bezeichnung der Ware / Dienstleistung",
        placeholder: "Kopfhörer Modell X / Online-Abo Tarif Plus",
        type: "textarea",
        section: "details",
        required: true,
      },
      {
        id: "orderDate",
        label: "Ngày đặt hàng / ký hợp đồng",
        germanHint: "Bestellt am",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "receivedDate",
        label: "Ngày nhận hàng (nếu đã nhận)",
        germanHint: "Erhalten am (optional)",
        type: "date",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const name = valOrBlank(v, "senderName", "Vor- und Nachname");
      const received = (v.receivedDate ?? "").trim();
      return {
        kind: "email",
        toEmail: (v.recipientEmail ?? "").trim() || undefined,
        subject: `Widerruf – Bestellnummer ${valOrBlank(v, "orderNumber", "Bestellnummer")}`,
        salutation: `An ${valOrBlank(v, "shopName", "Unternehmen")},\n\nSehr geehrte Damen und Herren,`,
        bodyParagraphs: [
          `hiermit widerrufe ich den von mir abgeschlossenen Vertrag über den Kauf der folgenden Waren bzw. die Erbringung der folgenden Dienstleistung gemäß § 355 BGB:`,
          `Ware / Dienstleistung: ${valOrBlank(v, "itemDesc", "Bezeichnung")}\nBestell- / Vertragsnummer: ${valOrBlank(v, "orderNumber", "Bestellnummer")}\nBestellt am: ${formatDateDe(v.orderDate)}${received ? `\nErhalten am: ${formatDateDe(received)}` : ""}`,
          "Ich bitte um eine kurze Bestätigung des Widerrufs sowie um Rückerstattung des bereits gezahlten Betrags auf das ursprünglich verwendete Zahlungsmittel (bzw. Mitteilung der Rücksendeadresse).",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureLines: [name, valOrBlank(v, "senderAddress", "Anschrift"), `Datum: ${todayDe}`],
      };
    },
  },
  {
    id: "yeu-cau-du-lieu-ca-nhan-dsgvo",
    category: "hop-dong-tien",
    format: "din5008",
    title: "Yêu cầu sao kê dữ liệu cá nhân / SCHUFA miễn phí (Art. 15 DSGVO)",
    germanTitle: "Antrag auf Auskunft und Datenkopie nach Art. 15 DSGVO",
    summary:
      "Thư yêu cầu SCHUFA hoặc bất kỳ công ty/ngân hàng nào cung cấp miễn phí toàn bộ dữ liệu cá nhân đang lưu trữ về bạn theo Điều 15 GDPR (Datenkopie).",
    seoTitle: "Mẫu đơn xin sao kê SCHUFA miễn phí theo Art. 15 DSGVO – Chuẩn DIN 5008",
    seoDescription:
      "Mẫu thư yêu cầu dữ liệu cá nhân & SCHUFA Datenkopie miễn phí theo Art. 15 DSGVO. Điền thông tin và xuất PDF miễn phí.",
    keywords: [
      "Datenkopie Art. 15 DSGVO Muster",
      "xin SCHUFA miễn phí ở Đức",
      "Auskunftsersuchen DSGVO",
    ],
    laws: ["Art. 15 DSGVO"],
    sources: [
      {
        title: "Art. 15 DSGVO – Auskunftsrecht der betroffenen Person",
        url: "https://eur-lex.europa.eu/legal-content/DE/TXT/?uri=CELEX:32016R0679",
        tier: "official",
      },
    ],
    relatedGuides: ["schufa-auskunft"],
    vocab: [
      { term: "Datenkopie", article: "die", meaning: "bản sao dữ liệu cá nhân (miễn phí)" },
      { term: "Auskunftsrecht", article: "das", meaning: "quyền được tra cứu dữ liệu cá nhân" },
      { term: "Bonität", article: "die", meaning: "độ uy tín tín dụng" },
    ],
    sendingTips: [
      "Theo Art. 15 Abs. 3 DSGVO, bản sao dữ liệu cá nhân (Datenkopie) là HOÀN TOÀN MIỄN PHÍ — bạn không cần mua gói SCHUFA trả phí nếu chỉ muốn tự kiểm tra điểm tín dụng và lịch sử dữ liệu của mình.",
      "Cơ quan/doanh nghiệp phải phản hồi trong vòng 1 tháng (Art. 12 Abs. 3 DSGVO). Lưu ý: bản Datenkopie chi tiết dùng để bạn tự kiểm tra; nếu chủ nhà yêu cầu bản tóm tắt nộp thuê nhà, thường họ hỏi SCHUFA-BonitätsAuskunft.",
    ],
    fields: [
      ...standardSenderFields({ withDob: true }),
      ...standardRecipientFields({
        nameLabel: "Tên tổ chức / công ty (mặc định SCHUFA)",
        namePlaceholder: "SCHUFA Holding AG",
      }),
      {
        id: "previousAddress",
        label: "Địa chỉ cũ trong 3 năm gần nhất (tuỳ chọn, giúp khớp dữ liệu SCHUFA)",
        germanHint: "Vorherige Anschrift (optional)",
        placeholder: "Alte Gasse 4, 80331 München",
        type: "text",
        section: "details",
      },
      {
        id: "customerNumber",
        label: "Mã khách hàng (nếu gửi công ty/ngân hàng, tuỳ chọn)",
        germanHint: "Kundennummer (optional)",
        placeholder: "KD-123456",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const prevAddr = (v.previousAddress ?? "").trim();
      const kd = (v.customerNumber ?? "").trim();
      const metaLines: { label: string; value: string }[] = [];
      if ((v.senderDob ?? "").trim()) {
        metaLines.push({ label: "Geburtsdatum", value: formatDateDe(v.senderDob) });
      }
      if (kd) metaLines.push({ label: "Kundennummer", value: kd });
      metaLines.push({ label: "Datum", value: todayDe });

      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "SCHUFA Holding AG"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: "Antrag auf unentgeltliche Auskunft und Datenkopie gemäß Art. 15 DSGVO",
        salutation: "Sehr geehrte Damen und Herren,",
        bodyParagraphs: [
          "hiermit mache ich von meinem Recht auf Auskunft gemäß Art. 15 Abs. 1 DSGVO sowie auf Erhalt einer unentgeltlichen Datenkopie gemäß Art. 15 Abs. 3 DSGVO Gebrauch.",
          `Bitte teilen Sie mir mit, ob und welche personenbezogenen Daten über mich bei Ihnen gespeichert sind (einschließlich etwaiger Score-Werte, Verarbeitungszwecke, Herkunft der Daten sowie Empfänger, an die Daten übermittelt wurden).${prevAddr ? `\n\nZur eindeutigen Zuordnung nenne ich zusätzlich meine frühere Anschrift: ${prevAddr}.` : ""}`,
          "Ich bitte um Übersendung der vollständigen Auskunft unverzüglich, spätestens jedoch innerhalb der gesetzlichen Frist von einem Monat gemäß Art. 12 Abs. 3 DSGVO.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "de-nghi-mo-tai-khoan-basiskonto",
    category: "hop-dong-tien",
    format: "din5008",
    title: "Đề nghị mở tài khoản ngân hàng cơ bản (Basiskonto)",
    germanTitle: "Antrag auf Abschluss eines Basiskontovertrags nach § 31 ZKG",
    summary:
      "Đơn đề nghị ngân hàng tại Đức mở tài khoản thanh toán cơ bản (Basiskonto) theo quyền luật định tại §§ 31–33 ZKG — áp dụng cho mọi cư dân hợp pháp kể cả người mới sang chưa có SCHUFA.",
    seoTitle: "Mẫu đơn xin mở tài khoản ngân hàng cơ bản Đức (Basiskonto) – § 31 ZKG",
    seoDescription:
      "Mẫu đơn DIN 5008 đề nghị ngân hàng Đức mở tài khoản Basiskonto theo §§ 31–33 ZKG (Zahlungskontengesetz).",
    keywords: [
      "Antrag Basiskonto Muster",
      "mở tài khoản ngân hàng Đức Basiskonto",
      "§ 31 ZKG",
    ],
    laws: ["§§ 31–33 ZKG"],
    sources: [
      {
        title: "§ 31 ZKG – Anspruch auf Abschluss eines Basiskontovertrags",
        url: "https://www.gesetze-im-internet.de/zkg/__31.html",
        tier: "law",
      },
      {
        title: "BaFin – Thông tin chính thức về Basiskonto",
        url: "https://www.bafin.de/DE/Verbraucher/Bank/Produkte/Basiskonto/basiskonto_node.html",
        tier: "official",
      },
    ],
    relatedGuides: ["basiskonto-sperrkonto"],
    vocab: [
      { term: "Basiskonto", article: "das", meaning: "tài khoản ngân hàng cơ bản theo luật định" },
      { term: "Zahlungskonto", article: "das", meaning: "tài khoản thanh toán" },
      { term: "Kreditinstitut", article: "das", meaning: "tổ chức tín dụng / ngân hàng" },
    ],
    sendingTips: [
      "Theo § 31 ZKG, mọi ngân hàng cung cấp tài khoản thanh toán cho cá nhân (Sparkasse, Volksbank, Deutsche Bank, Postbank…) phải xử lý đơn Basiskonto trong vòng 10 ngày làm việc.",
      "Bạn chỉ được mở Basiskonto khi CHƯA có tài khoản thanh toán (Girokonto) nào khác đang sử dụng được tại Đức.",
      "Mang kèm hộ chiếu + giấy đăng ký nơi ở (Meldebestätigung) khi nộp tại quầy hoặc đính kèm bản photo khi gửi thư.",
    ],
    fields: [
      ...standardSenderFields({ withDob: true }),
      ...standardRecipientFields({
        nameLabel: "Tên ngân hàng muốn mở tài khoản",
        namePlaceholder: "Berliner Sparkasse / Deutsche Bank / Postbank …",
      }),
      {
        id: "nationality",
        label: "Quốc tịch (tiếng Đức)",
        germanHint: "Staatsangehörigkeit",
        placeholder: "vietnamesisch",
        type: "text",
        section: "details",
        defaultValue: "vietnamesisch",
        required: true,
      },
      {
        id: "idDoc",
        label: "Giấy tờ tuỳ thân mang theo / đính kèm",
        germanHint: "Legitimationsdokument",
        placeholder: "Reisepass und Aufenthaltstitel / Meldebestätigung",
        type: "text",
        section: "details",
        defaultValue: "Reisepass und aktuelle Meldebestätigung",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const metaLines: { label: string; value: string }[] = [];
      if ((v.senderDob ?? "").trim()) {
        metaLines.push({ label: "Geburtsdatum", value: formatDateDe(v.senderDob) });
      }
      metaLines.push({ label: "Datum", value: todayDe });

      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Kreditinstitut"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: "Antrag auf Abschluss eines Basiskontovertrags gemäß § 31 ZKG",
        salutation: "Sehr geehrte Damen und Herren,",
        bodyParagraphs: [
          `hiermit beantrage ich gemäß § 31 Abs. 1 des Zahlungskontengesetzes (ZKG) den Abschluss eines Basiskontovertrags bei Ihrem Institut. Ich bin rechtmäßig in der Europäischen Union aufhältig (Staatsangehörigkeit: ${valOrBlank(v, "nationality", "Staatsangehörigkeit")}) und verfüge derzeit über kein nutzbares Zahlungskonto bei einem anderen Kreditinstitut in Deutschland.`,
          `Zur Identitätsprüfung liegen mir folgende Unterlagen vor: ${valOrBlank(v, "idDoc", "Ausweisdokument")}.`,
          "Ich bitte um schriftliche Eingangsbestätigung sowie um Bearbeitung meines Antrags innerhalb der gesetzlichen Frist von zehn Geschäftstagen gemäß § 31 Abs. 2 ZKG. Für einen Termin zur Legitimation stehe ich Ihnen gerne zur Verfügung.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "xin-tra-gop-ratenzahlung",
    category: "hop-dong-tien",
    format: "din5008",
    title: "Xin chia nhỏ trả góp một khoản thanh toán (Ratenzahlung)",
    germanTitle: "Bitte um Vereinbarung einer Ratenzahlung",
    summary:
      "Thư lịch sự đề nghị chia nhỏ một hoá đơn lớn (quyết toán điện/sưởi, thuế, học phí, hoá đơn y tế…) thành các kỳ trả góp hàng tháng phù hợp thu nhập.",
    seoTitle: "Mẫu thư xin trả góp hoá đơn tiếng Đức (Bitte um Ratenzahlung) chuẩn DIN 5008",
    seoDescription:
      "Mẫu thư DIN 5008 đề nghị trả góp (Ratenzahlung) rõ số tiền mỗi tháng và ngày thanh toán hàng tháng.",
    keywords: [
      "Bitte um Ratenzahlung Muster",
      "xin trả góp hoá đơn ở Đức",
      "Ratenzahlungsvereinbarung",
    ],
    laws: ["§ 271 BGB"],
    sources: [
      {
        title: "§ 271 BGB – Leistungszeit",
        url: "https://www.gesetze-im-internet.de/bgb/__271.html",
        tier: "law",
      },
    ],
    relatedGuides: ["inkasso-mahnbescheid", "nebenkostenabrechnung"],
    vocab: [
      { term: "Ratenzahlung", article: "die", meaning: "việc trả góp theo kỳ" },
      { term: "Rechnungsnummer", article: "die", meaning: "số hoá đơn" },
      { term: "Tilgung", article: "die", meaning: "việc thanh toán dần khoản nợ" },
    ],
    sendingTips: [
      "Liên hệ CÀNG SỚM CÀNG TỐT trước khi quá hạn thanh toán để tránh phí phạt chậm trả (Mahngebühren) hoặc bị chuyển sang công ty đòi nợ Inkasso.",
      "Đề xuất mức trả góp thực tế mà bạn chắc chắn trả đúng hạn mỗi tháng.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty / chủ nợ",
        namePlaceholder: "Stadtwerke Muster GmbH / Arztpraxis …",
      }),
      {
        id: "invoiceNumber",
        label: "Số hoá đơn / Mã khách hàng",
        germanHint: "Rechnungs- / Kundennummer",
        placeholder: "RE-2026-4455",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "invoiceDate",
        label: "Ngày hoá đơn",
        germanHint: "Rechnungsdatum",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "totalAmount",
        label: "Tổng số tiền cần thanh toán",
        germanHint: "Gesamtbetrag",
        placeholder: "600,00 EUR",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "monthlyRate",
        label: "Mức trả góp đề nghị mỗi tháng",
        germanHint: "Monatliche Rate",
        placeholder: "100,00 EUR",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "firstRateDate",
        label: "Ngày bắt đầu trả kỳ đầu tiên",
        germanHint: "Erste Rate am",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const ref = valOrBlank(v, "invoiceNumber", "Rechnungsnummer");
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Gläubiger / Unternehmen"),
        metaLines: [
          { label: "Rechnungs-/Kunden-Nr.", value: ref },
          { label: "Datum", value: todayDe },
        ],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Bitte um Vereinbarung einer Ratenzahlung – Rechnung Nr. ${ref}`,
        salutation: "Sehr geehrte Damen und Herren,",
        bodyParagraphs: [
          `bezugnehmend auf Ihre Rechnung Nr. ${ref} vom ${formatDateDe(v.invoiceDate)} über ${valOrBlank(v, "totalAmount", "Gesamtbetrag")} möchte ich Sie höflich um eine Ratenzahlungsvereinbarung bitten.`,
          `Aufgrund meiner derzeitigen finanziellen Situation ist mir die Begleichung des Gesamtbetrags in einer Summe leider nicht möglich. Ich bin jedoch sehr daran interessiert, die offene Forderung zuverlässig und vollständig zu begleichen.`,
          `Ich schlage daher vor, den offenen Betrag in monatlichen Raten zu je ${valOrBlank(v, "monthlyRate", "Monatsrate")} jeweils zum Monatsanfang, beginnend am ${formatDateDe(v.firstRateDate)}, zu überweisen.`,
          "Ich bitte Sie um eine kurze schriftliche Bestätigung, ob Sie diesem Zahlungsvorschlag zustimmen, sowie um Mitteilung der genauen Bankverbindung und des Verwendungszwecks.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "phan-doi-thu-doi-no-inkasso",
    category: "hop-dong-tien",
    format: "din5008",
    title: "Phản đối khoản đòi tiền từ công ty Inkasso",
    germanTitle: "Widerspruch gegen eine unberechtigte Inkassoforderung",
    summary:
      "Thư phản đối chính thức khi bạn nhận thư đòi nợ vô lý, đã thanh toán rồi hoặc chưa từng ký hợp đồng, yêu cầu xuất trình giấy uỷ quyền gốc và không chuyển dữ liệu sang SCHUFA.",
    seoTitle: "Mẫu thư phản đối thư đòi nợ Inkasso ở Đức (Widerspruch Inkasso) – DIN 5008",
    seoDescription:
      "Mẫu thư Widerspruch phản đối khoản đòi nợ không hợp lệ của Inkasso, yêu cầu chứng minh hợp đồng & cấm báo SCHUFA khi khoản nợ đang tranh chấp.",
    keywords: [
      "Widerspruch Inkassoforderung Muster",
      "phản đối thư đòi nợ Inkasso Đức",
      "bị đòi nợ vô lý ở Đức SCHUFA",
      "§ 13e RDG",
    ],
    laws: ["§ 13e RDG", "§ 31 BDSG"],
    sources: [
      {
        title: "§ 31 BDSG – Schutz des Wirtschaftsverkehrs bei Scoring und Bonitätsauskünften",
        url: "https://www.gesetze-im-internet.de/bdsg_2018/__31.html",
        tier: "law",
      },
      {
        title: "Verbraucherzentrale – Inkasso-Check",
        url: "https://www.verbraucherzentrale.de/inkasso-check",
        tier: "official",
      },
    ],
    relatedGuides: ["inkasso-mahnbescheid"],
    vocab: [
      { term: "Inkassoforderung", article: "die", meaning: "khoản đòi nợ từ công ty thu hồi nợ" },
      { term: "Vollmacht", article: "die", meaning: "giấy uỷ quyền" },
      { term: "Mahnbescheid", article: "der", meaning: "trát đòi nợ của toà án (phong bì vàng)" },
    ],
    sendingTips: [
      "Chỉ dùng mẫu này khi khoản nợ KHÔNG ĐÚNG (chưa từng ký hợp đồng, đã huỷ hợp đồng hợp lệ, hoặc đã trả tiền). Nếu thực sự nợ, hãy dùng mẫu xin trả góp hoặc trả khoản nợ gốc hợp lý.",
      "Khi khoản nợ đã bị phản đối bằng văn bản (bestrittene Forderung), theo § 31 BDSG công ty Inkasso KHÔNG ĐƯỢC báo nợ xấu sang SCHUFA.",
      "ĐẶC BIỆT: Nếu nhận phong bì màu vàng của Toà án (Gerichtlicher Mahnbescheid), phải nộp đơn phản đối trực tiếp lên Toà án trong vòng 2 tuần!",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty Inkasso",
        namePlaceholder: "Muster Inkasso GmbH",
      }),
      {
        id: "aktenzeichen",
        label: "Mã hồ sơ trên thư Inkasso (Aktenzeichen)",
        germanHint: "Aktenzeichen",
        placeholder: "INK-2026-99887",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "letterDate",
        label: "Ngày trên thư đòi nợ",
        germanHint: "Datum des Inkassoschreibens",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "claimedAmount",
        label: "Số tiền bị đòi (EUR)",
        germanHint: "Geforderter Betrag",
        placeholder: "245,80 EUR",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "reason",
        label: "Lý do phản đối (tiếng Đức)",
        germanHint: "Begründung des Widerspruchs auf Deutsch",
        placeholder: "Zwischen mir und dem angeblichen Auftraggeber besteht kein wirksamer Vertrag (bzw. die Hauptforderung wurde bereits am … vollständig beglichen).",
        type: "textarea",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const az = valOrBlank(v, "aktenzeichen", "Aktenzeichen");
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Inkassounternehmen"),
        metaLines: [
          { label: "Aktenzeichen", value: az },
          { label: "Datum", value: todayDe },
        ],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Widerspruch gegen Ihre Forderung vom ${formatDateDe(v.letterDate)} (Aktenzeichen: ${az})`,
        salutation: "Sehr geehrte Damen und Herren,",
        bodyParagraphs: [
          `hiermit widerspreche ich der von Ihnen mit Schreiben vom ${formatDateDe(v.letterDate)} geltend gemachten Forderung in Höhe von ${valOrBlank(v, "claimedAmount", "Betrag")} (Aktenzeichen: ${az}) vollumfänglich.`,
          `Begründung: ${valOrBlank(v, "reason", "Begründung")}`,
          "Sollten Sie an Ihrer Forderung festhalten, fordere ich Sie auf, mir unverzüglich eine ordnungsgemäße Originalvollmacht bzw. Abtretungsurkunde sowie einen prüffähigen Nachweis über das Zustandekommen des zugrunde liegenden Vertrags vorzulegen.",
          "Ich weise ausdrücklich darauf hin, dass die Forderung bestritten ist. Eine Übermittlung meiner Daten an Auskunfteien (insbesondere die SCHUFA) ist daher gemäß § 31 BDSG und Art. 6 DSGVO unzulässig.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "bao-doi-dia-chi-moi",
    category: "hop-dong-tien",
    format: "din5008",
    title: "Báo đổi địa chỉ mới (ngân hàng, bảo hiểm, công ty…)",
    germanTitle: "Mitteilung über meine neue Anschrift",
    summary:
      "Thư ngắn gọn thông báo địa chỉ mới sau khi chuyển nhà cho ngân hàng, Krankenkasse, chỗ làm, trường học hoặc các nhà cung cấp dịch vụ để không bị thất lạc thư quan trọng.",
    seoTitle: "Mẫu thư báo đổi địa chỉ mới tiếng Đức (Adressänderung mitteilen) – DIN 5008",
    seoDescription:
      "Mẫu thư thông báo thay đổi địa chỉ (Adressänderung) gửi ngân hàng, bảo hiểm y tế, công ty tại Đức chuẩn DIN 5008.",
    keywords: [
      "Adressänderung mitteilen Muster",
      "báo đổi địa chỉ mới ở Đức",
      "thông báo chuyển nhà ngân hàng bảo hiểm Đức",
    ],
    laws: ["§ 17 BMG"],
    sources: [
      {
        title: "§ 17 BMG – Anmeldung bei Wohnungswechsel",
        url: "https://www.gesetze-im-internet.de/bmg/__17.html",
        tier: "law",
      },
    ],
    relatedGuides: ["anmeldung", "krankenversicherung", "basiskonto-sperrkonto"],
    vocab: [
      { term: "Adressänderung", article: "die", meaning: "sự thay đổi địa chỉ" },
      { term: "Anschrift", article: "die", meaning: "địa chỉ bưu chính" },
      { term: "Umzug", article: "der", meaning: "việc chuyển nhà" },
    ],
    sendingTips: [
      "Ngay sau khi chuyển nhà, nhớ cập nhật địa chỉ ở ít nhất 6 nơi: Bürgeramt (Anmeldung), ngân hàng, Krankenkasse, chỗ làm/trường học, Ausländerbehörde (nếu đang chờ hồ sơ) và Beitragsservice.",
      "Bạn có thể cân nhắc đăng ký dịch vụ chuyển tiếp thư Nachsendeauftrag của Deutsche Post trong 6 tháng đầu sau khi chuyển nhà để tránh lỡ thư phạt hoặc hoá đơn.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên cơ quan / ngân hàng / bảo hiểm / công ty",
        namePlaceholder: "Techniker Krankenkasse / Sparkasse / Arbeitgeber …",
      }),
      {
        id: "customerNumber",
        label: "Mã khách hàng / Số bảo hiểm / Mã nhân viên (tuỳ chọn)",
        germanHint: "Kunden- / Versicherungs- / Personalnummer",
        placeholder: "A123456789",
        type: "text",
        section: "details",
      },
      {
        id: "oldAddress",
        label: "Địa chỉ cũ",
        germanHint: "Bisherige Anschrift",
        placeholder: "Alte Straße 5, 10115 Berlin",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "effectiveDate",
        label: "Áp dụng địa chỉ mới từ ngày",
        germanHint: "Gültig ab",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const kd = (v.customerNumber ?? "").trim();
      const newAddr = `${valOrBlank(v, "senderStreet", "Neue Straße und Hausnummer")}, ${valOrBlank(v, "senderCity", "Neue PLZ Ort")}`;
      const metaLines: { label: string; value: string }[] = [];
      if (kd) metaLines.push({ label: "Kunden-/Versicherungs-Nr.", value: kd });
      metaLines.push({ label: "Datum", value: todayDe });

      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Empfänger"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Mitteilung über meine Adressänderung${kd ? ` (Nr.: ${kd})` : ""}`,
        salutation: "Sehr geehrte Damen und Herren,",
        bodyParagraphs: [
          `hiermit teile ich Ihnen mit, dass sich meine Anschrift ab dem ${formatDateDe(v.effectiveDate)} geändert hat.`,
          `Bisherige Anschrift: ${valOrBlank(v, "oldAddress", "Alte Anschrift")}\nNeue Anschrift: ${newAddr}`,
          "Ich bitte Sie, meine neue Adresse in Ihren Unterlagen zu hinterlegen und künftigen Schriftverkehr ausschließlich an diese Anschrift zu senden. Über eine kurze Bestätigung freue ich mich.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
];
