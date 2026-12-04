import type { LetterTemplateDefinition } from "./types";

export const FORM_GUIDE_TEMPLATES: LetterTemplateDefinition[] = [
  {
    id: "to-khai-anmeldung",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền tờ khai đăng ký nơi ở (Anmeldung)",
    englishTitle: "Registering your address (Anmeldung)",
    germanTitle: "Anmeldung einer Wohnung & Wohnungsgeberbestätigung",
    summary:
      "Giải thích chi tiết 15 ô tiếng Đức trên tờ khai Anmeldung (Meldeschein) tại Bürgeramt và giấy xác nhận chủ nhà Wohnungsgeberbestätigung để không bị trả hồ sơ hay trừ nhầm thuế nhà thờ.",
    seoTitle: "Cách điền tờ khai Anmeldung tại Đức từng ô tiếng Đức–Việt (§ 17 BMG)",
    seoDescription:
      "Hướng dẫn điền tờ khai đăng ký hộ khẩu Đức (Anmeldeformular) chi tiết từng mục: alleinige Wohnung, Familienstand, Religion (Kirchensteuer), Passdaten và Wohnungsgeberbestätigung.",
    keywords: [
      "cách điền tờ khai Anmeldung Đức",
      "Anmeldeformular tiếng Việt",
      "Wohnungsgeberbestätigung",
      "§ 17 BMG",
    ],
    laws: ["§ 17 BMG", "§ 19 BMG", "§ 23 BMG", "§ 54 BMG"],
    sources: [
      {
        title: "§ 17 BMG – Anmeldung, Abmeldung (thời hạn 2 tuần)",
        url: "https://www.gesetze-im-internet.de/bmg/__17.html",
        tier: "law",
      },
      {
        title: "§ 19 BMG – Mitwirkung des Wohnungsgebers (Wohnungsgeberbestätigung)",
        url: "https://www.gesetze-im-internet.de/bmg/__19.html",
        tier: "law",
      },
      {
        title: "§ 23 BMG – Erfüllung der allgemeinen Meldepflicht",
        url: "https://www.gesetze-im-internet.de/bmg/__23.html",
        tier: "law",
      },
      {
        title: "§ 27 BMG – Ngoại lệ không phải đăng ký (lưu trú dưới 3 tháng)",
        url: "https://www.gesetze-im-internet.de/bmg/__27.html",
        tier: "law",
      },
      {
        title: "§ 54 BMG – Mức phạt hành chính khi đăng ký muộn (tối đa 1.000 €)",
        url: "https://www.gesetze-im-internet.de/bmg/__54.html",
        tier: "law",
      },
      {
        title: "§ 39e EStG – Lohnsteuerabzugsmerkmale (Religionszugehörigkeit / Kirchensteuer)",
        url: "https://www.gesetze-im-internet.de/estg/__39e.html",
        tier: "law",
      },
      {
        title: "Service-Portal Berlin – Anmeldung einer Wohnung",
        url: "https://service.berlin.de/dienstleistung/120686/",
        tier: "official",
      },
      {
        title: "Stadt München – Wohnsitz anmelden oder ummelden",
        url: "https://stadt.muenchen.de/service/info/wohnsitzanmeldung/1063475/n0/",
        tier: "official",
      },
      {
        title: "Online-Wohnsitzanmeldung des Bundes (chỉ cho chuyển nhà nội địa có eID)",
        url: "https://wohnsitzanmeldung.gov.de/",
        tier: "official",
      },
    ],
    relatedGuides: ["anmeldung"],
    vocab: [
      { term: "alleinige Wohnung", article: "die", meaning: "căn hộ duy nhất tại Đức (chọn ô này thay vì Hauptwohnung)" },
      { term: "Familienstand", article: "der", meaning: "tình trạng hôn nhân (LD độc thân, VH đã kết hôn)" },
      { term: "Religionszugehörigkeit", article: "die", meaning: "tôn giáo thu thuế nhà thờ (Kirchensteuer)" },
      { term: "Meldebestätigung", article: "die", meaning: "giấy xác nhận đã đăng ký hộ khẩu" },
    ],
    sendingTips: [
      "Lần đầu mới sang Đức BẮT BUỘC đến tận Bürgeramt (cổng đăng ký online wohnsitzanmeldung.gov.de chỉ dùng cho chuyển nhà nội địa với căn cước Đức / eID; ở Berlin không làm online được bằng thẻ eAT).",
      "Giữ thật kỹ tờ Meldebestätigung màu trắng và nhớ dán HỌ TÊN lên hộp thư (Briefkasten) ngay để bưu điện giao được thư mã số thuế Steuer-ID.",
    ],
    formGuide: {
      authority:
        "Bürgeramt (Meldebehörde) của xã hoặc thành phố nơi bạn ở, thường phải đặt lịch trước. Lần đầu sau khi sang Đức phải đến trực tiếp; cổng đăng ký online chỉ dành cho người chuyển nhà trong nước Đức có căn cước Đức hoặc eID.",
      whenToSubmit:
        "Trong vòng 2 tuần sau ngày dọn vào (§ 17 BMG); đăng ký muộn có thể bị phạt tiền tối đa 1.000 € (§ 54 BMG). Chủ nhà phải ký giấy xác nhận dọn vào (Wohnungsgeberbestätigung) trong cùng thời hạn (§ 19 BMG). Thường miễn phí.",
      whoSubmits:
        "Mọi người dọn vào một căn hộ ở Đức. Ai sang học hay đi làm nên đăng ký ngay vì cần Meldebestätigung để làm thẻ cư trú, mở tài khoản ngân hàng và nhận Steuer-ID qua bưu điện.",
      officialLink: {
        label: "Ví dụ: trang đăng ký của Berlin (mỗi thành phố có trang riêng)",
        labelEn: "Example: Berlin registration portal (each city has its own)",
        labelDe: "Beispiel: Anmeldeseite Berlin (jede Stadt hat ihre eigene)",
        url: "https://service.berlin.de/dienstleistung/120686/",
      },
      lastChecked: "04.12.2026",
      requiredDocs: [
        "Hộ chiếu gốc (Reisepass) + Visa / Thẻ cư trú (nếu có)",
        "Giấy xác nhận của chủ nhà (Wohnungsgeberbestätigung theo § 19 BMG — hợp đồng thuê nhà KHÔNG thay thế được)",
        "Tờ khai Meldeschein / Anmeldeformular đã điền và ký tay",
        "Giấy đăng ký kết hôn / khai sinh của con dịch công chứng (nếu đăng ký cho vợ/chồng hoặc con)",
      ],
      sections: [
        {
          title: "1. Phần căn hộ (Angaben zur Wohnung)",
          fields: [
            {
              germanTerm: "Tag des Einzugs",
              viMeaning: "Ngày dọn vào ở thực tế",
              instruction: "Ngày bạn thật sự bắt đầu ở căn hộ, ghi khớp chính xác với tờ Wohnungsgeberbestätigung của chủ nhà.",
              sample: "01.11.2026",
            },
            {
              germanTerm: "Neue Wohnung",
              viMeaning: "Địa chỉ căn hộ mới",
              instruction: "Địa chỉ mới gồm tên đường, số nhà, tầng hoặc số căn hộ (Stockwerk / Wohnungsnummer), mã bưu chính và thành phố.",
              sample: "Leopoldstr. 12, 3. OG, 80802 München",
            },
            {
              germanTerm: "alleinige Wohnung / Hauptwohnung / Nebenwohnung",
              viMeaning: "Căn hộ duy nhất / Nhà chính / Nhà phụ",
              instruction: "Nếu đây là căn hộ DUY NHẤT của bạn ở Đức: đánh dấu „alleinige Wohnung“ (KHÔNG chọn „Hauptwohnung“).",
              sample: "[x] alleinige Wohnung",
            },
            {
              germanTerm: "Bisherige Wohnung / Zuzug aus dem Ausland",
              viMeaning: "Địa chỉ trước đó / Chuyển từ nước ngoài sang",
              instruction: "Ghi địa chỉ trước đó; nếu từ nước ngoài sang thì ghi kèm tên nước (Vietnam). Nếu chưa từng đăng ký ở Đức thì bỏ trống ô „letzte Anschrift im Inland“.",
              sample: "Số 5 Phố Huế, Hà Nội, Vietnam",
            },
          ],
        },
        {
          title: "2. Phần thông tin cá nhân (Angaben zur Person)",
          fields: [
            {
              germanTerm: "Familienname",
              viMeaning: "Họ",
              instruction: "Ghi đúng 100% theo dòng MRZ trên hộ chiếu (viết không dấu, chữ in hoa).",
              sample: "NGUYEN",
            },
            {
              germanTerm: "Vorname(n)",
              viMeaning: "Tên đệm và Tên",
              instruction: "Ghi đủ cả tên đệm và tên như trên hộ chiếu; có thể gạch dưới tên thường dùng (Rufname).",
              sample: "Thi Lan",
            },
            {
              germanTerm: "Geburtsname / Frühere Namen",
              viMeaning: "Họ lúc mới sinh / Tên trước đây",
              instruction: "Chỉ điền khi họ hoặc tên của bạn từng thay đổi (ví dụ sau khi kết hôn đổi sang họ chồng).",
            },
            {
              germanTerm: "Geburtsdatum, Geburtsort",
              viMeaning: "Ngày sinh, nơi sinh",
              instruction: "Ngày sinh theo định dạng DD.MM.YYYY; nơi sinh ghi tỉnh/thành phố kèm tên quốc gia.",
              sample: "15.03.2001, Nam Định, Vietnam",
            },
            {
              germanTerm: "Familienstand",
              viMeaning: "Tình trạng hôn nhân",
              instruction: "Thường ghi bằng mã viết tắt: LD (ledig – độc thân), VH (verheiratet – đã kết hôn), GS (geschieden – ly hôn), VW (verwitwet – goá). Đã kết hôn thì ghi thêm ngày và nơi kết hôn.",
              sample: "VH, 20.02.2022, Hà Nội, Vietnam",
            },
            {
              germanTerm: "Staatsangehörigkeit(en)",
              viMeaning: "Quốc tịch",
              instruction: "Ghi tất cả quốc tịch bạn đang có bằng tiếng Đức.",
              sample: "vietnamesisch",
            },
            {
              germanTerm: "Religion (rechtliche Zugehörigkeit)",
              viMeaning: "Tôn giáo (thuộc giáo hội thu thuế nhà thờ hay không)",
              instruction: "Hỏi bạn có là thành viên chính thức của giáo hội thu thuế tại Đức (rk – Công giáo, ev – Tin Lành) hay không; nếu có sẽ bị trừ 8–9% Kirchensteuer vào thuế thu nhập. Nếu theo Phật giáo hoặc không theo tôn giáo thu thuế: ghi mã „không thuộc“ trên tờ khai (vd. „oa“ hoặc „–“), KHÔNG viết chữ „Buddhist“. Khai trung thực; chưa chắc hãy hỏi cán bộ Bürgeramt.",
              sample: "-- / oa (keine)",
            },
            {
              germanTerm: "Pass- und Ausweisdaten",
              viMeaning: "Thông tin hộ chiếu / giấy tờ tuỳ thân",
              instruction: "Loại giấy (RP = Reisepass, hộ chiếu), số hộ chiếu, cơ quan cấp đúng như in trên hộ chiếu, ngày cấp, ngày hết hạn. Lưu ý: thẻ cư trú điện tử (eAT) KHÔNG phải là loại giấy ghi ở mục này.",
              sample: "RP, C1234567, Immigration Dept., 10.03.2024, 10.03.2034",
            },
            {
              germanTerm: "Unterschrift",
              viMeaning: "Nơi, ngày ký và chữ ký",
              instruction: "Ghi thành phố, ngày nộp và tự tay ký tên (mỗi người từ 16 tuổi cùng đăng ký ký vào dòng của mình).",
            },
          ],
        },
        {
          title: "3. Giấy xác nhận của chủ nhà (Wohnungsgeberbestätigung – chủ nhà điền)",
          fields: [
            {
              germanTerm: "Angaben zum Wohnungsgeber",
              viMeaning: "Thông tin người cho thuê nhà",
              instruction: "Tên và địa chỉ của chủ nhà hoặc công ty quản lý. Nếu bạn thuê lại phòng (Untermiete) từ người thuê chính trong WG thì người thuê chính (Hauptmieter) sẽ điền và ký mục này.",
            },
            {
              germanTerm: "Einzugsdatum, Anschrift, eingezogene Personen",
              viMeaning: "Ngày dọn vào, địa chỉ và danh sách người dọn vào",
              instruction: "Chủ nhà xác nhận ngày dọn vào, địa chỉ căn hộ và họ tên tất cả những người dọn vào. Hợp đồng thuê nhà KHÔNG thay thế được tờ giấy này.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Chỉ mang hợp đồng thuê nhà (Mietvertrag) mà không có tờ Wohnungsgeberbestätigung có chữ ký chủ nhà.",
        "Đánh dấu „Hauptwohnung“ dù đây là căn hộ duy nhất của bạn ở Đức (đúng phải là „alleinige Wohnung“).",
        "Đảo ngược Họ (Familienname) và Tên (Vorname) hoặc bỏ sót tên đệm so với hộ chiếu.",
        "Viết chữ „Buddhist“ vào ô tôn giáo, hoặc đánh dấu rk/ev mà không biết sẽ bị tự động trừ 8–9% thuế nhà thờ (Kirchensteuer).",
        "Không dán tên họ của mình lên hộp thư (Briefkasten) nên thư mã số thuế Steuer-ID không giao tới được.",
      ],
    },
  },
  {
    id: "to-khai-gia-han-cu-tru",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền đơn xin cấp / gia hạn giấy phép cư trú",
    englishTitle: "Applying for or extending a residence permit",
    germanTitle: "Antrag auf Erteilung oder Verlängerung eines Aufenthaltstitels",
    summary:
      "Giải thích chi tiết 15 mục tiếng Đức trên đơn xin cấp lần đầu hoặc gia hạn thẻ cư trú (eAT) tại Ausländerbehörde: cảnh báo lỗi dịch sai Geburtsname, khai người thân ở Việt Nam, lệ phí và mục tiền án § 95 AufenthG.",
    seoTitle: "Hướng dẫn điền đơn gia hạn thẻ cư trú Đức (Aufenthaltstitel) từng ô tiếng Việt",
    seoDescription:
      "Giải thích chi tiết mẫu đơn Antrag auf Erteilung/Verlängerung eines Aufenthaltstitels tại Ausländerbehörde cho du học sinh, học nghề và người đi làm.",
    keywords: [
      "điền đơn gia hạn thẻ cư trú Đức",
      "Antrag auf Erteilung eines Aufenthaltstitels tiếng Việt",
      "Ausländerbehörde Formular",
    ],
    laws: ["§ 81 AufenthG", "§ 95 AufenthG", "§ 45 AufenthV", "§ 50 AufenthV"],
    sources: [
      {
        title: "§ 81 AufenthG – Beantragung des Aufenthaltstitels (hiệu lực tự động Fiktionswirkung)",
        url: "https://www.gesetze-im-internet.de/aufenthg_2004/__81.html",
        tier: "law",
      },
      {
        title: "§ 45 AufenthV – Lệ phí cấp mới (100 €) & gia hạn thẻ cư trú (93–96 €)",
        url: "https://www.gesetze-im-internet.de/aufenthv/__45.html",
        tier: "law",
      },
      {
        title: "§ 47 AufenthV – Lệ phí giấy Fiktionsbescheinigung (13 €)",
        url: "https://www.gesetze-im-internet.de/aufenthv/__47.html",
        tier: "law",
      },
      {
        title: "§ 50 AufenthV – Giảm một nửa lệ phí cho người dưới 18 tuổi",
        url: "https://www.gesetze-im-internet.de/aufenthv/__50.html",
        tier: "law",
      },
      {
        title: "§ 95 AufenthG – Hình phạt hình sự khi khai thông tin sai sự thật",
        url: "https://www.gesetze-im-internet.de/aufenthg_2004/__95.html",
        tier: "law",
      },
      {
        title: "Landesamt für Einwanderung Berlin – Đơn online & biểu mẫu (có bản tiếng Việt)",
        url: "https://www.berlin.de/einwanderung/",
        tier: "official",
      },
      {
        title: "Stadt München – Online-Antrag Aufenthaltstitel",
        url: "https://stadt.muenchen.de/infos/sze-online.html",
        tier: "official",
      },
    ],
    relatedGuides: ["verlaengerung", "niederlassungserlaubnis"],
    vocab: [
      { term: "Erteilung", article: "die", meaning: "cấp mới lần đầu" },
      { term: "Verlängerung", article: "die", meaning: "gia hạn" },
      { term: "Geburtsname", article: "der", meaning: "HỌ lúc mới sinh (không phải tên gọi!)" },
      { term: "Vorstrafen", article: "die", meaning: "tiền án (số nhiều)" },
    ],
    sendingTips: [
      "Không có mẫu chung cả nước: luôn tải đúng mẫu hoặc nộp qua cổng online của Ausländerbehörde nơi bạn đăng ký hộ khẩu (vd. Berlin có mẫu song ngữ tiếng Việt, München chỉ nhận đơn online).",
      "Lưu lại giấy xác nhận đã nộp đơn (Eingangsbestätigung) và kiểm tra kỹ loại Fiktionsbescheinigung trước khi bay ra nước ngoài: chỉ loại § 81 Abs. 4 mới cho quay lại Đức, loại § 81 Abs. 3 KHÔNG cho nhập cảnh lại!",
    ],
    formGuide: {
      authority:
        "Ausländerbehörde nơi bạn đăng ký hộ khẩu. Không có mẫu chung toàn quốc: dùng mẫu giấy hoặc cổng nộp đơn online của Sở Ngoại kiều thành phố bạn ở (vd. Berlin có bản tiếng Việt, München chỉ nhận online).",
      whenToSubmit:
        "BẮT BUỘC nộp TRƯỚC khi thẻ hoặc visa D hết hạn để thẻ cũ tự động giữ hiệu lực tới khi có quyết định (§ 81 Abs. 4 AufenthG) và nhận Fiktionsbescheinigung (13 €). Không áp dụng cho visa du lịch Schengen (C). Lệ phí (§ 45 AufenthV): cấp mới thường 100 €, gia hạn 93–96 €, người dưới 18 tuổi đóng một nửa (§ 50 AufenthV).",
      whoSubmits:
        "Công dân ngoài EU/EEA muốn ở Đức lâu hơn thời hạn visa quốc gia (visa D), khi thẻ cư trú (eAT) sắp hết hạn, hoặc khi đổi mục đích cư trú (Aufenthaltszweck).",
      officialLink: {
        label: "Ví dụ: Landesamt für Einwanderung Berlin (đơn online & mẫu đơn)",
        labelEn: "Example: Berlin Immigration Office (online applications & forms)",
        labelDe: "Beispiel: Landesamt für Einwanderung Berlin (Online-Anträge & Formulare)",
        url: "https://www.berlin.de/einwanderung/",
      },
      lastChecked: "04.12.2026",
      requiredDocs: [
        "Hộ chiếu gốc còn hạn + ảnh sinh trắc học chuẩn 35×45 mm (hoặc chụp ảnh số tại điểm chấp nhận của Sở)",
        "Tờ đơn Antrag đã điền đầy đủ và tự tay ký tên",
        "Chứng minh mục đích & thu nhập: hợp đồng lao động/học nghề + bảng lương 3 tháng gần nhất, hoặc giấy xác nhận học tập + Sperrkonto",
        "Hợp đồng thuê nhà + Meldebestätigung + giấy xác nhận bảo hiểm y tế (Krankenkasse)",
      ],
      sections: [
        {
          title: "1. Thông tin cá nhân và hộ chiếu (Angaben zur Person und zum Pass)",
          fields: [
            {
              germanTerm: "Familienname",
              viMeaning: "Họ",
              instruction: "Ghi họ chính xác như trên hộ chiếu.",
              sample: "NGUYEN",
            },
            {
              germanTerm: "Geburtsname",
              viMeaning: "HỌ lúc mới sinh (Cẩn thận lỗi dịch!)",
              instruction: "Đây là HỌ khai sinh (mẫu tiếng Việt của Berlin dịch nhầm thành „Tên khai sinh“ khiến nhiều người ghi tên gọi!). Nếu chưa từng đổi họ, hãy ghi lại đúng HỌ của bạn.",
              sample: "NGUYEN",
            },
            {
              germanTerm: "Vornamen",
              viMeaning: "Tên đệm và tên",
              instruction: "Ghi đầy đủ tên đệm và tên đúng như hộ chiếu.",
              sample: "Thi Lan",
            },
            {
              germanTerm: "Geburtstag, Geburtsort, Geburtsland",
              viMeaning: "Ngày sinh, nơi sinh, nước sinh",
              instruction: "Định dạng DD.MM.YYYY, tỉnh/thành phố sinh và quốc gia sinh.",
              sample: "15.03.2001, Nam Định, Vietnam",
            },
            {
              germanTerm: "Staatsangehörigkeit(en)",
              viMeaning: "Quốc tịch hiện nay (và trước đây nếu có)",
              instruction: "Ghi bằng tiếng Đức.",
              sample: "vietnamesisch",
            },
            {
              germanTerm: "Familienstand",
              viMeaning: "Tình trạng hôn nhân",
              instruction: "ledig (độc thân), verheiratet seit … (đã kết hôn từ ngày…), geschieden (ly hôn), verwitwet (goá).",
              sample: "verheiratet seit 20.02.2022",
            },
            {
              germanTerm: "Pass: Nr., ausgestellt am, ausgestellt von, gültig bis",
              viMeaning: "Số hộ chiếu, ngày cấp, cơ quan cấp, ngày hết hạn",
              instruction: "Hộ chiếu phải còn hạn — thẻ cư trú chỉ được cấp tối đa đến ngày hết hạn hộ chiếu.",
              sample: "Reisepass Vietnam, C1234567, 10.03.2024, 10.03.2034",
            },
          ],
        },
        {
          title: "2. Gia đình (Familie)",
          fields: [
            {
              germanTerm: "Ehegatte, Kinder, Vater, Mutter",
              viMeaning: "Vợ/chồng, con cái, cha, mẹ",
              instruction: "Điền họ tên, ngày/nơi sinh, quốc tịch và nơi ở hiện tại. BẮT BUỘC ghi cả những người thân đang sống tại Việt Nam — mẫu đơn yêu cầu rõ không được bỏ trống.",
            },
          ],
        },
        {
          title: "3. Mục đích, tài chính và câu hỏi pháp lý (Zweck, Lebensunterhalt, rechtliche Fragen)",
          fields: [
            {
              germanTerm: "Eingereist am, angemeldet am, jetzige Anschrift",
              viMeaning: "Ngày nhập cảnh, ngày đăng ký hộ khẩu, địa chỉ hiện tại",
              instruction: "Xem dấu nhập cảnh đầu tiên trên hộ chiếu và ngày trên giấy Meldebestätigung.",
            },
            {
              germanTerm: "Zweck des Aufenthalts",
              viMeaning: "Mục đích cư trú cụ thể",
              instruction: "Ghi rõ diện và ngành: học nghề (§ 16a), học đại học (§ 16b), đi làm (§ 18a/18b), đoàn tụ gia đình…",
              sample: "betriebliche Berufsausbildung zur Pflegefachfrau (§ 16a AufenthG)",
            },
            {
              germanTerm: "Arbeitgeber / Studienanstalt",
              viMeaning: "Tên công ty / cơ sở học nghề / trường đại học",
              instruction: "Ghi tên và địa chỉ chính thức của công ty, Ausbildungsbetrieb hoặc trường đại học.",
            },
            {
              germanTerm: "Aus welchen Mitteln wird der Lebensunterhalt bestritten?",
              viMeaning: "Nguồn tiền trang trải sinh hoạt",
              instruction: "Ghi nguồn thu thật (lương, lương học nghề, tài khoản phong toả Sperrkonto, giấy bảo lãnh Verpflichtungserklärung…) và nộp kèm giấy chứng minh.",
              sample: "Ausbildungsvergütung 1.250 € brutto im Monat",
            },
            {
              germanTerm: "Krankenversicherungsschutz",
              viMeaning: "Bảo hiểm y tế tại Đức",
              instruction: "Ghi tên hãng bảo hiểm (TK, AOK, Barmer, DAK…) và đính kèm bản sao thẻ bảo hiểm hoặc giấy xác nhận của Krankenkasse.",
              sample: "Techniker Krankenkasse (gesetzlich)",
            },
            {
              germanTerm: "Vorstrafen, Ausweisung, Abschiebung, Einreiseverweigerung",
              viMeaning: "Tiền án, trục xuất, bị từ chối nhập cảnh / visa",
              instruction: "BẮT BUỘC trả lời trung thực tuyệt đối, kể cả án ở nước ngoài và việc từng bị từ chối visa hay nhập cảnh ở bất kỳ nước Schengen nào. Khai sai là tội hình sự (§ 95 Abs. 2 Nr. 2 AufenthG) và có thể dẫn tới thu hồi thẻ / trục xuất.",
              sample: "Nein (nếu thực sự chưa từng có)",
            },
            {
              germanTerm: "Unterschrift",
              viMeaning: "Chữ ký người nộp đơn",
              instruction: "Tự tay ký tên; người dưới 18 tuổi thì cha mẹ / người giám hộ ký thay.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Nộp đơn sau khi thẻ đã hết hạn khiến thẻ cũ không còn tự động giữ hiệu lực theo § 81 Abs. 4 AufenthG.",
        "Khai „không có tiền án“ dù có án ở nước ngoài, hoặc giấu việc từng bị từ chối visa Schengen (vi phạm § 95 AufenthG).",
        "Bỏ trống thông tin vợ/chồng, con, cha mẹ đang sống tại Việt Nam.",
        "Ghi tên gọi vào ô „Geburtsname“ (ô này là HỌ lúc mới sinh, không phải tên).",
        "Không lưu giấy xác nhận đã nộp đơn, hoặc ra nước ngoài khi chỉ cầm Fiktionsbescheinigung loại § 81 Abs. 3 (không được nhập cảnh lại Đức).",
      ],
    },
  },
  {
    id: "to-khai-kindergeld",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền tờ khai xin tiền con (Kindergeld – KG 1)",
    englishTitle: "Child benefit (Kindergeld)",
    germanTitle: "Antrag auf Kindergeld (KG 1) mit Anlage Kind",
    summary:
      "Giải thích 11 ô chính trên bộ đơn KG 1 và phụ lục Anlage Kind nộp cho Familienkasse (mức 2026: 259 €/con/tháng), kèm phân loại chi tiết từng diện thẻ cư trú được và không được hưởng.",
    seoTitle: "Cách điền đơn xin Kindergeld (KG 1 & Anlage Kind) bằng tiếng Việt – §§ 62–70 EStG",
    seoDescription:
      "Hướng dẫn điền từng mục tờ khai Kindergeld KG 1 và Anlage Kind nộp Familienkasse cho gia đình người Việt tại Đức năm 2026 (259 €/tháng).",
    keywords: [
      "cách điền đơn Kindergeld",
      "mẫu KG 1 Anlage Kind tiếng Việt",
      "xin tiền con ở Đức Familienkasse",
      "Kindergeld 2026 259 Euro",
    ],
    laws: ["§ 62 EStG", "§ 63 EStG", "§ 66 EStG", "§ 70 EStG"],
    sources: [
      {
        title: "§ 62 EStG – Anspruchsberechtigte (điều kiện thẻ cư trú người nước ngoài)",
        url: "https://www.gesetze-im-internet.de/estg/__62.html",
        tier: "law",
      },
      {
        title: "§ 63 EStG – Kinder (con phải sống ở Đức / EU / EEA / Thụy Sĩ)",
        url: "https://www.gesetze-im-internet.de/estg/__63.html",
        tier: "law",
      },
      {
        title: "§ 66 EStG – Mức Kindergeld (2026: 259 €/con/tháng)",
        url: "https://www.gesetze-im-internet.de/estg/__66.html",
        tier: "law",
      },
      {
        title: "§ 70 EStG – Festsetzung (truy lĩnh tối đa 6 tháng trước tháng nộp đơn)",
        url: "https://www.gesetze-im-internet.de/estg/__70.html",
        tier: "law",
      },
      {
        title: "Familienkasse – Mẫu đơn KG 1, Anlage Kind & nộp online",
        url: "https://www.arbeitsagentur.de/familie-und-kinder/downloads-familie-und-kinder/formulare-kindergeld",
        tier: "official",
      },
      {
        title: "Familienkasse – Merkblatt Kindergeld 2026 (PDF)",
        url: "https://www.arbeitsagentur.de/datei/merkblatt-kindergeld-kg2-fuer-2026_ba057307.pdf",
        tier: "official",
      },
    ],
    relatedGuides: ["kindergeld"],
    vocab: [
      { term: "Kindergeld", article: "das", meaning: "tiền trợ cấp nuôi con (259 €/tháng năm 2026)" },
      { term: "Steuer-Identifikationsnummer", article: "die", meaning: "mã số thuế cá nhân 11 chữ số (Steuer-ID)" },
      { term: "Anlage Kind", article: "die", meaning: "phụ lục khai thông tin cho từng người con" },
    ],
    sendingTips: [
      "Có thể nộp online qua cổng Familienkasse (nếu có tài khoản BundID thì không phải in giấy ký tay); nếu nộp giấy thì bắt buộc 1 tờ KG 1 + mỗi con 1 tờ Anlage Kind có chữ ký tay.",
      "Nhớ thông báo ngay cho Familienkasse nếu đổi địa chỉ, gia hạn thẻ cư trú hoặc thay đổi tình trạng học tập của con từ 18 tuổi trở lên.",
    ],
    formGuide: {
      authority:
        "Familienkasse thuộc Bundesagentur für Arbeit. Nộp online (có BundID không cần in ký) hoặc mẫu giấy KG 1 có chữ ký tay; mỗi con kẹp riêng 1 tờ „Anlage Kind“.",
      whenToSubmit:
        "Nộp sớm nhất có thể: chỉ được truy lĩnh tối đa 6 tháng trước tháng nộp đơn (§ 70 EStG). Mức năm 2026: 259 €/con/tháng (§ 66 EStG). Bắt buộc có Steuer-ID của bạn và của con.",
      whoSubmits:
        "Cha hoặc mẹ (thường là người con sống cùng). Con phải sống ở Đức, EU/EEA hoặc Thụy Sĩ (con ở Việt Nam KHÔNG được tính, § 63 EStG). Người ngoài EU cần (§ 62 Abs. 2 EStG): Niederlassungserlaubnis, Daueraufenthalt-EU, Blaue Karte hoặc thẻ cư trú cho phép đi làm có hạn ≥ 6 tháng (đi làm, đoàn tụ, học nghề § 16a). Diện học đại học (§ 16b), công nhận bằng (§ 16d), tìm việc (§ 20): chỉ được khi đang đi làm, đang nghỉ Elternzeit hoặc nhận trợ cấp SGB III. Au-pair, thời vụ, Chancenkarte tìm việc hoặc chỉ có visa: KHÔNG được.",
      officialLink: {
        label: "Mẫu đơn và đơn online của Familienkasse",
        labelEn: "Familienkasse forms & online application",
        labelDe: "Formulare und Online-Antrag der Familienkasse",
        url: "https://www.arbeitsagentur.de/familie-und-kinder/downloads-familie-und-kinder/formulare-kindergeld",
      },
      lastChecked: "04.12.2026",
      requiredDocs: [
        "Đơn chính KG 1 + Phụ lục Anlage Kind (mỗi con 1 tờ riêng)",
        "Giấy khai sinh của con (Geburtsurkunde – bản cấp cho mục đích Kindergeld)",
        "Mã số thuế Steuer-ID (11 chữ số) của CẢ người đứng đơn VÀ của con",
        "Bản sao thẻ cư trú (Aufenthaltstitel) — được phép che mã truy cập, màu mắt, chiều cao",
      ],
      sections: [
        {
          title: "1. Đơn chính (KG 1 – Hauptantrag)",
          fields: [
            {
              germanTerm: "Steuerliche Identifikationsnummer",
              viMeaning: "Mã số thuế cá nhân 11 chữ số của người đứng đơn",
              instruction: "Xem trên thư của Bundeszentralamt für Steuern hoặc trên bảng lương Lohnabrechnung; bắt buộc nếu đã được cấp.",
              sample: "12 345 678 901",
            },
            {
              germanTerm: "Familienname, Vorname, Geburtsdatum, Geburtsort",
              viMeaning: "Họ, tên, ngày sinh, nơi sinh của người đứng đơn",
              instruction: "Ghi chính xác như trên hộ chiếu.",
              sample: "NGUYEN, Thi Lan, 12.03.1995, Hanoi",
            },
            {
              germanTerm: "Staatsangehörigkeit",
              viMeaning: "Quốc tịch",
              instruction: "Người không phải công dân EU phải đính kèm bản sao thẻ cư trú (được phép che dãy số truy cập, màu mắt và chiều cao).",
              sample: "vietnamesisch",
            },
            {
              germanTerm: "Familienstand … seit",
              viMeaning: "Tình trạng hôn nhân … từ ngày",
              instruction: "Chọn tình trạng hôn nhân hiện tại và ngày bắt đầu (vd. ngày kết hôn hoặc ly hôn).",
            },
            {
              germanTerm: "Ehepartner(in) / anderer Elternteil im Haushalt",
              viMeaning: "Vợ/chồng hoặc cha/mẹ kia sống chung nhà",
              instruction: "Điền Steuer-ID, họ tên, ngày sinh, quốc tịch của vợ/chồng sống chung hộ gia đình; người này phải ký đồng ý (Einverständniserklärung) ở cuối đơn.",
            },
            {
              germanTerm: "Zahlungsweg: IBAN, BIC, Kontoinhaber(in)",
              viMeaning: "Tài khoản ngân hàng nhận tiền Kindergeld",
              instruction: "Ghi chính xác IBAN 22 ký tự tại Đức; ghi rõ tên chủ tài khoản nếu tài khoản không đứng tên bạn.",
              sample: "DE89 3704 0044 0532 0130 00",
            },
          ],
        },
        {
          title: "2. Tờ phụ lục cho từng con (Anlage Kind)",
          fields: [
            {
              germanTerm: "Steuerliche Identifikationsnummer des Kindes",
              viMeaning: "Mã số thuế Steuer-ID của con",
              instruction: "Trẻ sinh tại Đức sẽ nhận thư Steuer-ID qua bưu điện khoảng 2–4 tuần sau khi đăng ký khai sinh và hộ khẩu.",
            },
            {
              germanTerm: "Angaben zum Kind",
              viMeaning: "Thông tin cơ bản của con",
              instruction: "Họ tên, ngày sinh, nơi sinh, quốc tịch; chỉ điền ô địa chỉ riêng nếu con không sống cùng địa chỉ với bạn (kèm lý do).",
            },
            {
              germanTerm: "Kindschaftsverhältnis",
              viMeaning: "Quan hệ với người nộp đơn",
              instruction: "Chọn leibliches Kind (con ruột), Adoptivkind (con nuôi) hoặc Stiefkind (con riêng của vợ/chồng); khai thêm thông tin cha/mẹ kia nếu không sống chung.",
              sample: "[x] leibliches Kind",
            },
            {
              germanTerm: "Angaben für ein volljähriges Kind",
              viMeaning: "Thông tin cho con từ 18 tuổi trở lên",
              instruction: "Chỉ điền khi con ≥ 18 tuổi: đang học phổ thông/đại học, học nghề Ausbildung, đang chờ chỗ học, số giờ làm thêm…",
            },
            {
              germanTerm: "Leistungen und Tätigkeit im Ausland",
              viMeaning: "Trợ cấp và việc làm ở nước ngoài",
              instruction: "Khai xem trong 5 năm qua có nhận trợ cấp nuôi con từ nước khác hoặc có làm việc ở nước ngoài hay không.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Nộp muộn: mọi tháng quá mốc 6 tháng trước tháng nộp đơn sẽ bị mất vĩnh viễn (§ 70 EStG).",
        "Nộp đơn cho con đang sống tại Việt Nam, hoặc khi chỉ có visa / thẻ cư trú dưới 6 tháng / diện thẻ không đủ điều kiện.",
        "Bỏ trống Steuer-ID của cha/mẹ hoặc của con, hoặc quên gửi kèm bản sao thẻ cư trú (Aufenthaltstitel).",
        "Đơn giấy thiếu tờ Anlage Kind riêng cho từng con, hoặc thiếu chữ ký đồng ý của người vợ/chồng còn lại.",
        "Để thẻ cư trú hết hạn mới đi gia hạn, hoặc không báo khi đổi địa chỉ / gia hạn thẻ / con thay đổi tình trạng học.",
      ],
    },
  },
  {
    id: "to-khai-tro-cap-bab",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền hồ sơ xin trợ cấp học nghề (BAB)",
    englishTitle: "Training allowance (BAB)",
    germanTitle: "Antrag auf Berufsausbildungsbeihilfe (BAB)",
    summary:
      "Giải thích 10 mục trọng tâm khi nộp đơn xin trợ cấp sinh hoạt phí học nghề BAB tại Agentur für Arbeit (định mức ~822 €/tháng + đi lại), áp dụng cả cho học viên Việt Nam diện § 16a AufenthG.",
    seoTitle: "Cách điền đơn xin trợ cấp học nghề BAB ở Đức từng mục (§ 56 SGB III)",
    seoDescription:
      "Hướng dẫn điền tờ khai xin Berufsausbildungsbeihilfe (BAB) tại Agentur für Arbeit cho học viên Ausbildung tại Đức.",
    keywords: [
      "cách điền đơn BAB học nghề Đức",
      "Berufsausbildungsbeihilfe Antrag tiếng Việt",
      "§ 56 SGB III",
      "BAB § 16a AufenthG",
    ],
    laws: ["§ 56 SGB III", "§ 57 SGB III", "§ 60 SGB III", "§ 325 SGB III", "§ 2 Abs. 3 AufenthG"],
    sources: [
      {
        title: "§ 56 SGB III – Berufsausbildungsbeihilfe (BAB)",
        url: "https://www.gesetze-im-internet.de/sgb_3/__56.html",
        tier: "law",
      },
      {
        title: "§ 57 SGB III – Förderungsfähige Berufsausbildung",
        url: "https://www.gesetze-im-internet.de/sgb_3/__57.html",
        tier: "law",
      },
      {
        title: "§ 60 SGB III – Förderungsberechtigter Personenkreis",
        url: "https://www.gesetze-im-internet.de/sgb_3/__60.html",
        tier: "law",
      },
      {
        title: "§ 325 SGB III – Hiệu lực từ tháng nộp đơn (không truy lĩnh tháng trước)",
        url: "https://www.gesetze-im-internet.de/sgb_3/__325.html",
        tier: "law",
      },
      {
        title: "§ 2 Abs. 3 AufenthG – BAB không làm mất điều kiện tự lo sinh hoạt của thẻ cư trú",
        url: "https://www.gesetze-im-internet.de/aufenthg_2004/__2.html",
        tier: "law",
      },
      {
        title: "Bundesagentur für Arbeit – Thông tin & đơn online BAB",
        url: "https://www.arbeitsagentur.de/bildung/ausbildung/berufsausbildungsbeihilfe-bab",
        tier: "official",
      },
      {
        title: "Bundesagentur für Arbeit – Máy tính thử mức tiền BAB (BAB-Rechner)",
        url: "https://www.babrechner.arbeitsagentur.de/",
        tier: "official",
      },
    ],
    relatedGuides: ["bab-bafoeg"],
    vocab: [
      { term: "Berufsausbildungsbeihilfe", article: "die", meaning: "trợ cấp học nghề (BAB)" },
      { term: "Ausbildungsvergütung", article: "die", meaning: "lương học nghề hàng tháng (Brutto)" },
      { term: "Weiterbewilligungsantrag", article: "der", meaning: "đơn xin gia hạn BAB sau mỗi kỳ 18 tháng" },
    ],
    sendingTips: [
      "Nộp trực tuyến qua eServices của Bundesagentur für Arbeit (hệ thống tự hỏi từng bước và báo chính xác giấy tờ cần nộp); mẫu giấy chỉ xin qua tổng đài miễn phí 0800 4 5555 00.",
      "Nhận BAB KHÔNG làm mất điều kiện „tự lo sinh hoạt“ (gesicherter Lebensunterhalt) khi gia hạn thẻ cư trú (§ 2 Abs. 3 AufenthG).",
    ],
    formGuide: {
      authority:
        "Agentur für Arbeit; nộp online qua cổng eServices để hệ thống hướng dẫn từng bước và chỉ ra mẫu phụ lục cần kẹp. Mẫu giấy chỉ cấp qua tổng đài 0800 4 5555 00.",
      whenToSubmit:
        "Nộp TRƯỚC hoặc NGAY khi bắt đầu học nghề: BAB chỉ trả từ tháng nộp đơn, KHÔNG truy lĩnh các tháng trước (§ 325 SGB III). Thường duyệt theo kỳ 18 tháng rồi nộp đơn gia hạn tiếp. Nên tính thử trước bằng BAB-Rechner.",
      whoSubmits:
        "Azubi học nghề kép trong doanh nghiệp (nghề được công nhận, kể cả điều dưỡng) có hợp đồng đào tạo, thường là lần học nghề đầu tiên, không ở cùng cha mẹ (từ 18 tuổi ở riêng là đủ; dưới 18 tuổi thì đường đi về từ nhà cha mẹ > 2 giờ) và lương + thu nhập cha mẹ không đủ định mức (~822 €/tháng + chi phí đi lại). Áp dụng mọi quốc tịch, kể cả thẻ § 16a AufenthG (trừ Aufenthaltsgestattung; Duldung chỉ sau 15 tháng, § 60 SGB III). Học nghề ở trường (schulische Ausbildung) không có BAB mà xem BAföG.",
      officialLink: {
        label: "BAB: thông tin, đơn online và máy tính thử BAB",
        labelEn: "BAB: info, online application & BAB calculator",
        labelDe: "BAB: Informationen, Online-Antrag und Rechner",
        url: "https://www.arbeitsagentur.de/bildung/ausbildung/berufsausbildungsbeihilfe-bab",
      },
      lastChecked: "04.12.2026",
      requiredDocs: [
        "Hợp đồng học nghề (Berufsausbildungsvertrag) đã đăng ký IHK/HWK + giấy Bescheinigung der Ausbildungsstätte do công ty điền",
        "Hợp đồng thuê nhà (Mietvertrag) + giấy đăng ký hộ khẩu (Meldebestätigung)",
        "Bản sao thẻ cư trú (Aufenthaltstitel § 16a…)",
        "Tờ khai thu nhập của cha mẹ (Erklärung zum Einkommen) kèm chứng minh thu nhập (kể cả khi cha mẹ ở Việt Nam)",
      ],
      sections: [
        {
          title: "1. Thông tin cá nhân (Persönliche Daten)",
          fields: [
            {
              germanTerm: "Persönliche Daten, Staatsangehörigkeit",
              viMeaning: "Họ tên, ngày sinh, địa chỉ, hôn nhân, quốc tịch",
              instruction: "Điền khớp với hộ chiếu và giấy Anmeldung.",
              sample: "vietnamesisch",
            },
            {
              germanTerm: "Bankverbindung (IBAN)",
              viMeaning: "Số tài khoản ngân hàng của bạn",
              instruction: "Tài khoản Girokonto đứng tên bạn để Agentur für Arbeit chuyển tiền hàng tháng.",
            },
            {
              germanTerm: "Aufenthaltsgestattung / Duldung",
              viMeaning: "Giấy chờ tị nạn / Tạm dung",
              instruction: "Người có thẻ cư trú học nghề § 16a AufenthG chọn „nein“ ở câu hỏi này.",
              sample: "[x] nein",
            },
          ],
        },
        {
          title: "2. Thông tin khoá học nghề (Ausbildung)",
          fields: [
            {
              germanTerm: "Berufsausbildung als",
              viMeaning: "Tên nghề đào tạo",
              instruction: "Ghi đúng tên nghề bằng tiếng Đức như trên hợp đồng Ausbildung.",
              sample: "Pflegefachfrau / Fachkraft für Gastronomie",
            },
            {
              germanTerm: "Ausbildungsstätte, Ausbildungsbeginn, Ausbildungsende",
              viMeaning: "Cơ sở đào tạo, ngày bắt đầu và ngày kết thúc",
              instruction: "Tên & địa chỉ công ty đào tạo; ngày bắt đầu và kết thúc ghi trên hợp đồng.",
              sample: "01.09.2026 – 31.08.2029",
            },
            {
              germanTerm: "Frühere Berufsausbildung, Schulen, Studium",
              viMeaning: "Bằng cấp, trường học trước đây",
              instruction: "Khai trung thực cả bằng đại học hoặc trung cấp đã học ở Việt Nam; Agentur sẽ xem xét đây có còn là lần đào tạo đầu tiên (Erstausbildung) được hỗ trợ hay không.",
            },
          ],
        },
        {
          title: "3. Nơi ở, thu nhập, cha mẹ (Wohnen, Einkommen, Eltern)",
          fields: [
            {
              germanTerm: "Wohnung während der Ausbildung",
              viMeaning: "Chỗ ở trong thời gian học nghề",
              instruction: "Bạn có sống ở nhà cha mẹ không (thường chọn „nein“), ở địa chỉ nào và từ bao giờ.",
              sample: "[x] nein",
            },
            {
              germanTerm: "Ausbildungsvergütung",
              viMeaning: "Lương học nghề (Brutto)",
              instruction: "Điền mức lương Brutto theo từng năm học; công ty đào tạo sẽ điền xác nhận trên tờ „Bescheinigung der Ausbildungsstätte“.",
              sample: "1. Jahr: 1.190 € brutto · 2. Jahr: 1.250 € · 3. Jahr: 1.350 €",
            },
            {
              germanTerm: "Angaben zu Vater und Mutter",
              viMeaning: "Thông tin cha và mẹ (kể cả ở Việt Nam)",
              instruction: "Ghi tên, ngày sinh, địa chỉ của cha mẹ (cả khi sống tại Việt Nam). Cha mẹ khai thu nhập trên tờ „Erklärung zum Einkommen“ kèm giấy tờ chứng minh thu nhập tại nước ngoài.",
            },
            {
              germanTerm: "Fahrkosten",
              viMeaning: "Chi phí đi lại",
              instruction: "Khai chi phí đi lại giữa nhà – công ty – trường nghề (vd. Deutschlandticket) và quyền tính 1 chuyến về thăm gia đình mỗi tháng.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Nộp đơn sau khi đã bắt đầu học nghề: các tháng trước tháng nộp đơn bị mất hoàn toàn (§ 325 SGB III).",
        "Tưởng người nước ngoài hoặc người có thẻ học nghề § 16a không được nhận BAB (hoặc sợ ảnh hưởng thẻ cư trú).",
        "Nộp đơn BAB cho học nghề thuần trường học (schulische Ausbildung — trường hợp đó phải xin BAföG).",
        "Không khai bằng cấp trước đó ở Việt Nam, hoặc thiếu giấy chứng minh thu nhập của cha mẹ ở nước ngoài.",
        "Không báo ngay khi chuyển nhà, đổi công ty đào tạo hay dừng học dẫn đến phải hoàn trả tiền nhận thừa.",
      ],
    },
  },
  {
    id: "to-khai-rundfunkbeitrag",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền tờ khai phí truyền hình: Đăng ký & Xin miễn",
    englishTitle: "Broadcasting fee: registering & exemption",
    germanTitle: "Rundfunkbeitrag: Anmeldung und Befreiung",
    summary:
      "Cách điền biểu mẫu Beitragsservice (ARD ZDF) với mức 2026 là 18,36 €/tháng (55,08 €/quý): đăng ký mới, báo ở chung WG để khỏi đóng trùng, hoặc nộp đơn xin miễn cho người nhận BAföG/BAB.",
    seoTitle: "Cách điền tờ khai Rundfunkbeitrag: Đăng ký, gộp phòng & xin miễn phí (BAföG/BAB)",
    seoDescription:
      "Hướng dẫn điền tờ khai ARD ZDF Beitragsservice cho người mới sang Đức: Anmeldung, gộp mã Beitragsnummer và xin miễn Befreiung theo § 4 RBStV.",
    keywords: [
      "điền tờ khai Rundfunkbeitrag",
      "xin miễn phí truyền hình Đức BAföG BAB",
      "§ 4 RBStV Befreiung",
    ],
    laws: ["§ 2 RBStV", "§ 4 RBStV", "§ 7 RBStV"],
    sources: [
      {
        title: "§ 2 RBStV – Nghĩa vụ đóng phí theo căn hộ (1 suất/căn hộ)",
        url: "https://www.gesetze-bayern.de/Content/Document/RBeitrStV-2",
        tier: "law",
      },
      {
        title: "§ 4 RBStV – Miễn & giảm phí (BAföG, BAB, Bürgergeld)",
        url: "https://www.gesetze-bayern.de/Content/Document/RBeitrStV-4",
        tier: "law",
      },
      {
        title: "§ 7 RBStV – Thời điểm bắt đầu & kết thúc nghĩa vụ đóng phí",
        url: "https://www.gesetze-bayern.de/Content/Document/RBeitrStV-7",
        tier: "law",
      },
      {
        title: "ARD ZDF Deutschlandradio Beitragsservice – Trang chủ chính thức",
        url: "https://www.rundfunkbeitrag.de/",
        tier: "official",
      },
      {
        title: "Beitragsservice – Cổng nộp đơn xin miễn / giảm phí trực tuyến",
        url: "https://www.rundfunkbeitrag.de/buergerinnen-und-buerger/formulare/befreiung-oder-ermaessigung-beantragen",
        tier: "official",
      },
    ],
    relatedGuides: ["rundfunkbeitrag"],
    vocab: [
      { term: "Beitragsservice", article: "der", meaning: "cơ quan thu phí truyền hình ARD ZDF" },
      { term: "Befreiung", article: "die", meaning: "sự miễn đóng phí" },
      { term: "Beitragsnummer", article: "die", meaning: "mã số đóng phí 9 chữ số" },
    ],
    sendingTips: [
      "Ở chung WG: chỉ 1 người đăng ký và đóng; những người khác trả lời thư của Beitragsservice bằng mã Beitragsnummer 9 số của người đó, tuyệt đối không đăng ký mới.",
      "Xin miễn phí theo § 4 RBStV (BAföG/BAB) chỉ có hiệu lực cho bản thân người nộp đơn (và vợ/chồng, con), KHÔNG miễn thay cho bạn ở chung WG; được xin tính lùi tối đa 3 năm nếu có đủ quyết định Bescheid.",
    ],
    formGuide: {
      authority:
        "ARD ZDF Deutschlandradio Beitragsservice, 50656 Köln; nhanh và tiện nhất là điền biểu mẫu trực tuyến miễn phí trên rundfunkbeitrag.de.",
      whenToSubmit:
        "18,36 €/căn hộ/tháng (2026), tính từ tháng dọn vào (§ 7 RBStV). Nếu phớt lờ thư của Beitragsservice sẽ bị đăng ký tự động và truy thu ngược về ngày dọn vào. Nộp đơn xin miễn ngay khi có Bescheid BAföG/BAB (có thể xin tính lùi tối đa 3 năm).",
      whoSubmits:
        "Mỗi căn hộ đóng 1 lần, không tính theo đầu người (§ 2 RBStV). Người nhận BAföG hoặc BAB không sống cùng cha mẹ được miễn phí (§ 4 RBStV); sinh viên quốc tế tự túc thường không được miễn theo diện khó khăn.",
      officialLink: {
        label: "Biểu mẫu của Beitragsservice (đăng ký, xin miễn, huỷ)",
        labelEn: "Beitragsservice forms (register, exempt, deregister)",
        labelDe: "Formulare des Beitragsservice (Anmeldung, Befreiung, Abmeldung)",
        url: "https://www.rundfunkbeitrag.de/buergerinnen-und-buerger/formulare",
      },
      lastChecked: "04.12.2026",
      requiredDocs: [
        "Thư mời đăng ký có mã Aktenzeichen (nếu nhận qua bưu điện)",
        "Mã Beitragsnummer 9 số của bạn cùng phòng (nếu báo ở chung WG không phải đóng riêng)",
        "Bản sao rõ nét quyết định duyệt (Bewilligungsbescheid) BAföG / BAB / Bürgergeld (chỉ gửi bản photo, KHÔNG gửi bản gốc)",
      ],
      sections: [
        {
          title: "1. Đăng ký căn hộ mới (Neuanmeldung einer Wohnung)",
          fields: [
            {
              germanTerm: "Allgemeine Angaben",
              viMeaning: "Thông tin cá nhân (viết chữ IN HOA)",
              instruction: "Frau/Herr, họ, tên, ngày sinh; điền bằng chữ in hoa (Blockbuchstaben) rõ nét.",
              sample: "NGUYEN, THI LAN, 15.03.2001",
            },
            {
              germanTerm: "Anmeldung zum (Monat Jahr)",
              viMeaning: "Đăng ký từ tháng/năm nào",
              instruction: "Ghi tháng và năm bạn dọn vào căn hộ.",
              sample: "11 2026",
            },
            {
              germanTerm: "Folgende Wohnung möchte ich anmelden",
              viMeaning: "Địa chỉ căn hộ cần đăng ký",
              instruction: "Ghi đầy đủ địa chỉ căn hộ, thêm số căn hộ hoặc dãy nhà (Wohnungs-Nr., Hinterhaus) nếu có. Nếu ở WG đã có người đóng thì chọn mục trả lời „Für diese Wohnung wird bereits ein Beitrag gezahlt“ thay vì đăng ký mới.",
              sample: "WOHNUNGS-NR. 5, HINTERHAUS",
            },
            {
              germanTerm: "Zahlungsweise",
              viMeaning: "Chu kỳ đóng tiền",
              instruction: "Mặc định đóng 3 tháng một lần (55,08 €), hoặc chọn trả trước nửa năm / cả năm.",
            },
            {
              germanTerm: "SEPA-Lastschriftmandat",
              viMeaning: "Uỷ quyền trừ tiền tự động",
              instruction: "Ghi IBAN và ký tên chủ tài khoản nếu muốn Beitragsservice tự trừ đúng kỳ để không bị quên và phạt chậm trả.",
            },
          ],
        },
        {
          title: "2. Xin miễn phí truyền hình (Befreiung – BAföG, BAB)",
          fields: [
            {
              germanTerm: "Befreiungsgrund",
              viMeaning: "Lý do xin miễn đóng phí",
              instruction: "Chọn đúng mục nhận BAföG hoặc Berufsausbildungsbeihilfe (BAB), không sống cùng cha mẹ.",
            },
            {
              germanTerm: "Nachweis",
              viMeaning: "Giấy tờ chứng minh đính kèm",
              instruction: "Đính kèm bản sao rõ ràng của quyết định duyệt (Bescheid) hoặc giấy xác nhận của cơ quan; tuyệt đối KHÔNG gửi bản gốc.",
            },
            {
              germanTerm: "Beitragsnummer",
              viMeaning: "Mã đóng phí của bạn (nếu đã có)",
              instruction: "Ghi dãy 9 chữ số in trên các thư trước đó của Beitragsservice.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Hai người sống trong cùng một WG đều đăng ký mới và phải đóng trùng 2 suất phí.",
        "Bỏ qua không trả lời thư của Beitragsservice nên bị đăng ký tự động và truy thu ngược về ngày dọn vào.",
        "Rời khỏi nước Đức mà quên huỷ đăng ký (Abmeldung): phí vẫn chạy tới hết tháng Beitragsservice nhận được thông báo huỷ.",
        "Tưởng rằng việc một người trong WG được miễn đóng phí sẽ miễn luôn cho cả nhà WG.",
        "Gửi bản gốc Bescheid, nộp đơn xin miễn khi chưa có Bescheid, hoặc quên xin gia hạn miễn khi Bescheid cũ hết hạn.",
      ],
    },
  },
  {
    id: "to-khai-krankenkasse",
    category: "to-khai",
    format: "form-guide",
    title: "Hướng dẫn điền đơn đăng ký bảo hiểm y tế nhà nước (Krankenkasse)",
    englishTitle: "Joining a statutory health insurer (Krankenkasse)",
    germanTitle: "Mitgliedschaftsantrag gesetzliche Krankenkasse (GKV)",
    summary:
      "Giải thích 11 ô khi đăng ký bảo hiểm y tế công (TK, AOK, Barmer, DAK…) kèm đủ mốc năm 2026: mức phí 14,6 % + ~2,9 %, ngưỡng Azubi 325 €, bảo hiểm gia đình miễn phí 565 €/603 € và quy định M10 điện tử.",
    seoTitle: "Cách điền đơn đăng ký bảo hiểm y tế công Đức (GKV Krankenkasse) – § 175 SGB V",
    seoDescription:
      "Hướng dẫn điền tờ khai Mitgliedschaftsantrag đăng ký bảo hiểm y tế bắt buộc (AOK, TK, Barmer, DAK) bằng tiếng Việt kèm số liệu 2026.",
    keywords: [
      "đăng ký bảo hiểm y tế Đức Krankenkasse",
      "Mitgliedschaftsantrag GKV tiếng Việt",
      "§ 175 SGB V",
      "Familienversicherung 2026 565 Euro",
    ],
    laws: ["§ 5 SGB V", "§ 8 SGB V", "§ 10 SGB V", "§ 175 SGB V", "§ 199a SGB V", "§ 20 SGB IV"],
    sources: [
      {
        title: "§ 5 SGB V – Versicherungspflicht (nghĩa vụ bảo hiểm bắt buộc)",
        url: "https://www.gesetze-im-internet.de/sgb_5/__5.html",
        tier: "law",
      },
      {
        title: "§ 175 SGB V – Wahl der Krankenkasse (quyền tự chọn hãng & mốc 2 tuần / 12 tháng)",
        url: "https://www.gesetze-im-internet.de/sgb_5/__175.html",
        tier: "law",
      },
      {
        title: "§ 8 SGB V – Befreiung von der Versicherungspflicht (hạn 3 tháng sinh viên chọn PKV)",
        url: "https://www.gesetze-im-internet.de/sgb_5/__8.html",
        tier: "law",
      },
      {
        title: "§ 10 SGB V – Familienversicherung (bảo hiểm gia đình miễn phí)",
        url: "https://www.gesetze-im-internet.de/sgb_5/__10.html",
        tier: "law",
      },
      {
        title: "§ 199a SGB V – Thông báo bảo hiểm điện tử M10 gửi trường đại học",
        url: "https://www.gesetze-im-internet.de/sgb_5/__199a.html",
        tier: "law",
      },
      {
        title: "§ 20 SGB IV – Ngưỡng lương Azubi ≤ 325 €/tháng chủ trả toàn bộ phí",
        url: "https://www.gesetze-im-internet.de/sgb_4/__20.html",
        tier: "law",
      },
      {
        title: "Bundesgesundheitsministerium – Mức đóng bảo hiểm y tế năm 2026",
        url: "https://www.bundesgesundheitsministerium.de/beitraege",
        tier: "official",
      },
      {
        title: "GKV-Spitzenverband – Danh sách toàn bộ Krankenkasse và phụ phí Zusatzbeitrag",
        url: "https://www.gkv-spitzenverband.de/service/krankenkassenliste/krankenkassen.jsp",
        tier: "official",
      },
    ],
    relatedGuides: ["krankenversicherung"],
    vocab: [
      { term: "Zusatzbeitrag", article: "der", meaning: "phụ phí riêng của từng hãng bảo hiểm (trung bình ~2,9 % năm 2026)" },
      { term: "Betriebsnummer", article: "die", meaning: "mã số 8 chữ số của doanh nghiệp sử dụng lao động" },
      { term: "Familienversicherung", article: "die", meaning: "bảo hiểm gia đình miễn phí cho vợ/chồng/con ở Đức" },
      { term: "Gesundheitskarte", article: "die", meaning: "thẻ bảo hiểm y tế có chip và ảnh (eGK)" },
    ],
    sendingTips: [
      "Từ năm 2021 không còn giấy Mitgliedsbescheinigung bản giấy — hãng bảo hiểm sẽ tự báo điện tử cho chủ lao động hoặc gửi thông báo M10 điện tử cho trường đại học.",
      "Bạn phải báo tên Krankenkasse đã chọn cho chủ lao động chậm nhất trong vòng 2 tuần sau ngày bắt đầu làm việc, nếu không chủ sẽ tự đăng ký bạn vào một hãng khác.",
    ],
    formGuide: {
      authority:
        "Hãng Krankenkasse công bạn tự chọn (TK, AOK, Barmer, DAK, HKK…); mỗi hãng có mẫu đăng ký online riêng. Hãng tự báo điện tử cho chủ lao động (bỏ giấy Mitgliedsbescheinigung từ 2021) hoặc gửi M10 cho trường đại học.",
      whenToSubmit:
        "Báo cho chủ lao động tên Kasse bạn chọn ngay, chậm nhất 2 tuần sau khi bắt đầu đi làm; thời gian gắn bó tối thiểu 12 tháng (§ 175 SGB V). Mức đóng 2026: 14,6 % lương + phụ phí riêng Zusatzbeitrag (trung bình ~2,9 %), người lao động và chủ chia đôi; Azubi lương đến 325 €/tháng thì chủ trả 100 % (§ 20 SGB IV).",
      whoSubmits:
        "Người đi làm và Azubi có lương (bắt buộc theo § 5 SGB V); sinh viên dưới 30 tuổi tại đại học Đức (muốn sang bảo hiểm tư PKV phải xin miễn trong 3 tháng và KHÔNG đổi lại được trong suốt thời gian học, § 8 SGB V). Vợ/chồng, con sống ở Đức có thu nhập thấp (2026: tối đa 565 €/tháng, hoặc 603 € nếu làm Minijob) được bảo hiểm gia đình miễn phí (§ 10 SGB V); người thân sống ở Việt Nam không được.",
      officialLink: {
        label: "Danh sách mọi Krankenkasse và mức phụ phí Zusatzbeitrag",
        labelEn: "List of all statutory Krankenkassen & extra rates",
        labelDe: "Liste aller Krankenkassen mit Zusatzbeiträgen",
        url: "https://www.gkv-spitzenverband.de/service/krankenkassenliste/krankenkassen.jsp",
      },
      lastChecked: "04.12.2026",
      requiredDocs: [
        "Hộ chiếu + thẻ cư trú / visa",
        "Hợp đồng lao động / hợp đồng học nghề (kèm mã Betriebsnummer 8 chữ số của công ty) hoặc giấy báo nhập học đại học",
        "Ảnh chân dung màu (bắt buộc từ 15 tuổi trở lên) để in thẻ bảo hiểm điện tử eGK",
        "Số tài khoản IBAN (nếu là sinh viên tự đóng hàng tháng)",
      ],
      sections: [
        {
          title: "1. Thành viên (Mitgliedschaft)",
          fields: [
            {
              germanTerm: "Beginn der Mitgliedschaft",
              viMeaning: "Ngày bắt đầu hiệu lực bảo hiểm",
              instruction: "Ghi trùng ngày đầu tiên đi làm, học nghề hoặc ngày bắt đầu học kỳ.",
              sample: "01.09.2026",
            },
            {
              germanTerm: "Status",
              viMeaning: "Diện tham gia bảo hiểm",
              instruction: "Chọn Arbeitnehmer/in (người lao động), Auszubildende/r (Azubi) hoặc Student/in (sinh viên).",
            },
            {
              germanTerm: "Anlass der Mitgliedschaft",
              viMeaning: "Lý do đăng ký mới",
              instruction: "Ví dụ lần đầu bắt đầu đi làm hoặc học nghề tại Đức.",
              sample: "Ich nehme erstmals eine Beschäftigung in Deutschland auf.",
            },
          ],
        },
        {
          title: "2. Thông tin cá nhân (Persönliche Angaben)",
          fields: [
            {
              germanTerm: "Name, Vorname, Geburtsname, Geburtsdatum, Geburtsort, Geburtsland",
              viMeaning: "Họ, tên, họ khai sinh, ngày/nơi/nước sinh",
              instruction: "Điền khớp hoàn toàn với hộ chiếu.",
              sample: "NGUYEN, Thi Lan, 15.03.2001, Nam Định, Vietnam",
            },
            {
              germanTerm: "Staatsangehörigkeit",
              viMeaning: "Quốc tịch",
              instruction: "Ghi bằng tiếng Đức.",
              sample: "vietnamesisch",
            },
            {
              germanTerm: "Rentenversicherungsnummer / Sozialversicherungsnummer",
              viMeaning: "Số bảo hiểm hưu trí / bảo hiểm xã hội",
              instruction: "Nếu mới sang Đức lần đầu chưa có: đánh dấu „keine“ (chưa có), hãng bảo hiểm sẽ tự xin cấp giúp — tuyệt đối KHÔNG đoán hay điền số khác.",
            },
            {
              germanTerm: "Lichtbild",
              viMeaning: "Ảnh thẻ màu cho thẻ bảo hiểm",
              instruction: "Bắt buộc nộp ảnh màu với mọi người từ 15 tuổi trở lên để in thẻ eGK.",
            },
          ],
        },
        {
          title: "3. Chủ lao động, bảo hiểm trước đây và gia đình (Arbeitgeber, Vorversicherung, Familie)",
          fields: [
            {
              germanTerm: "Angaben zum Arbeitgeber",
              viMeaning: "Thông tin công ty sử dụng lao động",
              instruction: "Tên, địa chỉ công ty, mã Betriebsnummer (8 chữ số — hỏi bộ phận nhân sự) và ngày bắt đầu làm việc.",
            },
            {
              germanTerm: "Bisherige Krankenversicherung",
              viMeaning: "Bảo hiểm y tế trước đây",
              instruction: "Nếu mới từ Việt Nam sang Đức: chọn „im Ausland versichert“ hoặc „bisher im Ausland gelebt“.",
            },
            {
              germanTerm: "Familienversicherung",
              viMeaning: "Bảo hiểm gia đình miễn phí",
              instruction: "Muốn thêm vợ/chồng hoặc con đang sống tại Đức (thu nhập 2026 ≤ 565 €/tháng hoặc ≤ 603 € Minijob): điền tờ phụ lục riêng cho từng người.",
            },
            {
              germanTerm: "Hochschule (Meldung nach § 199a SGB V)",
              viMeaning: "Thông báo điện tử cho trường đại học",
              instruction: "Sinh viên cần cung cấp mã số định danh của trường (Absendernummer) để Kasse gửi xác nhận bảo hiểm điện tử M10 cho trường trước khi nhập học.",
            },
          ],
        },
      ],
      commonMistakes: [
        "Không báo cho chủ lao động tên Krankenkasse đã chọn trong vòng 2 tuần sau khi vào làm.",
        "Ngồi chờ hoặc đi đòi tờ giấy Mitgliedsbescheinigung (từ 2021 thủ tục này đã chuyển hoàn toàn sang điện tử).",
        "Sinh viên xin miễn bảo hiểm công để mua bảo hiểm tư (PKV) mà không biết quyết định này không thể đảo ngược, hoặc bỏ lỡ hạn 3 tháng.",
        "Khai thêm vợ/chồng hoặc con đang sống ở Việt Nam vào bảo hiểm gia đình, hoặc người thân có thu nhập vượt ngưỡng 565 €/603 €.",
        "Quên tải ảnh màu lên làm thẻ eGK, hoặc điền nhầm mã số bảo hiểm xã hội.",
      ],
    },
  },
];
