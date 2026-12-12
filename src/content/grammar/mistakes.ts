import type { GrammarMistake } from "./types";

/** Lỗi người Việt hay mắc: câu sai → câu đúng → vì sao hay sai. Mỗi bài 2–3 lỗi (khoá = slug của bài). */
const m = (wrong: string, right: string, why: string): GrammarMistake => ({ wrong, right, why });

export const GRAMMAR_MISTAKES: Record<string, GrammarMistake[]> = {
  // ── A1 ──
  "dong-tu-co-ban-sein-va-haben": [
    m("Ich habe 25 Jahre alt.", "Ich bin 25 Jahre alt.", "Tiếng Việt nói „tôi 25 tuổi“ không có động từ nên dễ chọn nhầm *haben*. Tiếng Đức nói tuổi bằng **sein**."),
    m("Ich müde.", "Ich bin müde.", "„Tôi mệt“ trong tiếng Việt không cần động từ; câu tiếng Đức **luôn phải có** động từ chia."),
    m("Ich bin Hunger.", "Ich habe Hunger.", "*Hunger, Durst, Angst, Zeit* là danh từ → đi với **haben**. Muốn dùng *sein* thì phải là tính từ: *Ich bin hungrig*."),
  ],
  "thi-hien-tai-praesens": [
    m("Ich bin lernen Deutsch.", "Ich lerne gerade Deutsch.", "Bắt chước *I am learning* của tiếng Anh. Tiếng Đức không có thì tiếp diễn, chỉ cần Präsens, thêm **gerade** nếu muốn nhấn mạnh."),
    m("Er wohnen in Berlin.", "Er wohnt in Berlin.", "Động từ tiếng Việt không đổi theo người nên hay để nguyên thể. Ngôi er/sie/es phải có đuôi **-t**."),
    m("Ich habe seit zwei Jahren Deutsch gelernt.", "Ich lerne seit zwei Jahren Deutsch.", "„Đã học được hai năm“ nghe như quá khứ, nhưng việc vẫn đang tiếp tục → **Präsens + seit**."),
  ],
  "menh-de-chinh-vi-tri-1-va-chu-ngu": [
    m("Heute ich gehe in die Schule.", "Heute gehe ich in die Schule.", "Dịch từng chữ „Hôm nay tôi đi…“. Trong tiếng Đức động từ phải ở **Vị trí 2**, chủ ngữ lùi ra sau."),
    m("Ich heute arbeite.", "Ich arbeite heute.", "„Tôi hôm nay làm việc“ đúng trong tiếng Việt, nhưng tiếng Đức không cho gì chen giữa Vị trí 1 và động từ."),
    m("Wenn du kommst, ich mache Essen.", "Wenn du kommst, mache ich Essen.", "Cả mệnh đề phụ là Vị trí 1, nên sau dấu phẩy phải là **động từ**."),
  ],
  "dat-cau-hoi-trong-tieng-duc": [
    m("Du kommst woher?", "Woher kommst du?", "Tiếng Việt để từ hỏi ở cuối („Bạn đến từ đâu?“). Tiếng Đức đưa từ để hỏi lên **đầu câu**."),
    m("Was du machst?", "Was machst du?", "Sau từ để hỏi vẫn phải là động từ ở Vị trí 2, rồi mới tới chủ ngữ."),
    m("Trinkst du keinen Kaffee? – Ja, ich trinke Kaffee.", "Trinkst du keinen Kaffee? – Doch, ich trinke Kaffee.", "Tiếng Việt trả lời „Có chứ“. Phản bác một câu hỏi phủ định trong tiếng Đức phải dùng **Doch**."),
  ],
  "danh-tu-va-giong-der-die-das": [
    m("Der Auto ist neu.", "Das Auto ist neu.", "Tiếng Việt không có giống nên dễ dùng *der* cho mọi thứ. Học danh từ luôn kèm mạo từ: **das Auto**."),
    m("Die Mädchen ist nett.", "Das Mädchen ist nett.", "Đoán theo nghĩa „con gái“ là sai: đuôi **-chen** luôn là **das**."),
    m("Ich kaufe brot.", "Ich kaufe Brot.", "Tiếng Việt chỉ viết hoa tên riêng. Tiếng Đức viết hoa **mọi** danh từ, kể cả giữa câu."),
  ],
  "mao-tu-xac-dinh-va-khong-xac-dinh": [
    m("Ich habe Auto.", "Ich habe ein Auto.", "„Tôi có xe“ không cần từ „một“. Danh từ đếm được số ít trong tiếng Đức thường **phải có mạo từ**."),
    m("Das sind eine Bücher.", "Das sind Bücher.", "*ein/eine* nghĩa là „một“ nên **không có số nhiều**; số nhiều không xác định thì bỏ trống."),
    m("Sonne scheint.", "Die Sonne scheint.", "Vật duy nhất, ai cũng biết → vẫn cần mạo từ xác định **die**."),
  ],
  "so-nhieu-danh-tu": [
    m("Ich habe zwei Kind.", "Ich habe zwei Kinder.", "„Hai con“ — danh từ tiếng Việt không đổi. Trong tiếng Đức từ hai trở lên phải dùng **dạng số nhiều**."),
    m("viele Lehrerinen", "viele Lehrerinnen", "Danh từ nữ đuôi **-in** phải gấp đôi chữ n: **-innen**."),
    m("Das kostet fünf Euros.", "Das kostet fünf Euro.", "Ngược lại, đơn vị tiền sau con số giữ nguyên: *fünf **Euro***, *zehn **Cent***."),
  ],
  "mao-tu-phu-dinh-kein-va-nullartikel": [
    m("Ich habe nicht Geld.", "Ich habe kein Geld.", "Tiếng Việt chỉ có một chữ „không“. Phủ định danh từ không có mạo từ hoặc đi với *ein* → **kein**."),
    m("Ich bin ein Student.", "Ich bin Student.", "Nói nghề nghiệp, thân phận sau *sein* thì **không dùng mạo từ**, khác với tiếng Anh *I am a student*."),
    m("Ich fahre in Schweiz.", "Ich fahre in die Schweiz.", "Đa số tên nước không có mạo từ, nhưng *die Schweiz, die Türkei, die USA* thì **bắt buộc có**."),
  ],
  "bon-cach-trong-tieng-duc-va-nominativ": [
    m("Das ist meinen Bruder.", "Das ist mein Bruder.", "Hay tưởng danh từ đứng sau động từ luôn là tân ngữ. Sau **sein, werden, bleiben, heißen** vẫn là Nominativ."),
    m("Den Zug kommt gleich.", "Der Zug kommt gleich.", "Cái gì đang đến? → *der Zug* là chủ ngữ → **Nominativ**."),
    m("Meine Eltern wohnt in Hanoi.", "Meine Eltern wohnen in Hanoi.", "Động từ chia theo chủ ngữ: *Eltern* là số nhiều → **wohnen**."),
  ],
  "cach-4-akkusativ": [
    m("Ich habe ein Bruder.", "Ich habe einen Bruder.", "Tiếng Việt không đổi từ theo vai trò trong câu. Giống đực làm tân ngữ: ein → **einen**."),
    m("Ich sehe der Mann.", "Ich sehe den Mann.", "Hỏi *Wen sehe ich?* → Akkusativ: der → **den**."),
    m("Das ist für mein Vater.", "Das ist für meinen Vater.", "Giới từ **für** luôn kéo theo Akkusativ, dù câu có động từ *sein*."),
  ],
  "dong-tu-manh-doi-nguyen-am": [
    m("Er fahrt nach Berlin.", "Er fährt nach Berlin.", "Nhớ thêm đuôi -t nhưng quên đổi **a → ä** ở ngôi du và er/sie/es."),
    m("Ihr spricht gut Deutsch.", "Ihr sprecht gut Deutsch.", "Ngôi **ihr** cũng có đuôi -t nhưng không bao giờ đổi nguyên âm."),
    m("Du nehmst den Bus.", "Du nimmst den Bus.", "*nehmen* đổi cả phụ âm: du **nimmst**, er **nimmt**."),
  ],
  "dong-tu-khuyet-thieu-modalverben": [
    m("Ich muss gehe nach Hause.", "Ich muss nach Hause gehen.", "Dịch „tôi phải đi về nhà“ theo thứ tự từng chữ. Động từ thứ hai giữ nguyên thể và đứng **cuối câu**."),
    m("Er kannt gut kochen.", "Er kann gut kochen.", "Modalverb ở ngôi er/sie/es **không có đuôi -t**: kann, muss, will, darf, soll."),
    m("Du musst hier nicht rauchen. (ý: cấm hút thuốc)", "Du darfst hier nicht rauchen.", "*nicht müssen* = không cần; muốn nói „không được“ thì dùng **nicht dürfen**."),
  ],
  "dong-tu-tach-va-khong-tach": [
    m("Ich aufstehe um 6 Uhr.", "Ich stehe um 6 Uhr auf.", "Từ điển ghi liền *aufstehen* nên dễ dùng nguyên khối. Khi chia, tiền tố phải tách ra **cuối câu**."),
    m("Ich rufe an dich.", "Ich rufe dich an.", "Để tiền tố ngay sau động từ như *call up* là sai: **an** đứng sau cả tân ngữ."),
    m("Ich muss um 6 Uhr stehe auf.", "Ich muss um 6 Uhr aufstehen.", "Có Modalverb rồi thì động từ tách **viết liền lại** ở nguyên thể."),
  ],
  "mao-tu-so-huu-possessivartikel": [
    m("Das ist Anna und sein Mann.", "Das ist Anna und ihr Mann.", "Chọn gốc theo **người sở hữu** (Anna → *ihr*), không theo người chồng."),
    m("Mein Mutter wohnt in Hanoi.", "Meine Mutter wohnt in Hanoi.", "Tiếng Việt „của tôi“ không đổi. Trước danh từ giống cái phải thêm **-e**."),
    m("Ist das eure Auto?", "Ist das euer Auto?", "*das Auto* ở Nominativ không có đuôi → **euer**; chỉ bỏ chữ e giữa khi có thêm đuôi (*eure Wohnung*)."),
  ],
  "cach-3-dativ": [
    m("Ich helfe dich.", "Ich helfe dir.", "„Giúp bạn“ nghe như tân ngữ trực tiếp, nhưng **helfen, danken, gefallen, gehören** luôn đi với Dativ."),
    m("Ich fahre mit den Bus.", "Ich fahre mit dem Bus.", "**mit** luôn + Dativ: der Bus → **dem** Bus."),
    m("Ich spiele mit den Kinder.", "Ich spiele mit den Kindern.", "Ở Dativ số nhiều, chính danh từ cũng phải thêm **-n**."),
  ],
  "dai-tu-nhan-xung-personalpronomen": [
    m("Ich liebe du.", "Ich liebe dich.", "„Bạn“ trong tiếng Việt đứng đâu cũng vậy; tiếng Đức phải đổi: du → **dich** (Akk) → **dir** (Dat)."),
    m("Der Tisch ist neu. Es war teuer.", "Der Tisch ist neu. Er war teuer.", "„Nó“ không phải lúc nào cũng là *es*: đồ vật theo giống của danh từ, *der Tisch* → **er**."),
    m("Können sie mir helfen? (nói với người lạ)", "Können Sie mir helfen?", "Viết thường *sie* nghĩa là „họ“. Ngôi lịch sự luôn viết hoa: **Sie, Ihnen, Ihr**."),
  ],
  "tong-quan-gioi-tu-va-gop-mao-tu": [
    m("Ich fahre mit Auto.", "Ich fahre mit dem Auto.", "„Đi bằng ô tô“ không có mạo từ, nhưng tiếng Đức cần **mit dem Auto, mit dem Bus, mit der Bahn**."),
    m("Ich komme aus dem Vietnam.", "Ich komme aus Vietnam.", "*Vietnam* không có mạo từ nên chỉ cần **aus Vietnam**."),
    m("Ich gehe zu dem Bahnhof.", "Ich gehe zum Bahnhof.", "Không gộp nghe như đang chỉ „chính cái ga đó“. Bình thường nói **zum, zur, im, am, beim, vom**."),
  ],
  "thuc-menh-lenh-imperativ": [
    m("Du komm her!", "Komm her!", "Câu mệnh lệnh ngôi *du* và *ihr* **bỏ đại từ**, động từ đứng đầu."),
    m("Kommen bitte herein!", "Kommen Sie bitte herein!", "Riêng ngôi lịch sự thì **bắt buộc giữ „Sie“**."),
    m("Fähr langsam!", "Fahr langsam!", "Biến âm a → ä **bị bỏ** trong mệnh lệnh (Fahr! Schlaf!), còn e → i/ie thì giữ (Gib! Lies!)."),
  ],
  "thi-qua-khu-perfekt": [
    m("Ich habe nach Berlin gefahren.", "Ich bin nach Berlin gefahren.", "„Đã“ trong tiếng Việt dùng cho mọi động từ. Tiếng Đức: di chuyển từ A đến B → **sein**."),
    m("Ich habe getrunken Kaffee.", "Ich habe Kaffee getrunken.", "Partizip 2 không đứng cạnh trợ động từ mà ở **cuối câu**."),
    m("Gestern ich esse Pho.", "Gestern habe ich Pho gegessen.", "Tiếng Việt chỉ cần „hôm qua“ là đủ hiểu quá khứ; tiếng Đức vẫn phải **đổi thì** của động từ."),
  ],
  "trang-tu-va-phan-biet-voi-tinh-tu": [
    m("Sie singt schöne.", "Sie singt schön.", "Mô tả cách làm một việc thì **không chia đuôi**."),
    m("Ich sehr mag Pizza.", "Ich mag Pizza sehr.", "„Tôi rất thích“ đặt „rất“ trước động từ; trong tiếng Đức không từ nào được chen trước động từ ở Vị trí 2."),
    m("Das Buch ist gutes.", "Das Buch ist gut.", "Tính từ chỉ chia đuôi khi đứng **trước danh từ** (*ein gutes Buch*), không chia sau *sein*."),
  ],

  // ── A2 ──
  "danh-tu-ghep": [
    m("das Zimmer schlafen", "das Schlafzimmer", "Tiếng Việt ghép từ chính trước („phòng ngủ“), tiếng Đức ngược lại: **từ chính ở cuối** và viết liền."),
    m("Das Haustür ist offen.", "Die Haustür ist offen.", "Mạo từ lấy theo từ **cuối cùng** (*die Tür*), không theo từ đầu (*das Haus*)."),
  ],
  "he-thong-bien-cach-mot-bang-duy-nhat": [
    m("Ich spreche mit dem Frau.", "Ich spreche mit der Frau.", "Dativ không phải lúc nào cũng là *dem*: giống cái là **der**."),
    m("Ich habe ein Hund.", "Ich habe einen Hund.", "*ein* chỉ không có đuôi ở 3 ô (Nom đực, Nom trung, Akk trung). Akkusativ giống đực phải là **einen**."),
  ],
  "dai-tu-phan-than-reflexivpronomen": [
    m("Ich putze mich die Zähne.", "Ich putze mir die Zähne.", "Đã có tân ngữ Akkusativ (*die Zähne*) thì đại từ phản thân chuyển sang **Dativ**."),
    m("Er wäscht ihn. (ý: tự tắm rửa)", "Er wäscht sich.", "*ihn* là một người khác. Tự làm cho chính mình ở ngôi 3 → **sich**."),
  ],
  "dai-tu-so-huu-possessivpronomen": [
    m("Ist das dein Auto? – Ja, das ist mein.", "Ist das dein Auto? – Ja, das ist meins.", "Đứng một mình thay cho danh từ thì phải mang đuôi: das Auto → **meins**."),
    m("Das ist meiner Tasche.", "Das ist meine Tasche.", "Có danh từ theo sau thì dùng mạo từ sở hữu bình thường: **meine** Tasche."),
  ],
  "dai-tu-chi-dinh-demonstrativpronomen": [
    m("Die sind meine Eltern.", "Das sind meine Eltern.", "Khi giới thiệu luôn bắt đầu bằng **Das**, kể cả nhiều người; chỉ động từ đổi thành *sind*."),
    m("Diese Mann ist mein Chef.", "Dieser Mann ist mein Chef.", "„Này“ trong tiếng Việt không đổi; *dieser* mang đuôi của der/die/das → der Mann → **dieser** Mann."),
  ],
  "phan-tu-1-va-phan-tu-2": [
    m("Ich habe Medizin gestudiert.", "Ich habe Medizin studiert.", "Động từ đuôi **-ieren** không thêm *ge-*."),
    m("Ich habe geeinkauft.", "Ich habe eingekauft.", "Động từ tách: *ge-* chen vào **giữa** tiền tố và thân."),
  ],
  "dong-tu-phan-than-reflexive-verben": [
    m("Ich interessiere für Musik.", "Ich interessiere mich für Musik.", "„Tôi quan tâm đến…“ không có chữ „mình“ nên hay bỏ sót đại từ phản thân **mich**."),
    m("Ich wasche mich die Hände.", "Ich wasche mir die Hände.", "Có thêm tân ngữ *die Hände* → phản thân ở Dativ: **mir**."),
  ],
  "konjunktiv-2-gia-dinh-va-lich-su": [
    m("Wenn ich Zeit habe, würde ich kommen.", "Wenn ich Zeit hätte, würde ich kommen.", "Điều không có thật phải dùng Konjunktiv 2 ở **cả hai vế**."),
    m("Könnte Sie mir helfen?", "Könnten Sie mir helfen?", "Ngôi lịch sự *Sie* chia như số nhiều → **Könnten**."),
  ],
  "thi-tuong-lai-1-futur-1": [
    m("Er werdet uns besuchen.", "Er wird uns besuchen.", "*werden* bất quy tắc: du **wirst**, er **wird**."),
    m("Ich werde dich morgen anzurufen.", "Ich werde dich morgen anrufen.", "Sau *werden* là nguyên thể **không có „zu“**, giống Modalverb."),
  ],
  "thi-qua-khu-praeteritum-va-so-sanh-perfekt": [
    m("Gestern bin ich müde.", "Gestern war ich müde.", "Tiếng Việt không đổi động từ theo thời gian; chuyện hôm qua → **war**."),
    m("Er konntet nicht kommen.", "Er konnte nicht kommen.", "Ở Präteritum ngôi er giống hệt ngôi ich, **không có đuôi -t**."),
  ],
  "tinh-tu-va-chia-duoi-adjektivdeklination": [
    m("Ich habe ein rot Auto.", "Ich habe ein rotes Auto.", "Tính từ đứng trước danh từ **phải có đuôi**: das Auto → ein rot**es** Auto."),
    m("Das Auto ist rotes.", "Das Auto ist rot.", "Ngược lại, đứng sau *sein* thì **không** chia đuôi."),
  ],
  "bon-buoc-chia-duoi-tinh-tu": [
    m("mit meinem neuem Auto", "mit meinem neuen Auto", "Mạo từ đã mang đuôi *-em* rồi; sau mạo từ ở Dativ tính từ luôn là **-en**."),
    m("ein guter Buch", "ein gutes Buch", "*ein* chưa cho biết giống nên tính từ phải thể hiện: das Buch → gut**es**."),
  ],
  "so-sanh-tinh-tu-komparativ-superlativ": [
    m("Er ist mehr groß als ich.", "Er ist größer als ich.", "Dịch từ „cao hơn“ hay *more…*. Tiếng Đức luôn gắn đuôi **-er** vào tính từ, không dùng *mehr*."),
    m("Er ist größer wie ich.", "Er ist größer als ich.", "Hơn → **als**; bằng nhau → *so groß **wie***."),
  ],
  "trang-tu-chi-thoi-gian-temporal": [
    m("Am Abends sehe ich fern.", "Abends sehe ich fern.", "*abends* đã nghĩa là „vào các buổi tối“; hoặc dùng *Am Abend*, không trộn hai cách."),
    m("Letzte Woche ich war krank.", "Letzte Woche war ich krank.", "Cụm thời gian ở Vị trí 1 → động từ theo ngay sau."),
  ],
  "trang-tu-noi-chon-va-hin-her": [
    m("Wo gehst du?", "Wohin gehst du?", "„Đi đâu“ và „ở đâu“ đều có chữ „đâu“. Có hướng di chuyển → **Wohin**."),
    m("Komm hin zu mir!", "Komm her zu mir!", "Hướng **về phía người nói** → *her*; *hin* là rời xa người nói."),
  ],
  "gioi-tu-chi-noi-chon-lokal": [
    m("Ich bin nach Hause.", "Ich bin zu Hause.", "Ở nhà → **zu Hause**; về nhà → *nach Hause*."),
    m("Ich fahre nach die Schweiz.", "Ich fahre in die Schweiz.", "*nach* chỉ dùng cho nước **không có mạo từ**; nước có mạo từ → **in + Akkusativ**."),
    m("Das Buch liegt auf den Tisch.", "Das Buch liegt auf dem Tisch.", "Nằm yên ở đâu (*Wo?*) → **Dativ**; đặt lên đâu (*Wohin?*) → *auf den Tisch*."),
  ],
  "gioi-tu-chi-thoi-gian-temporal": [
    m("In Montag habe ich frei.", "Am Montag habe ich frei.", "Thứ, ngày, buổi → **am**; tháng, mùa → *im*; giờ → *um*."),
    m("Ich bin in 2020 nach Deutschland gekommen.", "Ich bin 2020 nach Deutschland gekommen.", "Năm đứng **một mình**, không có *in* như tiếng Anh; hoặc nói *im Jahr 2020*."),
  ],
  "phu-dinh-va-vi-tri-cua-nicht": [
    m("Ich nicht komme.", "Ich komme nicht.", "„Tôi không đến“ đặt „không“ trước động từ; tiếng Đức đặt *nicht* **sau** động từ chia."),
    m("Ich habe nicht Auto.", "Ich habe kein Auto.", "Phủ định danh từ không có mạo từ xác định → **kein**."),
  ],
  "khung-cau-satzklammern": [
    m("Ich muss gehen jetzt nach Hause.", "Ich muss jetzt nach Hause gehen.", "Hai động từ không đứng cạnh nhau: một ở Vị trí 2, một ở **cuối câu**."),
    m("Ich habe gegessen Reis.", "Ich habe Reis gegessen.", "Mọi thành phần khác nằm **trong khung** haben … Partizip 2."),
  ],
  "menh-de-phu-nebensaetze-va-dass-ob": [
    m("Ich denke, dass er ist krank.", "Ich denke, dass er krank ist.", "Sau *dass* động từ chia phải về **cuối mệnh đề**, không giữ trật tự như „rằng anh ấy ốm“."),
    m("Ich weiß nicht, dass er kommt. (ý: có đến hay không)", "Ich weiß nicht, ob er kommt.", "Chưa biết Có hay Không → **ob** (= liệu có)."),
  ],
  "menh-de-nguyen-nhan-nhuong-bo-dieu-kien": [
    m("Weil ich krank bin, deshalb bleibe ich zu Hause.", "Weil ich krank bin, bleibe ich zu Hause.", "„Vì… nên…“ cần hai từ nối; tiếng Đức chỉ dùng **một**: *weil* hoặc *deshalb*."),
    m("Ich komme nicht, weil ich habe keine Zeit.", "Ich komme nicht, weil ich keine Zeit habe.", "*weil* đẩy động từ chia về **cuối**."),
  ],

  // ── B1 ──
  "cach-2-genitiv": [
    m("das Auto mein Vater", "das Auto meines Vaters", "„Xe bố tôi“ ghép thẳng hai danh từ; tiếng Đức phải dùng **Genitiv** (hoặc *von meinem Vater*)."),
    m("Anna's Buch", "Annas Buch", "Không dùng dấu ’ như tiếng Anh: chỉ thêm **-s** liền vào tên."),
  ],
  "bon-buoc-chon-cach-va-n-deklination": [
    m("Ich kenne den Student.", "Ich kenne den Studenten.", "Đổi mạo từ chưa đủ: danh từ thuộc N-Deklination cũng phải thêm **-(e)n**."),
    m("Ich frage Herr Müller.", "Ich frage Herrn Müller.", "*der Herr* cũng theo N-Deklination: ngoài Nominativ là **Herrn**."),
  ],
  "dai-tu-quan-he-relativpronomen": [
    m("Der Mann, der ich gesehen habe, ist Arzt.", "Der Mann, den ich gesehen habe, ist Arzt.", "„Người mà tôi gặp“ — chữ „mà“ không đổi. Trong mệnh đề quan hệ người đó là tân ngữ → **den**."),
    m("Die Leute, mit den ich arbeite, sind nett.", "Die Leute, mit denen ich arbeite, sind nett.", "Dativ số nhiều của đại từ quan hệ là **denen**, không phải *den*."),
  ],
  "dai-tu-bat-dinh-va-es": [
    m("Ist kalt heute.", "Es ist kalt heute.", "„Hôm nay lạnh“ không có chủ ngữ; câu tiếng Đức về thời tiết cần chủ ngữ giả **es**."),
    m("Man sprechen hier Deutsch.", "Man spricht hier Deutsch.", "„Người ta“ nghe như số nhiều, nhưng **man** luôn chia ngôi 3 số ít."),
  ],
  "dong-tu-werden-va-lassen": [
    m("Das Haus ist 1990 gebaut geworden.", "Das Haus ist 1990 gebaut worden.", "Trong câu bị động dùng **worden**; *geworden* chỉ khi nghĩa là „trở nên“."),
    m("Ich habe mein Auto reparieren gelassen.", "Ich habe mein Auto reparieren lassen.", "Đi cùng một động từ khác, *lassen* ở Perfekt **giữ nguyên thể**."),
  ],
  "the-bi-dong-passiv": [
    m("Ich werde geholfen.", "Mir wird geholfen.", "„Tôi được giúp“ — nhưng *helfen* đi với Dativ, nên trong bị động vẫn giữ **mir**."),
    m("Das Auto wird bei dem Mechaniker repariert. (ý: do thợ sửa)", "Das Auto wird vom Mechaniker repariert.", "Người thực hiện („bởi, do“) → **von + Dativ**; *bei* là „ở chỗ“."),
  ],
  "dong-tu-voi-bo-ngu": [
    m("Ich warte auf dir.", "Ich warte auf dich.", "Động từ đi với giới từ cố định phải thuộc cả Cách: **warten auf + Akkusativ**."),
    m("Ich gebe dir es.", "Ich gebe es dir.", "Hai đại từ đứng cạnh nhau → **Akkusativ trước, Dativ sau**."),
  ],
  "thi-qua-khu-tien-hoan-thanh-plusquamperfekt": [
    m("Nachdem ich gegessen habe, ging ich ins Bett.", "Nachdem ich gegessen hatte, ging ich ins Bett.", "Vế chính ở quá khứ thì vế *nachdem* phải lùi thêm một bậc → **hatte** gegessen."),
    m("Er hatte schon nach Hause gegangen.", "Er war schon nach Hause gegangen.", "Vẫn chọn haben/sein như Perfekt: *gehen* → **war** gegangen."),
  ],
  "phan-tu-lam-tinh-tu-va-danh-tu-hoa": [
    m("Er ist ein Deutsche.", "Er ist ein Deutscher.", "*Deutsche(r)* là tính từ danh từ hóa nên chia đuôi như tính từ: ein Deutsch**er**, der Deutsch**e**."),
    m("das schlafen Kind", "das schlafende Kind", "„Đứa bé đang ngủ“: cần Partizip 1 (**schlafend**) cộng đuôi tính từ."),
  ],
  "cau-tao-tinh-tu-adjektivbildung": [
    m("Das Wasser ist trinkenbar.", "Das Wasser ist trinkbar.", "Gắn **-bar** vào thân động từ, phải bỏ *-en*."),
    m("Das ist nichtmöglich.", "Das ist unmöglich.", "Tạo tính từ trái nghĩa bằng tiền tố **un-**, không ghép *nicht* vào từ."),
  ],
  "trang-tu-lien-ket-konjunktionaladverbien": [
    m("Es regnet, deshalb ich bleibe zu Hause.", "Es regnet, deshalb bleibe ich zu Hause.", "*deshalb* chiếm Vị trí 1 → động từ phải theo ngay sau."),
    m("Obwohl es regnet, trotzdem gehe ich raus.", "Obwohl es regnet, gehe ich raus.", "„Mặc dù… nhưng…“ cần hai từ nối; tiếng Đức chỉ chọn **một**: *obwohl* hoặc *trotzdem*."),
  ],
  "menh-de-muc-dich-ket-qua-phuong-thuc": [
    m("Ich lerne Deutsch, um ich in Deutschland arbeite.", "Ich lerne Deutsch, um in Deutschland zu arbeiten.", "Sau *um* **không có chủ ngữ**, động từ ở dạng *zu* + nguyên thể cuối câu."),
    m("Ich spreche langsam, um du mich verstehst.", "Ich spreche langsam, damit du mich verstehst.", "Hai vế khác chủ ngữ → bắt buộc **damit**."),
  ],
  "menh-de-thoi-gian-va-als-hay-wenn": [
    m("Wenn ich zehn Jahre alt war, wohnte ich in Hanoi.", "Als ich zehn Jahre alt war, wohnte ich in Hanoi.", "Tiếng Việt đều là „khi“. Một lần hoặc một giai đoạn trong quá khứ → **als**."),
    m("Bevor ich gehe schlafen, putze ich mir die Zähne.", "Bevor ich schlafen gehe, putze ich mir die Zähne.", "*bevor* mở mệnh đề phụ → động từ chia ở **cuối**."),
  ],
  "menh-de-quan-he-lien-tu-va-infinitiv": [
    m("Ich versuche Deutsch lernen.", "Ich versuche, Deutsch zu lernen.", "„Cố gắng học“ ghép thẳng hai động từ; sau *versuchen* tiếng Đức cần **zu** + nguyên thể."),
    m("Ich kann gut zu schwimmen.", "Ich kann gut schwimmen.", "Ngược lại, sau Modalverb thì **không** có *zu*."),
  ],

  // ── B2 ──
  "konjunktiv-1-cau-tuong-thuat": [
    m("Er sagte, er seie krank.", "Er sagte, er sei krank.", "*sein* ở Konjunktiv 1 ngôi ich/er là **sei**, không có đuôi -e."),
    m("Sie sagt, sie habt keine Zeit.", "Sie sagt, sie habe keine Zeit.", "Ngôi 3 số ít của Konjunktiv 1 = nguyên thể bỏ *-n* → **habe**."),
  ],
  "thi-tuong-lai-2-futur-2": [
    m("Er wird haben gegessen.", "Er wird gegessen haben.", "Trật tự cuối câu: **Partizip 2 trước**, haben/sein sau cùng."),
    m("Bis morgen werde ich das Buch lesen haben.", "Bis morgen werde ich das Buch gelesen haben.", "Việc sẽ xong trước một mốc → cần **Partizip 2**, không phải nguyên thể."),
  ],
  "tieu-tu-va-tieu-tu-tinh-thai-modalpartikel": [
    m("Denn was machst du da?", "Was machst du denn da?", "*denn* sắc thái „thế, vậy“ đứng **giữa câu**; đứng đầu câu thì nó thành liên từ „bởi vì“."),
    m("Du doch weißt das.", "Du weißt das doch.", "Tiểu từ không được chen trước động từ ở Vị trí 2, dù tiếng Việt nói „bạn vẫn biết mà“."),
  ],
};
