import type { LetterTemplateDefinition } from "./types";

export const FORM_GUIDE_TEMPLATES: LetterTemplateDefinition[] = [
  {
    id: "to-khai-anmeldung",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền tờ khai đăng ký nơi ở (Anmeldung)",
    germanTitle: "Anmeldung einer Wohnung & Wohnungsgeberbestätigung",
    summary:
      "Giải thích chi tiết từng ô tiếng Đức trên tờ khai Anmeldung tại Bürgeramt/Einwohnermeldeamt và tờ giấy Wohnungsgeberbestätigung để không bị trả hồ sơ.",
    seoTitle: "Cách điền tờ khai Anmeldung tại Đức từng ô tiếng Đức–Việt (§ 17 BMG)",
    seoDescription:
      "Hướng dẫn điền tờ khai đăng ký hộ khẩu Đức (Anmeldeformular) chi tiết từng mục: Hauptwohnung, Familienstand, Religion và Wohnungsgeberbestätigung.",
    keywords: [
      "cách điền tờ khai Anmeldung Đức",
      "Anmeldeformular tiếng Việt",
      "Wohnungsgeberbestätigung",
      "§ 17 BMG",
    ],
    laws: ["§ 17 BMG", "§ 19 BMG"],
    sources: [
      {
        title: "§ 17 BMG – Anmeldung, Abmeldung",
        url: "https://www.gesetze-im-internet.de/bmg/__17.html",
        tier: "law",
      },
      {
        title: "§ 19 BMG – Mitwirkung des Wohnungsgebers",
        url: "https://www.gesetze-im-internet.de/bmg/__19.html",
        tier: "law",
      },
    ],
    relatedGuides: ["anmeldung"],
    vocab: [
      { term: "Hauptwohnung", article: "die", meaning: "nơi cư trú chính" },
      { term: "Familienstand", article: "der", meaning: "tình trạng hôn nhân" },
      { term: "Religionszugehörigkeit", article: "die", meaning: "tôn giáo (ảnh hưởng thuế nhà thờ Kirchensteuer)" },
      { term: "Meldebestätigung", article: "die", meaning: "giấy xác nhận đã đăng ký hộ khẩu" },
    ],
    sendingTips: [
      "Mang bản in đã điền sẵn (hoặc điền tại quầy tuỳ thành phố) cùng hộ chiếu gốc và tờ Wohnungsgeberbestätigung có chữ ký chủ nhà.",
      "Giữ thật kỹ tờ Meldebestätigung màu trắng được cấp sau buổi hẹn — bạn sẽ dùng bản photo của nó để mở ngân hàng, làm thẻ cư trú và nhận mã số thuế Steuer-ID.",
    ],
    formGuide: {
      authority: "Bürgeramt / Einwohnermeldeamt (Uỷ ban quận hoặc thành phố nơi bạn sống)",
      whenToSubmit: "Trong vòng 14 ngày (2 tuần) kể từ ngày dọn vào ở theo § 17 Abs. 1 BMG.",
      whoSubmits: "Mọi người mới sang Đức hoặc chuyển sang địa chỉ mới trong nước Đức.",
      requiredDocs: [
        "Hộ chiếu gốc (Reisepass) + Visa / Thẻ cư trú (nếu có)",
        "Giấy xác nhận của chủ nhà (Wohnungsgeberbestätigung theo § 19 BMG)",
        "Tờ khai Anmeldeformular (tải trên web của thành phố hoặc lấy tại Bürgeramt)",
        "Giấy đăng ký kết hôn / khai sinh của con dịch công chứng (nếu đăng ký cho cả gia đình)",
      ],
      sections: [
        {
          title: "1. Thông tin căn hộ mới (Angaben zur neuen Wohnung)",
          fields: [
            {
              germanTerm: "Tag des Einzugs",
              viMeaning: "Ngày dọn vào ở",
              instruction: "Ghi khớp chính xác với ngày trên tờ Wohnungsgeberbestätigung của chủ nhà.",
              sample: "01.12.2026",
            },
            {
              germanTerm: "Postleitzahl, Gemeinde, Straße, Hausnummer, Stockwerk",
              viMeaning: "Mã bưu chính, thành phố, tên đường, số nhà, tầng",
              instruction: "Điền đầy đủ cả số tầng hoặc tên người đứng chuông cửa (c/o nếu ở WG).",
              sample: "10115 Berlin, Musterstraße 12, 3. OG links",
            },
            {
              germanTerm: "Alleinige Wohnung / Hauptwohnung / Nebenwohnung",
              viMeaning: "Nhà duy nhất / Nhà chính / Nhà phụ",
              instruction: "Nếu chỉ ở 1 địa chỉ tại Đức, đánh dấu „Alleinige Wohnung“.",
              sample: "[x] Alleinige Wohnung",
            },
          ],
        },
        {
          title: "2. Thông tin cá nhân (Angaben zur Person)",
          fields: [
            {
              germanTerm: "Familienname / Vorname(n)",
              viMeaning: "Họ / Tên đệm và Tên",
              instruction: "Viết KHÔNG DẤU đúng 100% theo dòng MRZ cuối trang hộ chiếu (Familienname = Họ, Vornamen = Tên đệm + Tên).",
              sample: "NGUYEN / VAN AN",
            },
            {
              germanTerm: "Geburtsdatum / Geburtsort",
              viMeaning: "Ngày sinh / Nơi sinh",
              instruction: "Ghi theo định dạng Đức DD.MM.YYYY và tên tỉnh/thành phố nơi sinh như trên hộ chiếu.",
              sample: "15.05.2000 · Hanoi, Vietnam",
            },
            {
              germanTerm: "Familienstand",
              viMeaning: "Tình trạng hôn nhân",
              instruction: "ledig (độc thân), verheiratet (đã kết hôn), geschieden (ly hôn), verwitwet (goá).",
              sample: "ledig",
            },
            {
              germanTerm: "Religionszugehörigkeit",
              viMeaning: "Tôn giáo",
              instruction: "Chỉ điền nếu bạn thuộc Giáo hội Công giáo (rk) hoặc Tin Lành (ev) đóng thuế nhà thờ tại Đức; nếu không thuộc nhóm nộp Kirchensteuer hoặc không theo tôn giáo thì gạch ngang / chọn „keine“ / „--“.",
              sample: "-- (keine)",
            },
          ],
        },
        {
          title: "3. Địa chỉ cũ & Chữ ký (Bisherige Wohnung & Unterschrift)",
          fields: [
            {
              germanTerm: "Zuzug aus dem Ausland (Staat)",
              viMeaning: "Chuyển từ nước ngoài sang (quốc gia)",
              instruction: "Nếu mới từ Việt Nam sang Đức lần đầu, ghi „Vietnam“ và bỏ trống phần địa chỉ cũ trong nước Đức.",
              sample: "Vietnam",
            },
            {
              germanTerm: "Datum, Unterschrift",
              viMeaning: "Ngày ký và chữ ký",
              instruction: "Ký tay ở cuối trang. Nếu chồng/vợ hoặc con trên 16 tuổi cùng đăng ký, mỗi người ký vào dòng tương ứng.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Nhầm hợp đồng thuê nhà (Mietvertrag) với tờ Wohnungsgeberbestätigung — Bürgeramt bắt buộc phải có tờ xác nhận riêng có chữ ký chủ nhà.",
        "Điền sai mục tôn giáo dẫn đến bị tự động trừ 8–9% thuế nhà thờ (Kirchensteuer) vào lương hàng tháng.",
        "Viết ngược Họ (Familienname) và Tên (Vorname) khiến giấy tờ ngân hàng và thẻ cư trú sau này bị lệch tên.",
      ],
    },
  },
  {
    id: "to-khai-gia-han-cu-tru",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền đơn xin cấp / gia hạn giấy phép cư trú",
    germanTitle: "Antrag auf Erteilung oder Verlängerung eines Aufenthaltstitels",
    summary:
      "Giải thích từng mục tiếng Đức trên mẫu đơn xin cấp lần đầu hoặc gia hạn thẻ cư trú (eAT) tại Ausländerbehörde: diện cư trú, thu nhập, bảo hiểm và khai báo tiền án.",
    seoTitle: "Hướng dẫn điền đơn gia hạn thẻ cư trú Đức (Aufenthaltstitel) từng ô tiếng Việt",
    seoDescription:
      "Giải thích chi tiết mẫu đơn Antrag auf Erteilung/Verlängerung eines Aufenthaltstitels tại Ausländerbehörde cho du học sinh, học nghề và người đi làm.",
    keywords: [
      "điền đơn gia hạn thẻ cư trú Đức",
      "Antrag auf Erteilung eines Aufenthaltstitels tiếng Việt",
      "Ausländerbehörde Formular",
    ],
    laws: ["§ 81 AufenthG", "§ 82 AufenthG"],
    sources: [
      {
        title: "§ 81 AufenthG – Beantragung des Aufenthaltstitels",
        url: "https://www.gesetze-im-internet.de/aufenthg_2004/__81.html",
        tier: "law",
      },
    ],
    relatedGuides: ["verlaengerung", "niederlassungserlaubnis"],
    vocab: [
      { term: "Erteilung", article: "die", meaning: "cấp mới lần đầu" },
      { term: "Verlängerung", article: "die", meaning: "gia hạn" },
      { term: "Lebensunterhalt", article: "der", meaning: "chi phí sinh hoạt / kế sinh nhai" },
      { term: "Vorstrafen", article: "die", meaning: "tiền án (số nhiều)" },
    ],
    sendingTips: [
      "Tải đúng mẫu đơn của thành phố/huyện (Kreis) nơi bạn đăng ký hộ khẩu vì mỗi Sở Ngoại kiều có bố cục biểu mẫu hơi khác nhau nhưng các trường thông tin cốt lõi giống hệt nhau.",
      "Khai trung thực tuyệt đối mọi mục (đặc biệt mục tiền án, xuất nhập cảnh và bảo hiểm y tế) — khai sai là căn cứ từ chối hoặc thu hồi thẻ theo § 55/§ 95 AufenthG.",
    ],
    formGuide: {
      authority: "Ausländerbehörde (Sở Ngoại kiều tại thành phố / quận nơi bạn đăng ký Anmeldung)",
      whenToSubmit: "Nên nộp 8–12 tuần trước khi visa hoặc thẻ cư trú hiện tại hết hạn.",
      whoSubmits: "Công dân ngoài EU/EEA cần chuyển từ visa D sang thẻ cư trú (eAT) hoặc gia hạn thẻ sắp hết hạn.",
      requiredDocs: [
        "Hộ chiếu gốc + ảnh sinh trắc học (biometrisches Passfoto, chuẩn 35×45 mm)",
        "Tờ đơn Antrag đã điền đầy đủ và ký tay",
        "Giấy xác nhận học tập / hợp đồng học nghề / hợp đồng lao động + bảng lương 3 tháng gần nhất",
        "Hợp đồng thuê nhà + Meldebestätigung + giấy xác nhận bảo hiểm y tế (Mitgliedsbescheinigung)",
      ],
      sections: [
        {
          title: "1. Loại đơn & Thông tin hộ chiếu (Antragsart & Passdaten)",
          fields: [
            {
              germanTerm: "Ich beantrage: Erteilung / Verlängerung / Niederlassungserlaubnis",
              viMeaning: "Loại yêu cầu: Cấp mới / Gia hạn / Định cư vĩnh viễn",
              instruction: "Từ Visa D sang thẻ eAT lần đầu chọn „Erteilung“; thẻ eAT cũ sắp hết hạn chọn „Verlängerung“.",
              sample: "[x] Verlängerung einer Aufenthaltserlaubnis",
            },
            {
              germanTerm: "Passnummer / ausgestellt am / gültig bis / ausstellende Behörde",
              viMeaning: "Số hộ chiếu / ngày cấp / ngày hết hạn / cơ quan cấp",
              instruction: "Xem trang nhân thân hộ chiếu. Cơ quan cấp thường là „Immigration Department“ hoặc „Botschaft der SR Vietnam in Berlin“.",
            },
            {
              germanTerm: "Tag der ersten Einreise in das Bundesgebiet",
              viMeaning: "Ngày nhập cảnh đầu tiên vào Đức",
              instruction: "Xem dấu nhập cảnh đầu tiên trên hộ chiếu.",
            },
          ],
        },
        {
          title: "2. Mục đích cư trú & Tài chính (Aufenthaltszweck & Lebensunterhalt)",
          fields: [
            {
              germanTerm: "Zweck des Aufenthalts",
              viMeaning: "Mục đích cư trú",
              instruction: "Ghi rõ: Studium (§ 16b), Berufsausbildung (§ 16a), Erwerbstätigkeit (§ 18a/18b), Familiennachzug…",
              sample: "Berufsausbildung (§ 16a AufenthG)",
            },
            {
              germanTerm: "Wovon bestreiten Sie Ihren Lebensunterhalt?",
              viMeaning: "Bạn trang trải chi phí sinh hoạt bằng nguồn nào?",
              instruction: "Ghi nguồn thu thật: Ausbildungsvergütung (lương học nghề), Arbeitseinkommen (lương đi làm), Sperrkonto (tài khoản phong toả), Verpflichtungserklärung (giấy bảo lãnh) hoặc BAB/BAföG.",
              sample: "Ausbildungsvergütung (1.250 € brutto/Monat)",
            },
            {
              germanTerm: "Krankenversicherung",
              viMeaning: "Bảo hiểm y tế",
              instruction: "Ghi tên hãng bảo hiểm (AOK, TK, Barmer, DAK…) và đánh dấu gesetzlich (công) hoặc privat (tư).",
              sample: "Techniker Krankenkasse (gesetzlich)",
            },
          ],
        },
        {
          title: "3. Khai báo an ninh & Chữ ký",
          fields: [
            {
              germanTerm: "Wurden Sie wegen einer Straftat verurteilt? / Ermittlungsverfahren?",
              viMeaning: "Bạn từng bị kết án hình sự hoặc đang bị điều tra không?",
              instruction: "Nếu không có, đánh dấu „Nein“. Nếu có vụ việc đang mở, bắt buộc khai trung thực và tham vấn luật sư.",
              sample: "[x] Nein",
            },
            {
              germanTerm: "Beantragte Gültigkeitsdauer",
              viMeaning: "Thời hạn thẻ mong muốn",
              instruction: "Ghi theo thời hạn hợp đồng học nghề/làm việc hoặc ghi „maximal möglich“ (tối đa theo quy định).",
              sample: "2 Jahre / bis Ausbildungsende",
            },
          ],
        },
      ],
      commonMistakes: [
        "Quên gia hạn hộ chiếu khi hộ chiếu còn dưới 6 tháng — thẻ cư trú chỉ được cấp tối đa đến ngày hết hạn hộ chiếu.",
        "Nộp thiếu xác nhận bảo hiểm y tế mới nhất (chỉ mang thẻ nhựa eGK đôi khi không đủ, nên tải file Mitgliedsbescheinigung trên app Krankenkasse).",
      ],
    },
  },
  {
    id: "to-khai-kindergeld",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền tờ khai xin tiền con (Kindergeld – KG1)",
    germanTitle: "Antrag auf Kindergeld (KG1 & Anlage Kind)",
    summary:
      "Giải thích từng ô trên bộ đơn KG1 và phụ lục Anlage Kind nộp cho Familienkasse để nhận trợ cấp nuôi con hàng tháng tại Đức.",
    seoTitle: "Cách điền đơn xin Kindergeld (KG1 & Anlage Kind) bằng tiếng Việt – §§ 62–66 EStG",
    seoDescription:
      "Hướng dẫn điền từng mục tờ khai Kindergeld KG1 và Anlage Kind nộp Familienkasse cho gia đình người Việt tại Đức.",
    keywords: [
      "cách điền đơn Kindergeld",
      "mẫu KG1 Anlage Kind tiếng Việt",
      "xin tiền con ở Đức Familienkasse",
    ],
    laws: ["§§ 62–66 EStG"],
    sources: [
      {
        title: "Bundesagentur für Arbeit – Mẫu đơn Kindergeld chính thức",
        url: "https://www.arbeitsagentur.de/familie-und-kinder/downloads-kindergeld-kinderzuschlag",
        tier: "official",
      },
    ],
    relatedGuides: ["kindergeld"],
    vocab: [
      { term: "Kindergeld", article: "das", meaning: "tiền trợ cấp nuôi con" },
      { term: "Steuer-Identifikationsnummer", article: "die", meaning: "mã số thuế cá nhân 11 chữ số (Steuer-ID)" },
      { term: "Anlage Kind", article: "die", meaning: "phụ lục khai thông tin cho từng người con" },
    ],
    sendingTips: [
      "Mỗi người con cần điền RIÊNG 1 tờ „Anlage Kind“ kẹp cùng tờ đơn chính KG1.",
      "Bạn chỉ có thể truy lĩnh Kindergeld tối đa 6 tháng tính ngược từ tháng Familienkasse nhận được đơn — nên nộp ngay sau khi có giấy khai sinh và Steuer-ID của bé.",
    ],
    formGuide: {
      authority: "Familienkasse thuộc Bundesagentur für Arbeit (phụ trách theo mã bưu chính nơi ở)",
      whenToSubmit: "Ngay sau khi sinh con tại Đức hoặc ngay sau khi con sang Đức đăng ký Anmeldung (truy lĩnh tối đa 6 tháng).",
      whoSubmits: "Cha hoặc mẹ đang sống hợp pháp tại Đức có thẻ cư trú đủ điều kiện hưởng Kindergeld theo § 62 Abs. 2 EStG.",
      requiredDocs: [
        "Đơn chính KG1 + Phụ lục Anlage Kind (mỗi con 1 bản)",
        "Giấy khai sinh của con (Geburtsurkunde – bản dùng cho mục đích Kindergeld)",
        "Mã số thuế Steuer-ID (11 chữ số) của CẢ người nộp đơn VÀ của con",
        "Bản photo thẻ cư trú (Aufenthaltstitel) của cha/mẹ và của con",
      ],
      sections: [
        {
          title: "1. Tờ đơn chính KG1 (Antrag auf Kindergeld)",
          fields: [
            {
              germanTerm: "Steuerliche Identifikationsnummer der antragstellenden Person",
              viMeaning: "Mã số thuế 11 chữ số của người đứng đơn",
              instruction: "Xem trên thư của Bundeszentralamt für Steuern hoặc trên bảng lương Lohnabrechnung.",
              sample: "12 345 678 901",
            },
            {
              germanTerm: "Angaben zum Ehepartner / anderen Elternteil",
              viMeaning: "Thông tin vợ/chồng hoặc người cha/mẹ còn lại",
              instruction: "Điền họ tên, ngày sinh, địa chỉ và chữ ký đồng ý (Einverständniserklärung) ở phần dưới nếu hai vợ chồng sống chung.",
            },
            {
              germanTerm: "Bankverbindung (IBAN / Kontoinhaber)",
              viMeaning: "Tài khoản ngân hàng nhận tiền Kindergeld",
              instruction: "Ghi chính xác IBAN 22 ký tự tại Đức và tên chủ tài khoản.",
            },
          ],
        },
        {
          title: "2. Phụ lục cho từng con (Anlage Kind)",
          fields: [
            {
              germanTerm: "Steuer-ID des Kindes",
              viMeaning: "Mã số thuế của con",
              instruction: "Thư Steuer-ID của trẻ sơ sinh sẽ tự gửi về nhà khoảng 2–4 tuần sau khi làm giấy khai sinh.",
            },
            {
              germanTerm: "Kindschaftsverhältnis",
              viMeaning: "Quan hệ với người đứng đơn",
              instruction: "Đánh dấu „leibliches Kind“ (con ruột), „Adoptivkind“ (con nuôi) hoặc „Stiefkind“ (con riêng của vợ/chồng).",
              sample: "[x] leibliches Kind",
            },
            {
              germanTerm: "Ist das Kind in Ihrem Haushalt aufgenommen?",
              viMeaning: "Con có đang sống chung trong hộ gia đình bạn không?",
              instruction: "Chọn „Ja“ nếu con ở cùng địa chỉ đăng ký với bạn.",
              sample: "[x] Ja",
            },
          ],
        },
      ],
      commonMistakes: [
        "Quên gửi kèm bản photo thẻ cư trú (Aufenthaltstitel) dẫn đến Familienkasse phải gửi thư hỏi lại, kéo dài thời gian duyệt thêm 1–2 tháng.",
        "Nộp đơn KG1 mà quên kẹp phụ lục Anlage Kind hoặc quên chữ ký đồng ý của người vợ/chồng còn lại.",
      ],
    },
  },
  {
    id: "to-khai-tro-cap-bab",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền hồ sơ xin trợ cấp học nghề (BAB)",
    germanTitle: "Antrag auf Berufsausbildungsbeihilfe (BAB)",
    summary:
      "Giải thích các mục quan trọng khi nộp đơn xin hỗ trợ sinh hoạt phí học nghề BAB tại Agentur für Arbeit (tiền lương học nghề, tiền thuê nhà, thu nhập cha mẹ).",
    seoTitle: "Cách điền đơn xin trợ cấp học nghề BAB ở Đức từng mục (§ 56 SGB III)",
    seoDescription:
      "Hướng dẫn điền tờ khai xin Berufsausbildungsbeihilfe (BAB) tại Agentur für Arbeit cho học viên Ausbildung tại Đức.",
    keywords: [
      "cách điền đơn BAB học nghề Đức",
      "Berufsausbildungsbeihilfe Antrag tiếng Việt",
      "§ 56 SGB III",
    ],
    laws: ["§§ 56–60 SGB III"],
    sources: [
      {
        title: "Bundesagentur für Arbeit – Berufsausbildungsbeihilfe (BAB)",
        url: "https://www.arbeitsagentur.de/bildung/ausbildung/berufsausbildungsbeihilfe-bab",
        tier: "official",
      },
    ],
    relatedGuides: ["bab-bafoeg"],
    vocab: [
      { term: "Berufsausbildungsbeihilfe", article: "die", meaning: "trợ cấp học nghề (BAB)" },
      { term: "Ausbildungsvergütung", article: "die", meaning: "lương học nghề hàng tháng" },
      { term: "Kundennummer", article: "die", meaning: "mã khách hàng tại Sở Lao động" },
    ],
    sendingTips: [
      "Tiền BAB chỉ được tính từ tháng bạn nộp đơn (không truy lĩnh các tháng trước đó), nên hãy nộp ngay trước hoặc trong tháng bắt đầu năm học nghề.",
      "Bạn có thể điền và nộp trực tuyến qua cổng eServices của Bundesagentur für Arbeit — nhanh hơn gửi giấy rất nhiều.",
    ],
    formGuide: {
      authority: "Agentur für Arbeit (Sở Lao động địa phương nơi bạn sinh sống)",
      whenToSubmit: "Ngay khi có hợp đồng học nghề đã đăng ký IHK/HWK và hợp đồng thuê nhà riêng (không sống cùng bố mẹ).",
      whoSubmits: "Học viên học nghề kép (betriebliche Ausbildung) đủ điều kiện cư trú theo § 59 SGB III và không ở chung nhà với cha mẹ.",
      requiredDocs: [
        "Hợp đồng học nghề (Berufsausbildungsvertrag) có dấu đăng ký IHK/HWK",
        "Hợp đồng thuê nhà (Mietvertrag) + giấy đăng ký hộ khẩu (Meldebestätigung)",
        "Bản photo thẻ cư trú (Aufenthaltstitel)",
        "Giấy xác nhận thu nhập của cha mẹ (hoặc giải trình nếu cha mẹ ở Việt Nam theo biểu mẫu riêng của Agentur)",
      ],
      sections: [
        {
          title: "1. Thông tin khoá học nghề (Angaben zur Ausbildung)",
          fields: [
            {
              germanTerm: "Ausbildungsberuf / Ausbildungsbetrieb",
              viMeaning: "Ngành học nghề / Doanh nghiệp đào tạo",
              instruction: "Ghi đúng tên ngành và địa chỉ công ty như trong hợp đồng Ausbildung.",
            },
            {
              germanTerm: "Ausbildungsvergütung (brutto pro Monat)",
              viMeaning: "Lương học nghề trước thuế từng năm",
              instruction: "Điền mức lương Brutto năm 1, năm 2, năm 3 đúng theo hợp đồng (đừng điền số Netto!).",
              sample: "1. Jahr: 1.190 € · 2. Jahr: 1.250 € · 3. Jahr: 1.350 €",
            },
            {
              germanTerm: "Fahrkosten (Entfernung Wohnung – Betrieb / Berufsschule)",
              viMeaning: "Chi phí đi lại giữa nhà – chỗ làm – trường nghề",
              instruction: "Khai rõ quãng đường (km) và tiền vé tháng (vd Deutschlandticket) để được tính vào định mức hỗ trợ.",
            },
          ],
        },
        {
          title: "2. Chỗ ở & Gia đình (Unterbringung & Eltern)",
          fields: [
            {
              germanTerm: "Wohnen Sie bei Ihren Eltern?",
              viMeaning: "Bạn có đang sống cùng cha mẹ không?",
              instruction: "Chọn „Nein“ và khai tiền thuê nhà hàng tháng (Warmmiete / Kaltmiete).",
              sample: "[x] Nein",
            },
            {
              germanTerm: "Einkommen der Eltern (vorletztes Kalenderjahr)",
              viMeaning: "Thu nhập của cha mẹ (thường tính năm dương lịch cách đó 2 năm)",
              instruction: "Nếu cha mẹ sống tại Việt Nam, điền địa chỉ tại Việt Nam và chuẩn bị bản dịch/xác nhận thu nhập theo hướng dẫn của chuyên viên thụ lý.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Nộp đơn BAB muộn sau vài tháng học nghề dẫn đến mất trắng tiền hỗ trợ những tháng đầu.",
        "Điền lương Netto thay vì Brutto ở mục Ausbildungsvergütung.",
      ],
    },
  },
  {
    id: "to-khai-rundfunkbeitrag",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền tờ khai phí truyền hình: Đăng ký & Xin miễn",
    germanTitle: "Rundfunkbeitrag: Anmeldung & Antrag auf Befreiung",
    summary:
      "Cách phản hồi thư của Beitragsservice (ARD ZDF) sau khi Anmeldung: đăng ký mới, báo ở chung phòng với người đã đóng, hoặc nộp đơn xin miễn phí khi nhận BAföG/BAB.",
    seoTitle: "Cách điền tờ khai Rundfunkbeitrag: Đăng ký, gộp phòng & xin miễn phí (BAföG/BAB)",
    seoDescription:
      "Hướng dẫn điền tờ khai ARD ZDF Beitragsservice cho người mới sang Đức: Anmeldung, gộp mã Beitragsnummer và xin miễn Befreiung theo § 4 RBStV.",
    keywords: [
      "điền tờ khai Rundfunkbeitrag",
      "xin miễn phí truyền hình Đức BAföG BAB",
      "§ 4 RBStV Befreiung",
    ],
    laws: ["§ 2 RBStV", "§ 4 RBStV"],
    sources: [
      {
        title: "Cổng chính thức Beitragsservice – Befreiung & Ermäßigung",
        url: "https://www.rundfunkbeitrag.de/buergerinnen_und_buerger/formulare/befreiung_oder_ermaessigung_beantragen/index_ger.html",
        tier: "official",
      },
    ],
    relatedGuides: ["rundfunkbeitrag"],
    vocab: [
      { term: "Beitragsservice", article: "der", meaning: "cơ quan thu phí truyền hình ARD ZDF" },
      { term: "Befreiung", article: "die", meaning: "sự miễn đóng phí" },
      { term: "Aktenzeichen", article: "das", meaning: "mã hồ sơ trên thư mời đăng ký đầu tiên" },
    ],
    sendingTips: [
      "Đừng bao giờ bỏ qua thư của Beitragsservice! Nếu bạn ở WG đã có bạn cùng phòng đóng, chỉ cần phản hồi trực tuyến kèm mã Beitragsnummer 9 số của bạn cùng phòng là xong.",
      "Sinh viên nhận BAföG hoặc học viên nhận BAB (không ở cùng bố mẹ) được MIỄN 100% phí truyền hình theo § 4 Abs. 1 Nr. 5 RBStV — nhớ gửi kèm bản photo quyết định duyệt BAföG/BAB (Bewilligungsbescheid).",
    ],
    formGuide: {
      authority: "ARD ZDF Deutschlandradio Beitragsservice, 50656 Köln (hoặc trực tuyến tại rundfunkbeitrag.de)",
      whenToSubmit: "Trong vòng 4 tuần sau khi nhận thư nhắc đăng ký đầu tiên gửi về nhà sau Anmeldung.",
      whoSubmits: "Mỗi căn hộ có ít nhất 1 người đại diện đăng ký; người nhận BAföG/BAB/Bürgergeld nộp đơn xin miễn (Befreiung).",
      requiredDocs: [
        "Thư thông báo có mã Aktenzeichen (nếu nhận được qua bưu điện)",
        "Mã Beitragsnummer của người cùng phòng (nếu báo ở chung không phải đóng riêng)",
        "Quyết định duyệt BAföG / BAB / Bürgergeld (nếu làm đơn xin miễn phí § 4 RBStV)",
      ],
      sections: [
        {
          title: "1. Phản hồi thư đăng ký (Antwortbogen / Wohnung anmelden)",
          fields: [
            {
              germanTerm: "Ich möchte meine Wohnung neu anmelden",
              viMeaning: "Tôi muốn đăng ký mới căn hộ này",
              instruction: "Chỉ chọn khi trong căn hộ chưa có ai đóng phí truyền hình.",
            },
            {
              germanTerm: "Für diese Wohnung wird bereits ein Beitrag gezahlt",
              viMeaning: "Căn hộ này đã có người khác đóng phí rồi",
              instruction: "Chọn mục này nếu ở WG / ký túc xá chung căn hộ hoặc ở cùng vợ/chồng đã đóng, rồi điền họ tên và mã 9 số Beitragsnummer của người đó.",
              sample: "Beitragsnummer: 123 456 789",
            },
            {
              germanTerm: "Zahlungsweise (SEPA-Lastschrift / Überweisung)",
              viMeaning: "Hình thức thanh toán (tự động trích nợ / tự chuyển khoản)",
              instruction: "Mặc định đóng theo quý (3 tháng/lần = 55,08 €). Nếu chọn Überweisung, nhớ tự chuyển đúng hạn kèm mã Beitragsnummer ở Verwendungszweck.",
            },
          ],
        },
        {
          title: "2. Xin miễn phí truyền hình (Antrag auf Befreiung – § 4 RBStV)",
          fields: [
            {
              germanTerm: "Befreiungsgrund (Nr. 405a / 405b – BAföG / BAB)",
              viMeaning: "Lý do xin miễn phí",
              instruction: "Chọn đúng mã đối tượng: nhận BAföG, nhận BAB hoặc nhận Bürgergeld/Sozialhilfe.",
            },
            {
              germanTerm: "Zeitraum der Befreiung",
              viMeaning: "Thời gian xin miễn",
              instruction: "Ghi khớp từ tháng bắt đầu đến tháng kết thúc ghi trên tờ quyết định BAföG/BAB.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Nghĩ rằng „nhà mình không có TV nên không phải đóng“ — tại Đức phí tính theo CĂN HỘ bất kể có TV hay không.",
        "Chuyển sang phòng WG mới mà quên báo mã Beitragsnummer của bạn cùng phòng dẫn đến bị tính 2 suất phí song song.",
      ],
    },
  },
  {
    id: "to-khai-krankenkasse",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền đơn đăng ký bảo hiểm y tế công (Krankenkasse)",
    germanTitle: "Mitgliedschaftsantrag gesetzliche Krankenkasse (GKV)",
    summary:
      "Giải thích từng mục khi đăng ký bảo hiểm y tế nhà nước (TK, AOK, Barmer, DAK…) cho sinh viên, học nghề và người đi làm tại Đức.",
    seoTitle: "Cách điền đơn đăng ký bảo hiểm y tế công Đức (GKV Krankenkasse) – § 175 SGB V",
    seoDescription:
      "Hướng dẫn điền tờ khai Mitgliedschaftsantrag đăng ký bảo hiểm y tế bắt buộc (AOK, TK, Barmer, DAK) bằng tiếng Việt.",
    keywords: [
      "đăng ký bảo hiểm y tế Đức Krankenkasse",
      "Mitgliedschaftsantrag GKV tiếng Việt",
      "§ 175 SGB V",
    ],
    laws: ["§ 5 SGB V", "§ 175 SGB V"],
    sources: [
      {
        title: "§ 175 SGB V – Ausübung des Wahlrechts (quyền chọn hãng bảo hiểm công)",
        url: "https://www.gesetze-im-internet.de/sgb_5/__175.html",
        tier: "law",
      },
    ],
    relatedGuides: ["krankenversicherung"],
    vocab: [
      { term: "Versichertennummer", article: "die", meaning: "mã số bảo hiểm y tế (1 chữ cái + 9 chữ số)" },
      { term: "Sozialversicherungsnummer", article: "die", meaning: "mã số bảo hiểm xã hội / hưu trí" },
      { term: "Familienversicherung", article: "die", meaning: "bảo hiểm theo gia đình (miễn phí cho vợ/chồng/con đủ điều kiện)" },
      { term: "Gesundheitskarte", article: "die", meaning: "thẻ bảo hiểm y tế có chip (eGK)" },
    ],
    sendingTips: [
      "Nếu bạn có vợ/chồng hoặc con nhỏ đi cùng tại Đức và thu nhập của họ dưới ngưỡng luật định, có thể điền thêm mục Familienversicherung để được bảo hiểm miễn phí kèm theo hợp đồng của bạn.",
      "Sau khi đăng ký, báo tên hãng bảo hiểm (vd TK, AOK) cho bộ phận nhân sự công ty hoặc phòng sinh viên trường đại học — hãng bảo hiểm sẽ tự gửi thông báo điện tử M10 cho trường hoặc xác nhận cho công ty.",
    ],
    formGuide: {
      authority: "Hãng bảo hiểm y tế công bạn tự chọn (TK, AOK, Barmer, DAK, IKK, HKK…)",
      whenToSubmit: "Chậm nhất trong vòng 14 ngày kể từ ngày bắt đầu đi làm, học nghề hoặc nhập học đại học tại Đức.",
      whoSubmits: "Sinh viên dưới 30 tuổi, học viên Ausbildung và người đi làm có lương dưới ngưỡng bảo hiểm bắt buộc (JAEG).",
      requiredDocs: [
        "Hộ chiếu + thẻ cư trú / visa",
        "Hợp đồng làm việc / hợp đồng học nghề / giấy báo nhập học (Immatrikulationsbescheinigung)",
        "Ảnh chân dung tải lên để in thẻ bảo hiểm điện tử (eGK)",
        "Thông tin tài khoản IBAN (nếu là sinh viên tự đóng phí hàng tháng; người đi làm thì công ty tự trừ từ lương Brutto)",
      ],
      sections: [
        {
          title: "1. Trạng thái nghề nghiệp (Berufliche Situation)",
          fields: [
            {
              germanTerm: "Arbeitnehmer / Auszubildender / Student",
              viMeaning: "Người lao động / Học viên học nghề / Sinh viên",
              instruction: "Chọn đúng diện của bạn để hệ thống áp đúng mức đóng phí (học nghề & đi làm chia đôi với công ty; sinh viên áp gói ưu đãi Studententarif).",
            },
            {
              germanTerm: "Beginn der Mitgliedschaft",
              viMeaning: "Ngày bắt đầu hiệu lực bảo hiểm",
              instruction: "Ghi trùng ngày bắt đầu hợp đồng làm việc/học nghề hoặc ngày bắt đầu học kỳ (Semesterbeginn).",
            },
          ],
        },
        {
          title: "2. Thông tin công ty / trường & Bảo hiểm cũ",
          fields: [
            {
              germanTerm: "Name und Anschrift des Arbeitgebers / der Hochschule",
              viMeaning: "Tên và địa chỉ công ty hoặc trường đại học",
              instruction: "Điền chính xác để hãng bảo hiểm gửi xác nhận điện tử cho bộ phận nhân sự hoặc trường.",
            },
            {
              germanTerm: "Bisherige Krankenversicherung",
              viMeaning: "Bảo hiểm y tế trước đó tại Đức",
              instruction: "Nếu mới từ Việt Nam sang, chọn „bisher im Ausland versichert“ (hoặc ghi bảo hiểm du lịch/Incoming nếu vừa dùng tạm).",
            },
            {
              germanTerm: "Rentenversicherungsnummer (falls vorhanden)",
              viMeaning: "Số bảo hiểm hưu trí (nếu đã có)",
              instruction: "Nếu mới đi làm lần đầu tại Đức thì để trống — cơ quan Deutsche Rentenversicherung sẽ tự cấp mới và gửi thư về nhà bạn.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Nhầm giữa bảo hiểm tư nhân giá rẻ (Incoming/Expat) với bảo hiểm công bắt buộc (GKV) — khi bắt đầu Ausbildung hoặc đi làm chính thức, bắt buộc phải tham gia GKV.",
        "Quên gửi ảnh chân dung làm thẻ eGK khiến khi ốm phải xin giấy chứng nhận tạm (Ersatzbescheinigung) mới đi khám được.",
      ],
    },
  },
];
