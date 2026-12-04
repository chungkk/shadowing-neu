import {
  buildRecipientLines,
  buildSalutation,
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
    englishTitle: "Cancelling a service contract",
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
    relatedGuides: ["handy-internetvertrag", "strom-gas-vertrag", "haftpflichtversicherung"],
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
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `hiermit kündige ich meinen bestehenden ${valOrBlank(v, "contractType", "Vertrag")} (Kundennummer: ${kd}${vn ? `, Vertragsnummer: ${vn}` : ""}) ordentlich und fristgerecht ${timing}.`,
          "Gleichzeitig widerrufe ich die Ihnen erteilte Einzugsermächtigung (SEPA-Lastschriftmandat) mit Wirkung zum Zeitpunkt der Vertragsbeendigung.",
          "Bitte senden Sie mir eine schriftliche Kündigungsbestätigung unter Angabe des genauen Beendigungsdatums zu. Einer weiteren Nutzung meiner Daten zu Werbezwecken widerspreche ich.",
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
    englishTitle: "Withdrawing from an online purchase (14 days)",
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
    laws: ["§ 355 BGB", "§ 356 BGB", "§ 357 BGB", "Anlage 2 EGBGB"],
    sources: [
      {
        title: "§ 355 BGB – Widerrufsrecht bei Verbraucherverträgen",
        url: "https://www.gesetze-im-internet.de/bgb/__355.html",
        tier: "law",
      },
      {
        title: "§ 356 BGB – Widerrufsrecht im Fernabsatz (cách tính hạn 14 ngày)",
        url: "https://www.gesetze-im-internet.de/bgb/__356.html",
        tier: "law",
      },
      {
        title: "§ 357 BGB – Rechtsfolgen des Widerrufs (hoàn tiền & trả hàng)",
        url: "https://www.gesetze-im-internet.de/bgb/__357.html",
        tier: "law",
      },
      {
        title: "Anlage 2 EGBGB – Muster für das Widerrufsformular",
        url: "https://www.gesetze-im-internet.de/bgbeg/art_253anlage_2.html",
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
        id: "shopAddress",
        label: "Địa chỉ bưu chính của cửa hàng (tuỳ chọn)",
        germanHint: "Anschrift des Unternehmers (optional)",
        placeholder: "Shopstraße 1, 10115 Berlin",
        type: "text",
        section: "recipient",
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
      const shopAddr = (v.shopAddress ?? "").trim();
      return {
        kind: "email",
        toEmail: (v.recipientEmail ?? "").trim() || undefined,
        subject: `Widerruf – Bestellnummer ${valOrBlank(v, "orderNumber", "Bestellnummer")}`,
        salutation: `An ${valOrBlank(v, "shopName", "Unternehmen")}${shopAddr ? `\n${shopAddr}` : ""},\n\nSehr geehrte Damen und Herren,`,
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
    englishTitle: "Requesting personal data / free SCHUFA copy (Art. 15 GDPR)",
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
    laws: ["Art. 15 DSGVO", "Art. 12 DSGVO"],
    sources: [
      {
        title: "Art. 15 DSGVO – Auskunftsrecht der betroffenen Person",
        url: "https://dsgvo-gesetz.de/art-15-dsgvo/",
        tier: "trusted",
      },
      {
        title: "Art. 12 DSGVO – Fristen und Unentgeltlichkeit (1 tháng, gia hạn tối đa 2 tháng)",
        url: "https://dsgvo-gesetz.de/art-12-dsgvo/",
        tier: "trusted",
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
      {
        id: "accountEmail",
        label: "Email bạn đã đăng ký với bên này (tuỳ chọn)",
        germanHint: "Dort hinterlegte E-Mail-Adresse (optional)",
        placeholder: "ten.cua.ban@example.de",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const prevAddr = (v.previousAddress ?? "").trim();
      const kd = (v.customerNumber ?? "").trim();
      const accEmail = (v.accountEmail ?? "").trim();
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
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          "hiermit mache ich von meinem Recht auf Auskunft gemäß Art. 15 Abs. 1 DSGVO sowie auf Erhalt einer unentgeltlichen Datenkopie gemäß Art. 15 Abs. 3 DSGVO (möglichst in einem gängigen elektronischen Format) Gebrauch.",
          `Bitte bestätigen Sie, ob Sie personenbezogene Daten zu meiner Person verarbeiten, und informieren Sie mich insbesondere über:\n- die Verarbeitungszwecke und die Kategorien der verarbeiteten Daten,\n- die Empfänger oder Kategorien von Empfängern (einschließlich Drittländer),\n- die geplante Speicherdauer bzw. die Kriterien für ihre Festlegung,\n- die Herkunft der Daten, soweit sie nicht bei mir erhoben wurden,\n- das Bestehen einer automatisierten Entscheidungsfindung einschließlich Profiling / Score-Werten sowie aussagekräftige Informationen über die verwendete Logik.${prevAddr ? `\n\nFrühere Anschrift zur Zuordnung: ${prevAddr}.` : ""}${accEmail ? `\nHinterlegte E-Mail-Adresse: ${accEmail}.` : ""}`,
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
    englishTitle: "Applying for a basic bank account (Basiskonto)",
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
    laws: ["§ 31 ZKG", "§ 33 ZKG", "§ 35 ZKG"],
    sources: [
      {
        title: "§ 31 ZKG – Anspruch auf Abschluss eines Basiskontovertrags",
        url: "https://www.gesetze-im-internet.de/zkg/__31.html",
        tier: "law",
      },
      {
        title: "§ 33 ZKG – Antrag auf Abschluss eines Basiskontovertrags",
        url: "https://www.gesetze-im-internet.de/zkg/__33.html",
        tier: "law",
      },
      {
        title: "§ 35 ZKG – Ablehnung bei bestehendem Zahlungskonto",
        url: "https://www.gesetze-im-internet.de/zkg/__35.html",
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
        id: "birthplace",
        label: "Nơi sinh (như trên hộ chiếu)",
        germanHint: "Geburtsort",
        placeholder: "Hanoi, Vietnam",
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
      const birthplace = (v.birthplace ?? "").trim();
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
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `hiermit beantrage ich gemäß § 31 Abs. 1 des Zahlungskontengesetzes (ZKG) den Abschluss eines Basiskontovertrags bei Ihrem Institut. Ich bin rechtmäßig in der Europäischen Union aufhältig (Staatsangehörigkeit: ${valOrBlank(v, "nationality", "Staatsangehörigkeit")}${birthplace ? `, Geburtsort: ${birthplace}` : ""}) und verfüge derzeit über kein nutzbares Zahlungskonto bei einem anderen Kreditinstitut in Deutschland.`,
          `Zur Identitätsprüfung liegen mir folgende Unterlagen vor: ${valOrBlank(v, "idDoc", "Ausweisdokument")}. Falls Sie für den Antrag das amtliche Antragsformular nach § 33 Abs. 2 ZKG benötigen, senden Sie es mir bitte zu.`,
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
    englishTitle: "Asking to pay in instalments",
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
    laws: ["§ 266 BGB", "§ 212 Abs. 1 Nr. 1 BGB", "§ 13a RDG", "§ 222 AO"],
    sources: [
      {
        title: "§ 266 BGB – Teilleistungen (chủ nợ không bắt buộc phải đồng ý trả góp)",
        url: "https://www.gesetze-im-internet.de/bgb/__266.html",
        tier: "law",
      },
      {
        title: "§ 212 BGB – Neubeginn der Verjährung (thừa nhận nợ làm chạy lại thời hiệu)",
        url: "https://www.gesetze-im-internet.de/bgb/__212.html",
        tier: "law",
      },
      {
        title: "§ 13a RDG – Nghĩa vụ công khai phí trả góp của công ty Inkasso",
        url: "https://www.gesetze-im-internet.de/rdg/__13a.html",
        tier: "law",
      },
      {
        title: "§ 222 AO – Stundung (xin hoãn / chia nhỏ nợ thuế tại Finanzamt)",
        url: "https://www.gesetze-im-internet.de/ao_1977/__222.html",
        tier: "law",
      },
      {
        title: "Verbraucherzentrale Hamburg – Lưu ý khi thoả thuận trả góp với Inkasso",
        url: "https://www.vzhh.de/themen/einkauf-reise-freizeit/mahnungen-inkasso/ratenvereinbarung-beim-inkasso-das-sollten-sie-nicht-akzeptieren",
        tier: "trusted",
      },
    ],
    relatedGuides: ["inkasso-mahnbescheid", "strom-gas-vertrag", "nebenkostenabrechnung"],
    vocab: [
      { term: "Ratenzahlung", article: "die", meaning: "việc trả góp theo kỳ" },
      { term: "Rechnungsnummer", article: "die", meaning: "số hoá đơn" },
      { term: "Tilgung", article: "die", meaning: "việc thanh toán dần khoản nợ" },
    ],
    sendingTips: [
      "CHỈ DÙNG khi khoản tiền là ĐÚNG: xin trả góp thường được coi là thừa nhận nợ và làm thời hiệu đòi nợ (Verjährung) chạy lại từ đầu (§ 212 BGB). Không ai có quyền ép bên kia đồng ý trả góp (§ 266 BGB) — thoả thuận chỉ có hiệu lực khi họ xác nhận bằng văn bản.",
      "Với công ty Inkasso: tuyệt đối KHÔNG ký giấy nhận nợ (Schuldanerkenntnis) hay giấy nhượng lương (Lohnabtretung); họ phải báo trước chi phí phát sinh của thoả thuận trả góp (§ 13a RDG).",
      "Với nợ thuế tại Finanzamt: xin hoãn hoặc chia nhỏ bằng thủ tục „Stundung“ (§ 222 AO, thường có tính lãi). Liên hệ càng sớm càng tốt trước hạn thanh toán để tránh phí phạt Mahngebühren.",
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
      {
        id: "reason",
        label: "Lý do ngắn (không bắt buộc — có nút AI dịch sang tiếng Đức)",
        germanHint: "Kurze Begründung (optional)",
        placeholder: "Aufgrund meiner derzeitigen Ausbildungssituation kann ich den Betrag nicht in einer Summe begleichen.",
        type: "textarea",
        section: "details",
        translateToGerman: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const ref = valOrBlank(v, "invoiceNumber", "Rechnungsnummer");
      const reason = (v.reason ?? "").trim();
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
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `bezugnehmend auf Ihre Rechnung Nr. ${ref} vom ${formatDateDe(v.invoiceDate)} über ${valOrBlank(v, "totalAmount", "Gesamtbetrag")} möchte ich Sie höflich um eine Ratenzahlungsvereinbarung bitten.`,
          reason
            ? `${reason} Ich bin jedoch sehr daran interessiert, die offene Forderung zuverlässig und vollständig zu begleichen.`
            : "Aufgrund meiner derzeitigen finanziellen Situation ist mir die Begleichung des Gesamtbetrags in einer Summe leider nicht möglich. Ich bin jedoch sehr daran interessiert, die offene Forderung zuverlässig und vollständig zu begleichen.",
          `Ich schlage daher vor, den offenen Betrag in monatlichen Raten zu je ${valOrBlank(v, "monthlyRate", "Monatsrate")} jeweils zum gleichen Tag der folgenden Monate, beginnend am ${formatDateDe(v.firstRateDate)}, zu überweisen.`,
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
    englishTitle: "Disputing a debt collector claim (Inkasso)",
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
    laws: ["§ 13a RDG", "§ 31 BDSG", "§ 692 ZPO", "§ 694 ZPO", "§ 700 ZPO"],
    sources: [
      {
        title: "§ 13a RDG – Nghĩa vụ công khai thông tin khoản nợ của Inkasso",
        url: "https://www.gesetze-im-internet.de/rdg/__13a.html",
        tier: "law",
      },
      {
        title: "§ 31 BDSG – Cấm báo nợ xấu SCHUFA khi khoản nợ đang tranh chấp",
        url: "https://www.gesetze-im-internet.de/bdsg_2018/__31.html",
        tier: "law",
      },
      {
        title: "§ 692 & § 694 ZPO – Phản đối Mahnbescheid của Tòa án trong 2 tuần",
        url: "https://www.gesetze-im-internet.de/zpo/__694.html",
        tier: "law",
      },
      {
        title: "§ 700 & § 719 ZPO – Einspruch chống Vollstreckungsbescheid",
        url: "https://www.gesetze-im-internet.de/zpo/__700.html",
        tier: "law",
      },
      {
        title: "Verbraucherzentrale – Inkasso-Check & hướng dẫn phản đối",
        url: "https://www.verbraucherzentrale.de/inkasso-check",
        tier: "trusted",
      },
    ],
    relatedGuides: ["inkasso-mahnbescheid"],
    vocab: [
      { term: "Inkassoforderung", article: "die", meaning: "khoản đòi nợ từ công ty thu hồi nợ" },
      { term: "Vollmacht", article: "die", meaning: "giấy uỷ quyền" },
      { term: "Mahnbescheid", article: "der", meaning: "trát đòi nợ của toà án (phong bì vàng)" },
    ],
    sendingTips: [
      "Chỉ dùng khi khoản đòi sai hoặc chưa rõ (chưa từng ký hợp đồng, đã huỷ hợp đồng hợp lệ, hoặc đã trả). Khi chưa rõ: KHÔNG trả tiền và KHÔNG ký giấy nhận nợ. Hãy tra tên công ty Inkasso trên „Rechtsdienstleistungsregister“ của Bundesamt für Justiz.",
      "Khi khoản nợ đã bị phản đối bằng văn bản (bestrittene Forderung), công ty Inkasso KHÔNG ĐƯỢC báo nợ xấu sang SCHUFA (§ 31 BDSG).",
      "ĐẶC BIỆT: Nếu nhận phong bì vàng của Tòa án (Mahnbescheid), BẮT BUỘC dùng tờ phản đối đính kèm gửi thẳng lên Amtsgericht trong 2 tuần (§§ 692, 694 ZPO) — thư này không thay thế được. Nếu đã nhận Vollstreckungsbescheid, cần nộp Einspruch ngay lập tức (§ 700 ZPO) và tìm tư vấn Verbraucherzentrale / luật sư vì chủ nợ có thể cưỡng chế ngay!",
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
        label: "Lý do phản đối (viết tiếng Đức hoặc tiếng Việt rồi bấm AI dịch)",
        germanHint: "Begründung des Widerspruchs auf Deutsch",
        placeholder: "Zwischen mir und dem angeblichen Auftraggeber besteht kein wirksamer Vertrag (bzw. die Hauptforderung wurde bereits am … vollständig beglichen).",
        type: "textarea",
        section: "details",
        required: true,
        translateToGerman: true,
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
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `hiermit widerspreche ich der von Ihnen mit Schreiben vom ${formatDateDe(v.letterDate)} geltend gemachten Forderung in Höhe von ${valOrBlank(v, "claimedAmount", "Betrag")} (Aktenzeichen: ${az}) dem Grunde und der Höhe nach.`,
          `Begründung: ${valOrBlank(v, "reason", "Begründung")}`,
          "Bitte weisen Sie die Forderung vollständig nach (§ 13a RDG). Senden Sie mir insbesondere Name und Anschrift Ihres Auftraggebers, den Namen des ursprünglichen Gläubigers, eine ordnungsgemäße Vollmacht bzw. Abtretungsurkunde, den zugrunde liegenden Vertrag mit Gegenstand und Datum des Vertragsschlusses sowie eine nachvollziehbare Aufstellung von Hauptforderung, Zinsen und Kosten.",
          "Bis zur vollständigen Klärung leiste ich keine Zahlung. Ein Anerkenntnis der Forderung ist mit diesem Schreiben ausdrücklich nicht verbunden. Da die Forderung bestritten ist, ist eine Übermittlung meiner Daten an Auskunfteien (insbesondere die SCHUFA) gemäß § 31 BDSG und Art. 6 DSGVO unzulässig.",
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
    englishTitle: "Reporting your new address",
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
    laws: ["§ 17 BMG", "§ 72 AufenthV", "§ 11 Abs. 6 GwG"],
    sources: [
      {
        title: "§ 17 BMG – Anmeldung bei Wohnungswechsel",
        url: "https://www.gesetze-im-internet.de/bmg/__17.html",
        tier: "law",
      },
      {
        title: "§ 72 AufenthV – Bürgeramt tự báo đổi địa chỉ cho Sở Ngoại kiều",
        url: "https://www.gesetze-im-internet.de/aufenthv/__72.html",
        tier: "law",
      },
      {
        title: "§ 11 GwG – Nghĩa vụ báo đổi địa chỉ với ngân hàng",
        url: "https://www.gesetze-im-internet.de/gwg_2017/__11.html",
        tier: "law",
      },
    ],
    relatedGuides: ["anmeldung", "strom-gas-vertrag", "krankenversicherung", "basiskonto-sperrkonto"],
    vocab: [
      { term: "Adressänderung", article: "die", meaning: "sự thay đổi địa chỉ" },
      { term: "Anschrift", article: "die", meaning: "địa chỉ bưu chính" },
      { term: "Umzug", article: "der", meaning: "việc chuyển nhà" },
    ],
    sendingTips: [
      "Bước 1: Đăng ký nơi ở mới tại Bürgeramt trong 2 tuần (§ 17 BMG). Bürgeramt tự báo cho Ausländerbehörde (§ 72 AufenthV), nhưng bạn nhớ xin dán tem địa chỉ mới lên thẻ cư trú eAT tại Bürgeramt/Ausländerbehörde.",
      "Bước 2: Báo bằng thư/email cho ngân hàng (bắt buộc theo § 11 Abs. 6 GwG), Krankenkasse, công ty/trường, Jobcenter/Familienkasse (nếu đang nhận trợ cấp) và riêng cho Beitragsservice (đăng ký ở Bürgeramt không tự đổi phí truyền hình).",
      "Mẹo: Đặt dịch vụ chuyển tiếp thư Nachsendeauftrag của Deutsche Post trong 6 tháng đầu để tránh lỡ thư phạt hoặc hoá đơn.",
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
        salutation: buildSalutation(v.recipientContact),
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
