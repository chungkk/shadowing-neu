import {
  buildRecipientLines,
  buildSalutation,
  buildSenderBlock,
  formatDateDe,
  isBeforeThirdBirthday,
  linesFromTextarea,
  standardRecipientFields,
  standardSenderFields,
  valOrBlank,
  type LetterTemplateDefinition,
} from "./types";

export const WORK_TEMPLATES: LetterTemplateDefinition[] = [
  {
    id: "xin-phep-lam-them",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Xin phép làm thêm ngoài giờ (Nebentätigkeit)",
    englishTitle: "Asking permission for a side job",
    germanTitle: "Anzeige einer Nebentätigkeit – Bitte um Zustimmung",
    summary:
      "Thư thông báo và xin xác nhận đồng ý của công ty / cơ sở học nghề trước khi nhận thêm Minijob ngoài giờ làm việc và giờ học trường nghề.",
    seoTitle: "Mẫu đơn xin phép làm thêm tiếng Đức (Nebentätigkeit) chuẩn DIN 5008",
    seoDescription:
      "Mẫu thư thông báo & xin phép làm thêm Minijob (Nebentätigkeit) gửi công ty / Betrieb tại Đức. Điền thông tin và xuất PDF miễn phí.",
    keywords: [
      "Nebentätigkeit Genehmigung Muster",
      "xin phép làm thêm tiếng Đức",
      "Minijob học nghề Ausbildung Đức",
    ],
    laws: ["§ 3 ArbZG", "§ 16a/16b AufenthG"],
    sources: [
      {
        title: "§ 3 ArbZG – Arbeitszeit der Arbeitnehmer (giới hạn tổng giờ làm)",
        url: "https://www.gesetze-im-internet.de/arbzg/__3.html",
        tier: "law",
      },
    ],
    relatedGuides: ["arbeiten-studium-16b", "arbeitsrechte-grundlagen"],
    vocab: [
      { term: "Nebentätigkeit", article: "die", meaning: "công việc làm thêm ngoài công việc chính" },
      { term: "Zustimmung", article: "die", meaning: "sự đồng ý, chấp thuận" },
      { term: "Ruhezeit", article: "die", meaning: "thời gian nghỉ giữa hai ca làm (tối thiểu 11 tiếng)" },
    ],
    sendingTips: [
      "Kiểm tra điều khoản làm thêm trên thẻ cư trú (Zusatzblatt): học viên Ausbildung § 16a thường được làm thêm tối đa 20 giờ/tuần không phụ thuộc ngành nghề (từ 2024), nhưng tổng giờ làm vẫn phải tuân thủ Luật Giờ làm (ArbZG).",
      "In ra, ký tay và giữ lại 1 bản có chữ ký đồng ý của chủ sử dụng lao động / Betrieb.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty / cơ sở đào tạo (Betrieb)",
        namePlaceholder: "Muster Pflege GmbH",
        contactLabel: "Quản lý / Phòng nhân sự (tuỳ chọn)",
      }),
      {
        id: "startDate",
        label: "Dự kiến bắt đầu làm thêm từ ngày",
        germanHint: "Beginn der Nebentätigkeit",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "jobDesc",
        label: "Công việc làm thêm (tiếng Đức)",
        germanHint: "Art der Tätigkeit (z. B. Minijob als Servicekraft)",
        placeholder: "Minijob als Servicekraft in der Gastronomie",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "hoursPerWeek",
        label: "Số giờ dự kiến mỗi tuần",
        germanHint: "Wöchentlicher Umfang",
        placeholder: "ca. 8 Stunden pro Woche",
        type: "text",
        section: "details",
        defaultValue: "ca. 8 Stunden pro Woche",
        required: true,
      },
      {
        id: "extraNote",
        label: "Lý do / ghi chú thêm (viết tiếng Việt hoặc tiếng Đức — có nút AI dịch)",
        germanHint: "Weitere Angaben / Begründung (optional)",
        placeholder: "Tôi muốn làm thêm cuối tuần để trang trải sinh hoạt phí, không ảnh hưởng lịch học nghề.",
        type: "textarea",
        section: "details",
        translateToGerman: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const extra = (v.extraNote ?? "").trim();
      const bodyParagraphs = [
        `hiermit möchte ich Sie darüber informieren, dass ich ab dem ${formatDateDe(v.startDate)} eine Nebentätigkeit als ${valOrBlank(v, "jobDesc", "Art der Tätigkeit")} im Umfang von ${valOrBlank(v, "hoursPerWeek", "Stundenzahl")} aufnehmen möchte.`,
        "Die Nebentätigkeit findet ausschließlich außerhalb meiner regulären Arbeits- bzw. Ausbildungs- und Berufsschulzeiten statt und steht in keinem Wettbewerbsverhältnis zu Ihrem Unternehmen. Die gesetzlichen Höchstarbeitszeiten sowie die vorgeschriebenen Ruhezeiten nach dem Arbeitszeitgesetz halte ich selbstverständlich ein.",
      ];
      if (extra) bodyParagraphs.push(extra);
      bodyParagraphs.push(
        "Ich bitte Sie höflich um Ihre schriftliche Zustimmung. Für Rückfragen stehe ich Ihnen gerne zur Verfügung.",
      );
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Arbeitgeber / Ausbildungsbetrieb"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: "Anzeige einer Nebentätigkeit – Bitte um schriftliche Zustimmung",
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs,
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "xin-nghi-phep",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Đơn xin nghỉ phép năm (Urlaubsantrag)",
    englishTitle: "Requesting annual leave",
    germanTitle: "Antrag auf Erholungsurlaub",
    summary:
      "Đơn xin nghỉ phép có lương gửi phòng nhân sự hoặc quản lý trực tiếp, ghi rõ khoảng thời gian nghỉ, số ngày phép và đề nghị phê duyệt bằng văn bản.",
    seoTitle: "Mẫu đơn xin nghỉ phép tiếng Đức (Urlaubsantrag) chuẩn DIN 5008 – § 7 BUrlG",
    seoDescription:
      "Mẫu đơn xin nghỉ phép năm tại Đức (Urlaubsantrag) đúng chuẩn hành chính DIN 5008. Điền ngày nghỉ và xuất PDF miễn phí.",
    keywords: [
      "Urlaubsantrag Muster",
      "mẫu đơn xin nghỉ phép tiếng Đức",
      "§ 7 BUrlG",
    ],
    laws: ["§ 3 BUrlG", "§ 7 BUrlG"],
    sources: [
      {
        title: "§ 7 BUrlG – Zeitpunkt, Übertragbarkeit und Abgeltung des Urlaubs",
        url: "https://www.gesetze-im-internet.de/burlg/__7.html",
        tier: "law",
      },
    ],
    relatedGuides: ["arbeitsrechte-grundlagen"],
    vocab: [
      { term: "Urlaubsantrag", article: "der", meaning: "đơn xin nghỉ phép" },
      { term: "Erholungsurlaub", article: "der", meaning: "nghỉ phép năm có lương" },
      { term: "Genehmigung", article: "die", meaning: "sự phê duyệt" },
    ],
    sendingTips: [
      "Không đặt vé máy bay không hoàn huỷ trước khi nhận được xác nhận phê duyệt nghỉ phép (Urlaubsgenehmigung) bằng văn bản từ công ty.",
      "Học viên Ausbildung chỉ nên xin nghỉ phép vào kỳ nghỉ của trường nghề (Berufsschulferien).",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty / phòng nhân sự",
        namePlaceholder: "Muster GmbH – Personalabteilung",
        contactLabel: "Quản lý trực tiếp (tuỳ chọn)",
      }),
      {
        id: "fromDate",
        label: "Nghỉ phép từ ngày",
        germanHint: "Erster Urlaubstag",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "toDate",
        label: "Đến hết ngày",
        germanHint: "Letzter Urlaubstag",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "workDays",
        label: "Tổng số ngày phép (ngày làm việc)",
        germanHint: "Anzahl der Arbeitstage",
        placeholder: "10 Arbeitstage",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "returnDate",
        label: "Ngày đi làm trở lại",
        germanHint: "Erster Arbeitstag nach dem Urlaub",
        type: "date",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const ret = (v.returnDate ?? "").trim();
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Arbeitgeber"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Urlaubsantrag für den Zeitraum ${formatDateDe(v.fromDate)} bis ${formatDateDe(v.toDate)}`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `hiermit beantrage ich Erholungsurlaub für den Zeitraum vom ${formatDateDe(v.fromDate)} bis einschließlich ${formatDateDe(v.toDate)} (insgesamt ${valOrBlank(v, "workDays", "Anzahl Urlaubstage")}).${ret ? ` Mein erster Arbeitstag nach dem Urlaub wäre der ${formatDateDe(ret)}.` : ""}`,
          "Meine laufenden Aufgaben werde ich vor Beginn des Urlaubs ordnungsgemäß abschließen bzw. übergeben.",
          "Ich bitte um eine kurze schriftliche Rückmeldung bzw. Genehmigung meines Urlaubsantrags. Vielen Dank im Voraus.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "bao-om-email",
    category: "viec-lam-hoc-nghe",
    format: "email",
    title: "Báo ốm qua email (Krankmeldung)",
    englishTitle: "Calling in sick (email)",
    germanTitle: "Krankmeldung / Arbeitsunfähigkeit",
    summary:
      "Email báo ốm ngắn gọn, chuẩn mực gửi sếp/phòng nhân sự trước giờ vào ca theo § 5 EntgFG và thông báo thời điểm có giấy chứng nhận ốm điện tử (eAU).",
    seoTitle: "Mẫu email báo ốm tiếng Đức (Krankmeldung) cho công ty & trường nghề – § 5 EntgFG",
    seoDescription:
      "Mẫu email báo ốm tiếng Đức chuẩn hành chính gửi Arbeitgeber / Betrieb, nhắc thủ tục eAU theo § 5 EntgFG. Điền nhanh & copy miễn phí.",
    keywords: [
      "Krankmeldung E-Mail Muster",
      "mẫu email báo ốm tiếng Đức",
      "báo ốm eAU Đức",
      "§ 5 EntgFG",
    ],
    laws: ["§ 5 EntgFG"],
    sources: [
      {
        title: "§ 5 EntgFG – Anzeige- und Nachweispflichten",
        url: "https://www.gesetze-im-internet.de/entgfg/__5.html",
        tier: "law",
      },
    ],
    relatedGuides: ["krank"],
    vocab: [
      { term: "Krankmeldung", article: "die", meaning: "thông báo xin nghỉ ốm" },
      { term: "Arbeitsunfähigkeit", article: "die", meaning: "tình trạng không đủ sức khoẻ làm việc" },
      { term: "eAU", article: "die", meaning: "giấy chứng nhận ốm điện tử (elektronische Arbeitsunfähigkeitsbescheinigung)" },
    ],
    sendingTips: [
      "Bắt buộc báo ốm TRƯỚC giờ bắt đầu ca làm (nếu làm theo ca nhà hàng/điều dưỡng, nên gọi điện trực tiếp cho quản lý ca rồi gửi thêm email này để lưu vết).",
      "Bạn KHÔNG cần kể tên bệnh hay triệu chứng chi tiết trong email báo ốm cho công ty.",
      "Nếu ốm từ ngày thứ 4 trở đi (hoặc ngay ngày đầu nếu hợp đồng yêu cầu), đi khám bác sĩ để bác sĩ gửi eAU lên Krankenkasse — sau đó báo ngày bắt đầu/kết thúc trên giấy để công ty tự kéo eAU về.",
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
        label: "Số điện thoại liên hệ (tuỳ chọn)",
        germanHint: "Telefonnummer",
        placeholder: "+49 170 1234567",
        type: "text",
        section: "sender",
        persistKey: "phone",
      },
      {
        id: "recipientName",
        label: "Gửi tới (tên quản lý / bộ phận)",
        germanHint: "Ansprechperson / Abteilung",
        placeholder: "Frau Müller / Teamleitung",
        type: "text",
        section: "recipient",
        required: true,
      },
      {
        id: "recipientEmail",
        label: "Email người nhận (tuỳ chọn)",
        germanHint: "E-Mail-Adresse",
        placeholder: "personal@firma.de",
        type: "text",
        section: "recipient",
      },
      {
        id: "untilDate",
        label: "Dự kiến nghỉ ốm đến hết ngày",
        germanHint: "Voraussichtlich arbeitsunfähig bis",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "doctorStatus",
        label: "Tình trạng khám bác sĩ & eAU",
        type: "select",
        section: "details",
        defaultValue: "going",
        options: [
          { value: "going", label: "Hôm nay đi khám bác sĩ và sẽ báo thời hạn eAU" },
          { value: "done", label: "Đã khám bác sĩ, công ty có thể tải eAU từ Krankenkasse" },
          { value: "short", label: "Nghỉ ngắn 1–2 ngày, nếu kéo dài sẽ đi khám xin eAU" },
        ],
      },
    ],
    render: (v, todayDe) => {
      const name = valOrBlank(v, "senderName", "Vor- und Nachname");
      const salutation = buildSalutation(v.recipientName);
      const until = formatDateDe(v.untilDate);
      const eauLine =
        v.doctorStatus === "done"
          ? `Eine ärztliche Arbeitsunfähigkeitsbescheinigung (eAU) liegt für diesen Zeitraum vor und kann bei meiner Krankenkasse abgerufen werden.`
          : v.doctorStatus === "short"
            ? "Sollte ich wider Erwarten länger ausfallen, werde ich umgehend einen Arzt aufsuchen und Ihnen die Dauer der Arbeitsunfähigkeit mitteilen."
            : "Ich werde heute einen Arzt aufsuchen und Ihnen anschließend die genaue Dauer der Krankschreibung (eAU) mitteilen.";
      const sig = [name];
      if ((v.senderPhone ?? "").trim()) sig.push(`Tel.: ${v.senderPhone.trim()}`);
      return {
        kind: "email",
        toEmail: (v.recipientEmail ?? "").trim() || undefined,
        subject: `Krankmeldung – ${name} (${todayDe})`,
        salutation,
        bodyParagraphs: [
          `leider muss ich mich ab heute (${todayDe}) krankmelden, da ich arbeitsunfähig erkrankt bin. Voraussichtlich werde ich bis einschließlich ${until} ausfallen.`,
          eauLine,
          "Für die entstehenden Unannehmlichkeiten bitte ich um Entschuldigung. Ich melde mich rechtzeitig, sobald ich wieder einsatzfähig bin.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureLines: sig,
      };
    },
  },
  {
    id: "cv-thu-xin-viec",
    category: "viec-lam-hoc-nghe",
    format: "bewerbung",
    title: "CV & Thư xin việc chuẩn Đức (Lebenslauf & Anschreiben)",
    englishTitle: "German CV & cover letter",
    germanTitle: "Tabellarischer Lebenslauf & Bewerbungsanschreiben",
    summary:
      "Bộ đôi Thư ứng tuyển (Anschreiben chuẩn DIN 5008) và Sơ yếu lý lịch dạng bảng (Tabellarischer Lebenslauf) cho đơn xin học nghề (Ausbildung), Minijob hoặc đi làm chính thức tại Đức.",
    seoTitle: "Mẫu CV & thư xin việc chuẩn Đức (Lebenslauf & Anschreiben) – Tạo PDF miễn phí",
    seoDescription:
      "Tạo nhanh Sơ yếu lý lịch dạng bảng (Lebenslauf) và Thư ứng tuyển (Anschreiben) chuẩn DIN 5008 cho hồ sơ xin việc và học nghề tại Đức.",
    keywords: [
      "Lebenslauf Anschreiben Muster",
      "mẫu CV tiếng Đức chuẩn",
      "viết thư xin việc học nghề Ausbildung Đức",
    ],
    laws: ["AGG", "BBiG"],
    sources: [
      {
        title: "Make it in Germany – Hướng dẫn viết hồ sơ Bewerbung chuẩn Đức",
        url: "https://www.make-it-in-germany.com/de/arbeiten-in-deutschland/bewerbung/tipps",
        tier: "official",
      },
    ],
    relatedGuides: ["betriebswechsel-16a", "anerkennung-abschluss"],
    vocab: [
      { term: "Lebenslauf", article: "der", meaning: "sơ yếu lý lịch (CV dạng bảng)" },
      { term: "Anschreiben", article: "das", meaning: "thư ứng tuyển" },
      { term: "Bewerbungsunterlagen", article: "die", meaning: "bộ hồ sơ ứng tuyển" },
    ],
    sendingTips: [
      "Tại Đức, Anschreiben nên gọn trong ĐÚNG 1 trang A4 và Lebenslauf 1–2 trang A4, sắp xếp theo trình tự thời gian ngược (mới nhất lên trên).",
      "Khi gửi qua email, gộp tất cả (Anschreiben + Lebenslauf + Chứng chỉ tiếng Đức/Bằng cấp) thành 1 file PDF duy nhất dung lượng dưới 5 MB.",
    ],
    fields: [
      ...standardSenderFields({ withDob: true }),
      ...standardRecipientFields({
        nameLabel: "Tên công ty ứng tuyển",
        namePlaceholder: "Muster Klinik / Muster GmbH",
        contactLabel: "Người phụ trách tuyển dụng (nếu biết)",
      }),
      {
        id: "positionTitle",
        label: "Vị trí / Ngành học nghề ứng tuyển (tiếng Đức)",
        germanHint: "Stelle / Ausbildungsplatz",
        placeholder: "Ausbildungsplatz als Pflegefachmann / Pflegefachfrau ab 01.09.2027",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "motivation",
        label: "Lý do ứng tuyển & điểm mạnh của bạn (tiếng Đức)",
        germanHint: "Motivation & Stärken auf Deutsch",
        placeholder: "Durch mein Praktikum im Pflegebereich habe ich große Freude an der Arbeit mit Menschen entwickelt. Zuverlässigkeit, Teamfähigkeit und Lernbereitschaft zeichnen mich besonders aus.",
        type: "textarea",
        section: "details",
        required: true,
      },
      {
        id: "experience",
        label: "Kinh nghiệm làm việc / thực tập (mỗi dòng: Thời gian | Mô tả)",
        germanHint: "Berufserfahrung / Praktika (eine Zeile pro Station)",
        placeholder: "03/2025 – heute | Minijob als Servicekraft, Café Muster, Berlin\n09/2024 – 02/2025 | Praktikum im Seniorenheim Sonnenschein",
        type: "textarea",
        section: "details",
      },
      {
        id: "education",
        label: "Học vấn & Bằng cấp (mỗi dòng: Thời gian | Trường / Bằng)",
        germanHint: "Schulbildung & Studium",
        placeholder: "09/2018 – 06/2021 | Abitur / Schulabschluss, Vietnam (anerkannt)",
        type: "textarea",
        section: "details",
      },
      {
        id: "languages",
        label: "Ngoại ngữ & Trình độ tiếng Đức",
        germanHint: "Sprachkenntnisse",
        placeholder: "Vietnamesisch (Muttersprache), Deutsch (B2 – telc Zertifikat), Englisch (Grundkenntnisse)",
        type: "text",
        section: "details",
        defaultValue: "Vietnamesisch (Muttersprache), Deutsch (B2), Englisch (Grundkenntnisse)",
      },
      {
        id: "skills",
        label: "Kỹ năng / Bằng lái (tuỳ chọn)",
        germanHint: "Kenntnisse & Führerschein",
        placeholder: "MS Office, Führerschein Klasse B",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const parseRows = (raw?: string, emptyLabel = "Zeitraum", emptyVal = "[Angaben ergänzen]") => {
        const ls = linesFromTextarea(raw);
        if (!ls.length) return [{ label: emptyLabel, value: emptyVal }];
        return ls.map((line) => {
          const idx = line.indexOf("|");
          if (idx > 0) {
            return { label: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
          }
          return { label: "•", value: line };
        });
      };

      const anschreiben = {
        kind: "din5008" as const,
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Unternehmen"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Bewerbung als ${valOrBlank(v, "positionTitle", "Position / Ausbildungsplatz")}`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `mit großem Interesse bewerbe ich mich bei Ihnen um die ausgeschriebene Stelle als ${valOrBlank(v, "positionTitle", "Position / Ausbildungsplatz")}.`,
          valOrBlank(v, "motivation", "Ihre Motivation und Stärken auf Deutsch"),
          "Gerne überzeuge ich Sie in einem persönlichen Vorstellungsgespräch von meiner Motivation und Einsatzbereitschaft. Über eine positive Rückmeldung freue ich mich sehr.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
        attachments: ["Tabellarischer Lebenslauf", "Zeugnisse & Sprachzertifikat"],
      };

      const personalRows = [
        { label: "Name", value: sender.senderName },
        { label: "Anschrift", value: `${valOrBlank(v, "senderStreet", "Straße")}, ${valOrBlank(v, "senderCity", "PLZ Ort")}` },
      ];
      if ((v.senderDob ?? "").trim()) personalRows.push({ label: "Geburtsdatum", value: formatDateDe(v.senderDob) });
      if ((v.senderPhone ?? "").trim()) personalRows.push({ label: "Telefon", value: v.senderPhone.trim() });
      if ((v.senderEmail ?? "").trim()) personalRows.push({ label: "E-Mail", value: v.senderEmail.trim() });

      const lebenslauf = [
        { heading: "Persönliche Daten", rows: personalRows },
        { heading: "Berufserfahrung & Praktika", rows: parseRows(v.experience, "Zeitraum", "[Erfahrung oder Praktikum eintragen]") },
        { heading: "Schul- & Ausbildung", rows: parseRows(v.education, "Zeitraum", "[Schulabschluss / Studium eintragen]") },
        {
          heading: "Sprachen & Kenntnisse",
          rows: [
            { label: "Sprachen", value: valOrBlank(v, "languages", "Sprachkenntnisse") },
            ...((v.skills ?? "").trim() ? [{ label: "Weitere Kenntnisse", value: v.skills.trim() }] : []),
          ],
        },
      ];

      return { kind: "bewerbung", anschreiben, lebenslauf };
    },
  },
  {
    id: "xin-giay-chung-nhan-lam-viec",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Xin giấy nhận xét quá trình làm việc (Arbeitszeugnis)",
    englishTitle: "Requesting an employment reference",
    germanTitle: "Bitte um Ausstellung eines qualifizierten Arbeitszeugnisses",
    summary:
      "Thư yêu cầu công ty cấp giấy nhận xét chi tiết (qualifiziertes Arbeitszeugnis) khi nghỉ việc hoặc chuyển bộ phận theo quyền luật định tại § 109 GewO.",
    seoTitle: "Mẫu đơn xin Arbeitszeugnis tiếng Đức chuẩn DIN 5008 – § 109 GewO",
    seoDescription:
      "Mẫu thư yêu cầu cấp giấy chứng nhận & nhận xét làm việc (qualifiziertes Arbeitszeugnis) theo § 109 GewO tại Đức.",
    keywords: [
      "Arbeitszeugnis anfordern Muster",
      "xin giấy Arbeitszeugnis tiếng Đức",
      "§ 109 GewO",
    ],
    laws: ["§ 109 GewO"],
    sources: [
      {
        title: "§ 109 GewO – Zeugnis (quyền nhận Arbeitszeugnis khi nghỉ việc)",
        url: "https://www.gesetze-im-internet.de/gewo/__109.html",
        tier: "law",
      },
    ],
    relatedGuides: ["kuendigung", "arbeitsrechte-grundlagen"],
    vocab: [
      { term: "Arbeitszeugnis", article: "das", meaning: "giấy chứng nhận và nhận xét làm việc" },
      { term: "Zwischenzeugnis", article: "das", meaning: "giấy nhận xét giữa chừng (khi vẫn đang làm)" },
      { term: "Leistung und Verhalten", article: "die", meaning: "năng lực làm việc và thái độ ứng xử" },
    ],
    sendingTips: [
      "Luôn yêu cầu „qualifiziertes Arbeitszeugnis“ (có đánh giá năng lực & thái độ) thay vì bản đơn giản (einfaches Zeugnis) — hồ sơ xin việc sau này tại Đức rất coi trọng tờ này.",
      "Bạn nên xin sớm ngay khi nộp đơn nghỉ việc hoặc trong vòng vài tuần sau ngày làm việc cuối cùng.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty / phòng nhân sự",
        namePlaceholder: "Muster GmbH – Personalabteilung",
      }),
      {
        id: "jobTitle",
        label: "Chức danh / Vị trí đã làm (tiếng Đức)",
        germanHint: "Tätigkeit / Position",
        placeholder: "Mitarbeiter im Verkauf / Pflegehelfer",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "employmentFrom",
        label: "Làm việc từ ngày",
        germanHint: "Eintrittsdatum",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "employmentTo",
        label: "Đến ngày (để trống nếu xin Zwischenzeugnis khi vẫn đang làm)",
        germanHint: "Austrittsdatum (optional)",
        type: "date",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const end = (v.employmentTo ?? "").trim();
      const isZwischen = !end;
      const docType = isZwischen ? "qualifiziertes Zwischenzeugnis" : "qualifiziertes Arbeitszeugnis";
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Arbeitgeber"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Bitte um Ausstellung eines ${docType} gemäß § 109 GewO`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          isZwischen
            ? `seit dem ${formatDateDe(v.employmentFrom)} bin ich in Ihrem Unternehmen als ${valOrBlank(v, "jobTitle", "Position")} beschäftigt. Hiermit bitte ich Sie höflich um die Ausstellung eines qualifizierten Zwischenzeugnisses, das neben Art und Dauer meiner Tätigkeit auch Angaben zu meiner Leistung und meinem Verhalten enthält.`
            : `mein Arbeitsverhältnis als ${valOrBlank(v, "jobTitle", "Position")} (vom ${formatDateDe(v.employmentFrom)} bis zum ${formatDateDe(end)}) endet bzw. wurde beendet. Hiermit bitte ich Sie gemäß § 109 GewO um die Ausstellung eines qualifizierten Arbeitszeugnisses, das sich auf Art und Dauer der Tätigkeit sowie auf Leistung und Verhalten erstreckt.`,
          "Ich bitte darum, mir das Zeugnis im Original auf Firmenbriefbogen und unterschrieben an meine oben genannte Anschrift zuzusenden. Vielen Dank für Ihre Mühe.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "xin-giay-chung-nhan-hoc-nghe",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Xin giấy chứng nhận học nghề của công ty (Ausbildungszeugnis)",
    englishTitle: "Requesting a training reference",
    germanTitle: "Bitte um Ausstellung eines qualifizierten Ausbildungszeugnisses",
    summary:
      "Thư yêu cầu doanh nghiệp đào tạo (Ausbildungsbetrieb) cấp giấy chứng nhận học nghề chi tiết theo § 16 BBiG khi tốt nghiệp hoặc khi chuyển nơi đào tạo.",
    seoTitle: "Mẫu đơn xin Ausbildungszeugnis tiếng Đức (§ 16 BBiG) – Chuẩn DIN 5008",
    seoDescription:
      "Mẫu thư yêu cầu công ty đào tạo cấp giấy chứng nhận học nghề Ausbildungszeugnis theo § 16 BBiG tại Đức.",
    keywords: [
      "Ausbildungszeugnis anfordern Muster",
      "xin giấy chứng nhận học nghề Đức",
      "§ 16 BBiG",
    ],
    laws: ["§ 16 BBiG"],
    sources: [
      {
        title: "§ 16 BBiG – Zeugnis (nghĩa vụ cấp giấy chứng nhận học nghề)",
        url: "https://www.gesetze-im-internet.de/bbig_2005/__16.html",
        tier: "law",
      },
    ],
    relatedGuides: ["pruefungen-ihk-hwk", "betriebswechsel-16a"],
    vocab: [
      { term: "Ausbildungszeugnis", article: "das", meaning: "giấy chứng nhận học nghề của công ty" },
      { term: "Ausbildungsbetrieb", article: "der", meaning: "doanh nghiệp đào tạo nghề" },
      { term: "Ausbildungsberuf", article: "der", meaning: "ngành nghề đào tạo" },
    ],
    sendingTips: [
      "Ausbildungszeugnis của công ty khác với bằng thi tốt nghiệp của IHK/HWK — theo § 16 BBiG bạn có quyền yêu cầu bản có đánh giá năng lực & thái độ (qualifiziertes Ausbildungszeugnis) khi kết thúc hoặc chuyển Betrieb.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên doanh nghiệp đào tạo (Ausbildungsbetrieb)",
        namePlaceholder: "Muster Betrieb GmbH",
      }),
      {
        id: "profession",
        label: "Ngành học nghề (tiếng Đức)",
        germanHint: "Ausbildungsberuf",
        placeholder: "Fachkraft für Gastronomie / Pflegefachfrau / Mechatroniker",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "fromDate",
        label: "Học nghề từ ngày",
        germanHint: "Ausbildungsbeginn",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "toDate",
        label: "Đến ngày",
        germanHint: "Ausbildungsende",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Ausbildungsbetrieb"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: "Bitte um Ausstellung eines qualifizierten Ausbildungszeugnisses gemäß § 16 BBiG",
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `meine Berufsausbildung im Ausbildungsberuf ${valOrBlank(v, "profession", "Ausbildungsberuf")} in Ihrem Betrieb (Zeitraum: ${formatDateDe(v.fromDate)} bis ${formatDateDe(v.toDate)}) endet bzw. wurde beendet.`,
          "Hiermit bitte ich Sie gemäß § 16 Abs. 1 und Abs. 2 BBiG um die Ausstellung eines qualifizierten schriftlichen Ausbildungszeugnisses, das Angaben über Art, Dauer und Ziel der Berufsausbildung, die erworbenen beruflichen Fertigkeiten, Kenntnisse und Fähigkeiten sowie über Verhalten und Leistung enthält.",
          "Ich bitte um Zusendung des unterschriebenen Originals an meine oben genannte Anschrift. Für die gemeinsame Ausbildungszeit bedanke ich mich herzlich.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "yeu-cau-bang-luong",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Yêu cầu gửi bảng lương còn thiếu (Lohnabrechnung)",
    englishTitle: "Requesting missing payslips",
    germanTitle: "Anforderung fehlender Entgeltabrechnungen nach § 108 GewO",
    summary:
      "Thư nhắc công ty gửi bảng lương (Lohnabrechnung / Gehaltsabrechnung) còn thiếu — cần thiết để gia hạn thẻ cư trú, thuê nhà và quyết toán thuế.",
    seoTitle: "Mẫu thư yêu cầu gửi bảng lương còn thiếu tiếng Đức (Lohnabrechnung) – § 108 GewO",
    seoDescription:
      "Mẫu thư yêu cầu chủ lao động cấp bảng lương Lohnabrechnung còn thiếu theo § 108 GewO chuẩn DIN 5008.",
    keywords: [
      "Lohnabrechnung anfordern Muster",
      "yêu cầu bảng lương tiếng Đức",
      "§ 108 GewO",
    ],
    laws: ["§ 108 GewO"],
    sources: [
      {
        title: "§ 108 GewO – Abrechnung des Arbeitsentgelts",
        url: "https://www.gesetze-im-internet.de/gewo/__108.html",
        tier: "law",
      },
    ],
    relatedGuides: ["lohn"],
    vocab: [
      { term: "Lohnabrechnung", article: "die", meaning: "bảng lương hàng tháng" },
      { term: "Entgeltabrechnung", article: "die", meaning: "phiếu kê chi tiết tiền lương" },
      { term: "Lohnsteuerbescheinigung", article: "die", meaning: "giấy tổng kết thuế lương cuối năm" },
    ],
    sendingTips: [
      "Theo § 108 GewO, công ty có nghĩa vụ cấp bảng lương bằng văn bản (Textform – giấy hoặc PDF) cho mỗi kỳ trả lương. Hãy giữ đủ mọi bảng lương ít nhất vài năm để dùng khi gia hạn thẻ cư trú, thuê nhà và khai thuế.",
      "Lưu ý § 108 Abs. 2 GewO: nếu các khoản lương không thay đổi so với tháng trước, công ty không bắt buộc phải lập bảng lương mới mỗi tháng — trừ khi có thay đổi.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty / phòng kế toán lương",
        namePlaceholder: "Muster GmbH – Lohnbuchhaltung",
      }),
      {
        id: "missingMonths",
        label: "Các tháng bị thiếu bảng lương (tiếng Đức)",
        germanHint: "Fehlende Abrechnungsmonate",
        placeholder: "September 2026, Oktober 2026 und November 2026",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "purpose",
        label: "Bạn cần để làm gì (không bắt buộc, vd. für die Ausländerbehörde)",
        germanHint: "Verwendungszweck (optional)",
        placeholder: "für die Ausländerbehörde",
        type: "text",
        section: "details",
      },
      {
        id: "staffNo",
        label: "Mã nhân viên (không bắt buộc)",
        germanHint: "Personalnummer (optional)",
        placeholder: "P-1042",
        type: "text",
        section: "details",
      },
      {
        id: "deadline",
        label: "Mong nhận trước ngày",
        germanHint: "Frist (z. B. in 14 Tagen)",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const purpose = (v.purpose ?? "").trim();
      const staffNo = (v.staffNo ?? "").trim();
      const metaLines: { label: string; value: string }[] = [];
      if (staffNo) metaLines.push({ label: "Personalnummer", value: staffNo });
      metaLines.push({ label: "Datum", value: todayDe });
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Arbeitgeber"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: "Bitte um Zusendung fehlender Entgeltabrechnungen gemäß § 108 GewO",
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `für die folgenden Abrechnungsmonate habe ich bislang noch keine Entgeltabrechnung erhalten: ${valOrBlank(v, "missingMonths", "fehlende Monate")}.`,
          `Da ich die Abrechnungen ${purpose ? `${purpose} ` : "für meine Unterlagen (sowie ggf. für behördliche und steuerliche Zwecke) "}benötige, bitte ich Sie gemäß § 108 GewO um Zusendung der fehlenden Lohn- bzw. Gehaltsabrechnungen bis zum ${formatDateDe(v.deadline)} in Textform (per PDF/E-Mail oder per Post).`,
          "Vielen Dank im Voraus für Ihre schnelle Bearbeitung.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "xin-xac-nhan-ngay-phep",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Xin giấy xác nhận ngày phép khi nghỉ việc (Urlaubsbescheinigung)",
    englishTitle: "Requesting a leave certificate when leaving",
    germanTitle: "Bitte um Ausstellung einer Urlaubsbescheinigung nach § 6 Abs. 2 BUrlG",
    summary:
      "Thư yêu cầu công ty cũ cấp giấy xác nhận số ngày phép năm đã nghỉ để nộp cho công ty mới khi chuyển việc trong cùng năm dương lịch.",
    seoTitle: "Mẫu đơn xin Urlaubsbescheinigung tiếng Đức (§ 6 Abs. 2 BUrlG)",
    seoDescription:
      "Mẫu thư yêu cầu công ty cũ cấp giấy xác nhận số ngày phép năm đã nghỉ (Urlaubsbescheinigung) khi chuyển việc tại Đức.",
    keywords: [
      "Urlaubsbescheinigung anfordern Muster",
      "giấy xác nhận ngày phép Đức",
      "§ 6 BUrlG",
    ],
    laws: ["§ 6 Abs. 2 BUrlG"],
    sources: [
      {
        title: "§ 6 BUrlG – Ausschluss von Doppelansprüchen & Urlaubsbescheinigung",
        url: "https://www.gesetze-im-internet.de/burlg/__6.html",
        tier: "law",
      },
    ],
    relatedGuides: ["kuendigung"],
    vocab: [
      { term: "Urlaubsbescheinigung", article: "die", meaning: "giấy xác nhận số ngày phép đã nghỉ trong năm" },
      { term: "Resturlaub", article: "der", meaning: "số ngày phép còn dư" },
    ],
    sendingTips: [
      "Công ty mới có quyền từ chối duyệt phép năm của bạn cho đến khi nhận được Urlaubsbescheinigung từ công ty cũ trong cùng năm dương lịch.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty cũ",
        namePlaceholder: "Alte Firma GmbH – Personalabteilung",
      }),
      {
        id: "year",
        label: "Năm dương lịch cần xác nhận",
        germanHint: "Kalenderjahr",
        placeholder: "2026",
        type: "text",
        section: "details",
        defaultValue: "2026",
        required: true,
      },
      {
        id: "endDate",
        label: "Ngày kết thúc hợp đồng ở công ty cũ",
        germanHint: "Austrittsdatum",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "newAddress",
        label: "Địa chỉ mới (nếu bạn đã chuyển nhà, không bắt buộc)",
        germanHint: "Neue Anschrift (optional)",
        placeholder: "Neue Straße 8, 10115 Berlin",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const newAddr = (v.newAddress ?? "").trim();
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Ehemaliger Arbeitgeber"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Bitte um Ausstellung einer Urlaubsbescheinigung für ${valOrBlank(v, "year", "Jahr")}`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `mein Arbeitsverhältnis bei Ihnen endet bzw. endete am ${formatDateDe(v.endDate)}.`,
          `Zur Vorlage bei meinem neuen Arbeitgeber bitte ich Sie gemäß § 6 Abs. 2 BUrlG um die Ausstellung einer Urlaubsbescheinigung über den mir im laufenden Kalenderjahr ${valOrBlank(v, "year", "Jahr")} gewährten bzw. abgegoltenen Urlaub.`,
          `Bitte senden Sie mir die Bescheinigung zusammen mit meinen übrigen Arbeitspapieren an meine Anschrift${newAddr ? ` (neue Anschrift: ${newAddr})` : ""} zu. Vielen Dank im Voraus.`,
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "xin-nghi-viec",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Đơn xin nghỉ việc (Kündigung Arbeitsvertrag)",
    englishTitle: "Resigning from your job",
    germanTitle: "Ordentliche Kündigung des Arbeitsvertrags",
    summary:
      "Đơn người lao động chấm dứt hợp đồng lao động đúng thời hạn theo § 622 BGB, đồng thời đề nghị xác nhận bằng văn bản và cấp Arbeitszeugnis.",
    seoTitle: "Mẫu đơn xin nghỉ việc tiếng Đức (Kündigung Arbeitsvertrag) – §§ 622, 623 BGB",
    seoDescription:
      "Mẫu đơn xin nghỉ việc chuẩn DIN 5008 tại Đức kèm cảnh báo bắt buộc ký tay giấy gốc theo § 623 BGB.",
    keywords: [
      "Kündigung Arbeitsvertrag Muster",
      "mẫu đơn xin nghỉ việc tiếng Đức",
      "§ 622 BGB § 623 BGB",
    ],
    laws: ["§ 622 BGB", "§ 623 BGB", "§ 126 BGB", "§ 22 BBiG"],
    sources: [
      {
        title: "§ 623 BGB – Schriftform der Kündigung (bắt buộc giấy & chữ ký tay)",
        url: "https://www.gesetze-im-internet.de/bgb/__623.html",
        tier: "law",
      },
      {
        title: "§ 622 BGB – Kündigungsfristen bei Arbeitsverhältnissen",
        url: "https://www.gesetze-im-internet.de/bgb/__622.html",
        tier: "law",
      },
      {
        title: "§ 126 BGB – Schriftform",
        url: "https://www.gesetze-im-internet.de/bgb/__126.html",
        tier: "law",
      },
      {
        title: "§ 22 BBiG – Kündigung des Berufsausbildungsverhältnisses (học nghề)",
        url: "https://www.gesetze-im-internet.de/bbig_2005/__22.html",
        tier: "law",
      },
    ],
    relatedGuides: ["kuendigung"],
    vocab: [
      { term: "Kündigung", article: "die", meaning: "đơn chấm dứt hợp đồng / xin nghỉ việc" },
      { term: "Schriftform", article: "die", meaning: "hình thức văn bản giấy có chữ ký tay gốc" },
      { term: "Sperrzeit", article: "die", meaning: "thời gian bị tạm cắt trợ cấp thất nghiệp (12 tuần nếu tự ý nghỉ)" },
    ],
    requiresWetSignature: true,
    wetSignatureNote:
      "Theo § 623 BGB, đơn xin nghỉ việc BẮT BUỘC phải in ra giấy và ký tay mực tươi. Gửi qua Email, PDF, Fax hay WhatsApp đều VÔ HIỆU theo pháp luật Đức!",
    sendingTips: [
      "Kiểm tra thời hạn báo trước trong hợp đồng (mặc định luật định là 4 tuần tới ngày 15 hoặc cuối tháng theo § 622 BGB; trong thời gian thử việc Probezeit thường là 2 tuần).",
      "Lưu ý thẻ cư trú & trợ cấp thất nghiệp: nếu bạn đang ở diện thẻ gắn với chủ lao động (§ 18a/18b/16a) phải báo Ausländerbehörde; tự ý nghỉ việc không có lý do chính đáng có thể bị Agentur für Arbeit áp Sperrzeit 12 tuần.",
      "Đưa trực tiếp tại phòng nhân sự và nhờ ký xác nhận ngày nhận lên 1 bản copy của bạn, hoặc gửi Einwurf-Einschreiben.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty / phòng nhân sự",
        namePlaceholder: "Muster GmbH – Personalabteilung",
      }),
      {
        id: "staffNo",
        label: "Mã nhân viên (không bắt buộc)",
        germanHint: "Personalnummer (optional)",
        placeholder: "P-1042",
        type: "text",
        section: "details",
      },
      {
        id: "contractDate",
        label: "Ngày ký hợp đồng lao động (tuỳ chọn)",
        germanHint: "Arbeitsvertrag vom (optional)",
        type: "date",
        section: "details",
      },
      {
        id: "endDate",
        label: "Ngày làm việc cuối cùng dự kiến",
        germanHint: "Kündigung zum",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const cDate = (v.contractDate ?? "").trim();
      const staffNo = (v.staffNo ?? "").trim();
      const metaLines: { label: string; value: string }[] = [];
      if (staffNo) metaLines.push({ label: "Personalnummer", value: staffNo });
      metaLines.push({ label: "Datum", value: todayDe });
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Arbeitgeber"),
        metaLines,
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: "Ordentliche Kündigung meines Arbeitsvertrags",
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `hiermit kündige ich mein bestehendes Arbeitsverhältnis${cDate ? ` (Arbeitsvertrag vom ${formatDateDe(cDate)})` : ""} ordentlich und fristgerecht zum ${formatDateDe(v.endDate)}, hilfsweise zum nächstmöglichen Zeitpunkt.`,
          "Ich bitte Sie um eine schriftliche Bestätigung des Eingangs dieser Kündigung sowie des Beendigungsdatums. Zudem bitte ich zum Ende des Arbeitsverhältnisses um ein qualifiziertes Arbeitszeugnis sowie um eine Urlaubsbescheinigung für das laufende Kalenderjahr.",
          "Für die angenehme Zusammenarbeit und die gesammelten Erfahrungen bedanke ich mich herzlich und wünsche dem Unternehmen weiterhin viel Erfolg.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "xin-nghi-di-hen-co-quan",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Xin nghỉ để đi hẹn tại cơ quan nhà nước (Behördentermin)",
    englishTitle: "Asking for time off for an official appointment",
    germanTitle: "Antrag auf Freistellung für einen Behördentermin",
    summary:
      "Thư xin công ty / nơi học nghề cho nghỉ vài giờ hoặc 1 buổi để đi lịch hẹn bắt buộc không thể đổi giờ (Sở Ngoại kiều, Bürgeramt, Lãnh sự quán, toà án…).",
    seoTitle: "Mẫu đơn xin nghỉ đi hẹn cơ quan nhà nước Đức (Freistellung Behördentermin)",
    seoDescription:
      "Mẫu thư xin Freistellung đi lịch hẹn Ausländerbehörde / Bürgeramt trong giờ làm việc tại Đức theo § 616 BGB.",
    keywords: [
      "Freistellung Behördentermin Muster",
      "xin nghỉ đi Sở Ngoại kiều tiếng Đức",
      "§ 616 BGB",
    ],
    laws: ["§ 616 BGB"],
    sources: [
      {
        title: "§ 616 BGB – Vorübergehende Verhinderung",
        url: "https://www.gesetze-im-internet.de/bgb/__616.html",
        tier: "law",
      },
    ],
    relatedGuides: ["verlaengerung", "arbeitsrechte-grundlagen"],
    vocab: [
      { term: "Freistellung", article: "die", meaning: "sự cho phép tạm nghỉ khỏi ca làm việc" },
      { term: "Behördentermin", article: "der", meaning: "lịch hẹn tại cơ quan nhà nước" },
      { term: "Terminbestätigung", article: "die", meaning: "giấy xác nhận lịch hẹn" },
    ],
    sendingTips: [
      "Đính kèm bản in hoặc ảnh chụp thư/email xác nhận lịch hẹn (Terminbestätigung) từ cơ quan nhà nước.",
      "Thời gian vắng mặt có được trả lương hay không tùy vào hợp đồng lao động, thỏa ước tập thể (Tarifvertrag) và § 616 BGB — nếu chưa rõ hãy hỏi phòng nhân sự hoặc hội đồng công nhân (Betriebsrat).",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty / quản lý",
        namePlaceholder: "Muster GmbH",
      }),
      {
        id: "authorityName",
        label: "Tên cơ quan có lịch hẹn (tiếng Đức)",
        germanHint: "Behörde (z. B. Ausländerbehörde / Bürgeramt)",
        placeholder: "Ausländerbehörde Berlin",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "appointmentDate",
        label: "Ngày hẹn",
        germanHint: "Datum des Termins",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "appointmentTime",
        label: "Giờ hẹn (vd. 09:30)",
        germanHint: "Uhrzeit des Termins",
        placeholder: "09:30",
        type: "text",
        section: "details",
      },
      {
        id: "timeWindow",
        label: "Khung giờ cần xin vắng mặt (bao gồm cả đi lại)",
        germanHint: "Abwesenheit (von – bis)",
        placeholder: "08:30 bis ca. 11:30 Uhr",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "purpose",
        label: "Lý do hẹn (tiếng Đức, không bắt buộc, vd. Verlängerung meines Aufenthaltstitels)",
        germanHint: "Anlass (optional)",
        placeholder: "Verlängerung meines Aufenthaltstitels",
        type: "text",
        section: "details",
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const apptTime = (v.appointmentTime ?? "").trim();
      const purpose = (v.purpose ?? "").trim();
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Arbeitgeber"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Antrag auf Freistellung für einen Behördentermin am ${formatDateDe(v.appointmentDate)}`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `am ${formatDateDe(v.appointmentDate)}${apptTime ? ` um ${apptTime} Uhr` : ""} habe ich einen verbindlichen persönlichen Termin bei der ${valOrBlank(v, "authorityName", "Behörde")}, der leider nicht außerhalb meiner regulären Arbeitszeit wahrgenommen werden kann.${purpose ? ` Anlass des Termins: ${purpose}.` : ""}`,
          `Hiermit bitte ich Sie um Freistellung am ${formatDateDe(v.appointmentDate)} im Zeitraum von ${valOrBlank(v, "timeWindow", "Uhrzeit")} (inklusive An- und Abreise). Eine Kopie der Terminbestätigung lege ich Ihnen gern vor.`,
          "Bitte teilen Sie mir mit, ob Sie damit einverstanden sind und wie die Abwesenheit erfasst werden soll. Vielen Dank für Ihr Verständnis.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
        attachments: ["Kopie der Terminbestätigung"],
      };
    },
  },
  {
    id: "bao-nghi-cham-con-elternzeit",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Báo nghỉ chăm con (Elternzeit verlangen)",
    englishTitle: "Taking parental leave (Elternzeit)",
    germanTitle: "Anmeldung der Elternzeit gemäß § 16 BEEG",
    summary:
      "Đơn đăng ký thời gian nghỉ chăm con (Elternzeit) gửi công ty trước ít nhất 7 tuần theo §§ 15–16 BEEG để được hưởng quyền bảo vệ chống sa thải (Kündigungsschutz).",
    seoTitle: "Mẫu đơn xin nghỉ chăm con tiếng Đức (Antrag Elternzeit) – § 16 BEEG",
    seoDescription:
      "Mẫu đơn đăng ký Elternzeit chuẩn DIN 5008 theo §§ 15–16 BEEG tại Đức. Lưu ý mốc báo trước 7 tuần, cam kết 2 năm đầu và quy định Schriftform/Textform từ 01.05.2025.",
    keywords: [
      "Elternzeit Antrag Muster",
      "mẫu đơn nghỉ chăm con Đức Elternzeit",
      "§ 16 BEEG",
    ],
    laws: ["§ 15 BEEG", "§ 16 BEEG", "§ 18 BEEG", "§ 28 BEEG"],
    sources: [
      {
        title: "§ 16 BEEG – Inanspruchnahme der Elternzeit",
        url: "https://www.gesetze-im-internet.de/beeg/__16.html",
        tier: "law",
      },
      {
        title: "§ 15 BEEG – Anspruch auf Elternzeit",
        url: "https://www.gesetze-im-internet.de/beeg/__15.html",
        tier: "law",
      },
      {
        title: "§ 18 BEEG – Kündigungsschutz",
        url: "https://www.gesetze-im-internet.de/beeg/__18.html",
        tier: "law",
      },
      {
        title: "§ 28 BEEG – Übergangsvorschrift (Schriftform cho con sinh trước 01.05.2025)",
        url: "https://www.gesetze-im-internet.de/beeg/__28.html",
        tier: "law",
      },
    ],
    relatedGuides: ["mutterschutz", "kindergeld"],
    vocab: [
      { term: "Elternzeit", article: "die", meaning: "thời gian nghỉ không lương chăm con (tối đa 3 năm)" },
      { term: "Elterngeld", article: "das", meaning: "tiền trợ cấp cha mẹ trong thời gian chăm con" },
      { term: "Kündigungsschutz", article: "der", meaning: "quyền được bảo vệ không bị sa thải" },
    ],
    requiresWetSignature: true,
    wetSignatureNote:
      "Con sinh TRƯỚC 01.05.2025 (§ 28 BEEG): BẮT BUỘC nộp bản giấy có chữ ký tay gốc (email/fax vô hiệu và mất quyền chống sa thải). Con sinh TỪ 01.05.2025: email (Textform) đã hợp lệ, nhưng thư giấy ký tay nộp lấy biên nhận vẫn là cách an toàn nhất.",
    sendingTips: [
      "Thời hạn báo trước (§ 16 BEEG): chậm nhất 7 tuần trước ngày nghỉ nếu nghỉ trước sinh nhật 3 tuổi của con; 13 tuần nếu nghỉ khi con từ 3 đến 8 tuổi.",
      "Nếu bắt đầu nghỉ trước sinh nhật 3 tuổi của con, mẫu tự động chèn câu cam kết ràng buộc 2 năm đầu (Bindungszeitraum theo § 16 Abs. 1 Satz 2 BEEG) — câu này bắt buộc và muốn đổi sau này cần công ty đồng ý.",
      "Quyền chống sa thải (Kündigungsschutz theo § 18 BEEG) bắt đầu khi bạn gửi đơn, nhưng sớm nhất là 8 tuần trước ngày nghỉ (14 tuần nếu nghỉ sau khi con 3 tuổi) — đừng nộp sớm hơn mốc này nếu sợ rủi ro.",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty / phòng nhân sự",
        namePlaceholder: "Muster GmbH – Personalabteilung",
      }),
      {
        id: "childName",
        label: "Tên con (nếu con đã sinh; để trống nếu chưa sinh)",
        germanHint: "Name des Kindes (optional)",
        placeholder: "Nguyễn Minh Khôi",
        type: "text",
        section: "details",
      },
      {
        id: "childDob",
        label: "Ngày sinh (hoặc ngày dự sinh) của con",
        germanHint: "Geburtsdatum / voraussichtlicher Entbindungstermin",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "fromDate",
        label: "Bắt đầu nghỉ Elternzeit từ ngày",
        germanHint: "Beginn der Elternzeit",
        type: "date",
        section: "details",
        required: true,
      },
      {
        id: "toDate",
        label: "Kết thúc Elternzeit đến hết ngày",
        germanHint: "Ende der Elternzeit",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const childName = (v.childName ?? "").trim();
      const before3 = isBeforeThirdBirthday(v.childDob, v.fromDate);
      const bodyParagraphs = [
        `hiermit verlange ich fristgerecht Elternzeit gemäß §§ 15, 16 BEEG für mein Kind, geboren bzw. voraussichtlich geboren am ${formatDateDe(v.childDob)}, für den Zeitraum vom ${formatDateDe(v.fromDate)} bis einschließlich ${formatDateDe(v.toDate)}.${childName ? `\nName des Kindes: ${childName}` : ""}`,
      ];
      if (before3) {
        bodyParagraphs.push(
          "Innerhalb von zwei Jahren ab Beginn der Elternzeit nehme ich Elternzeit ausschließlich in dem oben genannten Zeitraum (§ 16 Abs. 1 Satz 2 BEEG).",
        );
      }
      bodyParagraphs.push(
        "Ich bitte Sie um eine schriftliche Bestätigung meiner Elternzeit unter Angabe des genauen Zeitraums. Eine Kopie der Geburtsurkunde reiche ich – sofern noch nicht vorliegend – unverzüglich nach.",
      );
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Arbeitgeber"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: "Anmeldung der Elternzeit gemäß §§ 15, 16 BEEG",
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs,
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
  {
    id: "nho-chu-dien-erklaerung",
    category: "viec-lam-hoc-nghe",
    format: "email",
    title: "Nhờ công ty điền „Erklärung zum Beschäftigungsverhältnis“",
    englishTitle: "Asking the employer to fill in the employment declaration",
    germanTitle: "Bitte um Ausfüllung der „Erklärung zum Beschäftigungsverhältnis“",
    summary:
      "Email lịch sự nhờ bộ phận nhân sự điền và ký mẫu đơn bắt buộc „Erklärung zum Beschäftigungsverhältnis“ để nộp cho Sở Ngoại kiều / Sở Lao động (BA) khi đổi việc hoặc xin thẻ lao động.",
    seoTitle: "Mẫu email nhờ công ty điền Erklärung zum Beschäftigungsverhältnis (Ausländerbehörde)",
    seoDescription:
      "Mẫu email tiếng Đức chuẩn gửi HR nhờ điền & ký biểu mẫu Erklärung zum Beschäftigungsverhältnis cho hồ sơ thẻ cư trú § 18a/18b/16a AufenthG.",
    keywords: [
      "Erklärung zum Beschäftigungsverhältnis Muster E-Mail",
      "nhờ công ty điền giấy Sở Ngoại kiều",
      "§ 18 AufenthG",
    ],
    laws: ["§ 18 AufenthG", "§ 39 Abs. 4 AufenthG"],
    sources: [
      {
        title: "Bundesagentur für Arbeit – Mẫu PDF „Erklärung zum Beschäftigungsverhältnis“",
        url: "https://www.arbeitsagentur.de/datei/erklaerung-zum-beschaeftigungsverhaeltnis_ba047549.pdf",
        tier: "official",
      },
      {
        title: "§ 39 AufenthG – Zustimmung zur Beschäftigung (nghĩa vụ cung cấp thông tin của chủ)",
        url: "https://www.gesetze-im-internet.de/aufenthg_2004/__39.html",
        tier: "law",
      },
      {
        title: "Faire Integration – Tư vấn miễn phí về quyền lao động tại Đức",
        url: "https://www.faire-integration.de/",
        tier: "trusted",
      },
    ],
    relatedGuides: ["aufenthaltszweck-wechsel", "verlaengerung"],
    vocab: [
      { term: "Beschäftigungsverhältnis", article: "das", meaning: "quan hệ lao động / việc làm" },
      { term: "Arbeitgebererklärung", article: "die", meaning: "tờ khai xác nhận của chủ lao động" },
      { term: "Zustimmung der Bundesagentur für Arbeit", article: "die", meaning: "sự chấp thuận của Sở Lao động Liên bang" },
    ],
    sendingTips: [
      "Email đã đính kèm sẵn link tải PDF chính thức của Bundesagentur für Arbeit để HR tải và điền nhanh. Xin sớm trước khi thẻ hết hạn để kịp nộp đơn gia hạn.",
      "Khi gia hạn thẻ hoặc đổi chỗ làm, Sở Ngoại kiều thường yêu cầu thêm bảng lương (2 tháng đầu và 2 tháng gần nhất). Khai sai trên mẫu này là vi phạm pháp luật.",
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
        id: "recipientName",
        label: "Tên người phụ trách nhân sự / quản lý",
        germanHint: "Ansprechperson / Personalabteilung",
        placeholder: "Frau Weber / Personalabteilung",
        type: "text",
        section: "recipient",
        required: true,
      },
      {
        id: "recipientEmail",
        label: "Email phòng nhân sự (tuỳ chọn)",
        germanHint: "E-Mail-Adresse",
        placeholder: "hr@firma.de",
        type: "text",
        section: "recipient",
      },
      {
        id: "purpose",
        label: "Mục đích nộp hồ sơ (tiếng Đức)",
        germanHint: "z. B. Verlängerung meiner Aufenthaltserlaubnis / Arbeitgeberwechsel",
        placeholder: "Beantragung meiner Aufenthaltserlaubnis nach § 18a AufenthG",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "neededBy",
        label: "Ngày cần nhận lại mẫu đơn",
        germanHint: "Benötigt bis",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v) => {
      const name = valOrBlank(v, "senderName", "Vor- und Nachname");
      const salutation = buildSalutation(v.recipientName);
      return {
        kind: "email",
        toEmail: (v.recipientEmail ?? "").trim() || undefined,
        subject: `Bitte um Ausfüllung des Formulars „Erklärung zum Beschäftigungsverhältnis“ – ${name}`,
        salutation,
        bodyParagraphs: [
          `für die ${valOrBlank(v, "purpose", "Verlängerung / Beantragung meines Aufenthaltstitels")} verlangt die zuständige Ausländerbehörde das amtliche Formular „Erklärung zum Beschäftigungsverhältnis“ der Bundesagentur für Arbeit, das vom Arbeitgeber auszufüllen und zu unterschreiben ist.`,
          `Ich wäre Ihnen sehr dankbar, wenn Sie die Angaben zum Arbeitsverhältnis eintragen, das Dokument unterschreiben (gerne mit Firmenstempel) und mir bis zum ${formatDateDe(v.neededBy)} als PDF oder im Original zukommen lassen könnten. Sie finden das aktuelle Formular auch direkt hier:\nhttps://www.arbeitsagentur.de/datei/erklaerung-zum-beschaeftigungsverhaeltnis_ba047549.pdf`,
          "Sollten Sie Rückfragen zu einzelnen Punkten haben, stehe ich Ihnen jederzeit gerne zur Verfügung. Herzlichen Dank für Ihre Unterstützung!",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureLines: [name],
      };
    },
  },
  {
    id: "doi-luong-cham-tra",
    category: "viec-lam-hoc-nghe",
    format: "din5008",
    title: "Yêu cầu thanh toán tiền lương còn nợ (Lohnforderung)",
    englishTitle: "Claiming unpaid wages",
    germanTitle: "Aufforderung zur Zahlung ausstehenden Arbeitsentgelts",
    summary:
      "Thư nhắc thanh toán chính thức bằng văn bản khi công ty chậm trả lương hoặc trả thiếu lương, giúp giữ thời hiệu khiếu nại (Ausschlussfrist) trong hợp đồng lao động.",
    seoTitle: "Mẫu thư đòi lương chưa trả tiếng Đức (Lohn einfordern / Mahnung) – DIN 5008",
    seoDescription:
      "Mẫu thư yêu cầu công ty thanh toán tiền lương chậm trả / thiếu lương chuẩn DIN 5008 tại Đức, bảo vệ quyền lợi trước Ausschlussfrist.",
    keywords: [
      "ausstehenden Lohn einfordern Muster",
      "đòi lương chậm trả ở Đức",
      "Ausschlussfrist Arbeitsvertrag",
      "§ 614 BGB",
    ],
    laws: ["§ 614 BGB", "§ 286 Abs. 2 Nr. 1 BGB", "§ 3 MiLoG", "§ 17 BBiG"],
    sources: [
      {
        title: "§ 614 BGB – Fälligkeit der Vergütung",
        url: "https://www.gesetze-im-internet.de/bgb/__614.html",
        tier: "law",
      },
      {
        title: "§ 286 BGB – Verzug des Schuldners",
        url: "https://www.gesetze-im-internet.de/bgb/__286.html",
        tier: "law",
      },
      {
        title: "§ 3 MiLoG – Unabdingbarkeit des Mindestlohns",
        url: "https://www.gesetze-im-internet.de/milog/__3.html",
        tier: "law",
      },
      {
        title: "Fünfte Mindestlohnanpassungsverordnung – 13,90 €/giờ từ 01.01.2026",
        url: "https://www.gesetze-im-internet.de/milov5/BJNR10C0A0025.html",
        tier: "law",
      },
      {
        title: "§ 22 MiLoG & § 17 BBiG – Lương tối thiểu học nghề (Azubi)",
        url: "https://www.gesetze-im-internet.de/bbig_2005/__17.html",
        tier: "law",
      },
      {
        title: "Faire Integration – Tư vấn miễn phí về lao động và tiền lương",
        url: "https://www.faire-integration.de/",
        tier: "trusted",
      },
    ],
    relatedGuides: ["lohn", "arbeitsrechte-grundlagen"],
    vocab: [
      { term: "Arbeitsentgelt", article: "das", meaning: "tiền công / tiền lương lao động" },
      { term: "Zahlungsverzug", article: "der", meaning: "tình trạng chậm thanh toán" },
      { term: "Ausschlussfrist", article: "die", meaning: "thời hiệu mất quyền đòi nợ trong hợp đồng (thường 3 tháng!)" },
    ],
    sendingTips: [
      "RẤT QUAN TRỌNG: Nhiều hợp đồng lao động và Tarifvertrag có „Ausschlussfrist“ 1 hoặc 2 bước (thường phải đòi bằng văn bản trong 3 tháng; nếu bị từ chối phải kiện trong hạn bước 2). Riêng phần lương tối thiểu 2026 (13,90 €/giờ) KHÔNG bị mất vì Ausschlussfrist (§ 3 MiLoG). Người học nghề (Azubi) áp dụng mức lương học nghề tối thiểu theo § 17 BBiG.",
      "Không đòi khoản phí phạt cố định 40 € (Verzugspauschale không áp dụng cho người lao động). Gửi bản ký tay bằng Einwurf-Einschreiben hoặc nộp trực tiếp xin ký nhận, kèm thêm 1 bản email.",
      "Nếu quá hạn công ty vẫn không trả, liên hệ ngay Faire Integration (miễn phí nhiều thứ tiếng), công đoàn (Gewerkschaft) hoặc trực tiếp nộp đơn kiện (kể cả khai bằng lời nói tại Rechtsantragstelle) ở Tòa án Lao động (Arbeitsgericht).",
    ],
    fields: [
      ...standardSenderFields(),
      ...standardRecipientFields({
        nameLabel: "Tên công ty sử dụng lao động",
        namePlaceholder: "Muster GmbH",
      }),
      {
        id: "period",
        label: "Kỳ lương bị chậm / trả thiếu (tiếng Đức)",
        germanHint: "Abrechnungsmonat(e)",
        placeholder: "Oktober 2026 und November 2026",
        type: "text",
        section: "details",
        required: true,
      },
      {
        id: "amount",
        label: "Số tiền còn thiếu trước thuế (không bắt buộc nếu chưa biết chính xác)",
        germanHint: "Offener Betrag brutto (optional)",
        placeholder: "2.200,00 EUR brutto",
        type: "text",
        section: "details",
      },
      {
        id: "paymentDeadline",
        label: "Hạn cuối thanh toán (thường 7–14 ngày kể từ ngày gửi)",
        germanHint: "Zahlungsfrist",
        type: "date",
        section: "details",
        required: true,
      },
    ],
    render: (v, todayDe) => {
      const sender = buildSenderBlock(v);
      const amount = (v.amount ?? "").trim();
      return {
        kind: "din5008",
        senderName: sender.senderName,
        senderLines: sender.senderLines,
        returnAddressLine: sender.returnAddressLine,
        recipientLines: buildRecipientLines(v, "Arbeitgeber"),
        metaLines: [{ label: "Datum", value: todayDe }],
        cityDateLine: `${sender.city}, ${todayDe}`,
        subject: `Aufforderung zur Zahlung des ausstehenden Arbeitsentgelts (${valOrBlank(v, "period", "Zeitraum")})`,
        salutation: buildSalutation(v.recipientContact),
        bodyParagraphs: [
          `mein Lohn für den Zeitraum ${valOrBlank(v, "period", "Abrechnungszeitraum")} ist bis heute nicht oder nur teilweise auf meinem Konto eingegangen.${amount ? ` Offen ist ein Betrag von ${amount}.` : ""}`,
          `Hiermit mache ich diesen Lohnanspruch ausdrücklich – auch zur Wahrung etwaiger Ausschlussfristen – schriftlich geltend und fordere Sie auf, den ausstehenden Betrag sowie die dazugehörige Lohnabrechnung bis spätestens zum ${formatDateDe(v.paymentDeadline)} auf meine Ihnen bekannte Bankverbindung zu überweisen.`,
          "Sollte bis zum genannten Datum kein Zahlungseingang erfolgen, behalte ich mir vor, meine Ansprüche unter Hinzuziehung rechtlicher Unterstützung bzw. gerichtlich durchzusetzen.",
        ],
        closing: "Mit freundlichen Grüßen",
        signatureName: sender.senderName,
      };
    },
  },
];
