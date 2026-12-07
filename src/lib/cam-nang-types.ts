export type CamNangCategoryId =
  | "cu-tru"
  | "hoc-nghe-du-hoc"
  | "lao-dong-tai-chinh"
  | "y-te-bao-hiem"
  | "doi-song-nha-o";

export type CamNangCategory = {
  id: CamNangCategoryId;
  order: number;
  title: string;
  germanTitle: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  intro: string;
};

export const CAM_NANG_CATEGORIES: readonly CamNangCategory[] = [
  {
    id: "cu-tru",
    order: 1,
    title: "Cư trú, Visa & Quốc tịch",
    germanTitle: "Aufenthalt, Anmeldung & Einbürgerung",
    description: "Đăng ký hộ khẩu, gia hạn thẻ cư trú, định cư vĩnh viễn, nhập tịch Đức và đoàn tụ gia đình.",
    seoTitle: "Cư trú, Visa & Quốc tịch Đức – Cẩm nang luật gốc",
    seoDescription: "Hướng dẫn Anmeldung, gia hạn thẻ cư trú, Fiktionsbescheinigung, định cư vĩnh viễn, nhập tịch Đức và đoàn tụ gia đình kèm trích dẫn BMG, AufenthG, StAG.",
    intro:
      "Thủ tục cư trú tại Đức chịu sự điều chỉnh trực tiếp của Luật Cư trú (AufenthG), Luật Đăng ký hộ khẩu (BMG) và Luật Quốc tịch (StAG). Nắm rõ thời hạn đăng ký Anmeldung 2 tuần, mốc nộp gia hạn thẻ để giữ hiệu lực Fiktionsbescheinigung, điều kiện xin định cư vĩnh viễn hay nhập tịch 5 năm giúp bạn tránh rủi ro mất quyền cư trú hoặc phạt hành chính.",
  },
  {
    id: "hoc-nghe-du-hoc",
    order: 2,
    title: "Học tập, Học nghề & Tiếng Đức",
    germanTitle: "Studium, Ausbildung & Sprachkurse",
    description: "Hỗ trợ học tiếng Đức, quy định làm thêm § 16b, đổi chỗ học nghề § 16a, BAB/BAföG và công nhận bằng cấp.",
    seoTitle: "Du học, Học nghề & Tiếng Đức – Cẩm nang tại Đức",
    seoDescription: "Cẩm nang du học & Ausbildung tại Đức: học tiếng Đức có hỗ trợ BAMF, làm thêm § 16b, đổi chỗ học nghề § 16a, trợ cấp BAB/BAföG, thi IHK/HWK và Anerkennung.",
    intro:
      "Người học nghề (Ausbildung) và du học sinh tại Đức có khung quyền lợi và nghĩa vụ riêng theo §§ 16a–16b AufenthG, Luật Đào tạo nghề (BBiG), Luật Công nhận bằng cấp (BQFG) và các quy định hỗ trợ học phí từ BAMF/Agentur für Arbeit. Các bài viết dưới đây tổng hợp đầy đủ giới hạn giờ làm thêm, quy trình đổi chỗ học nghề hợp pháp và các kỳ thi IHK/HWK.",
  },
  {
    id: "lao-dong-tai-chinh",
    order: 3,
    title: "Đi làm, Lương, Thuế & Trợ cấp",
    germanTitle: "Arbeit, Lohn, Steuern & Kindergeld",
    description: "Quyền lợi lao động, đọc bảng lương, báo ốm eAU, nghỉ việc, thai sản, khai thuế và trợ cấp nuôi con.",
    seoTitle: "Đi làm, Lương, Thuế & Trợ cấp tại Đức – Luật gốc",
    seoDescription: "Hướng dẫn quyền lao động tại Đức: lương tối thiểu, đọc bảng lương Brutto/Netto, báo ốm eAU, Kündigung, Mutterschutz, khai thuế thu nhập và nhận Kindergeld.",
    intro:
      "Luật lao động và thuế tại Đức bảo vệ chặt chẽ người đi làm lẫn học viên Ausbildung thông qua Luật Lương tối thiểu (MiLoG), Luật Giờ làm (ArbZG), Luật Trả lương khi ốm (EntgFG), Luật Bảo vệ thai sản (MuSchG) và Luật Thuế thu nhập (EStG). Hiểu đúng bảng lương Lohnabrechnung, thời hạn báo nghỉ và cách quyết toán thuế giúp bạn bảo vệ đầy đủ quyền lợi tài chính.",
  },
  {
    id: "y-te-bao-hiem",
    order: 4,
    title: "Y tế, Bảo hiểm & Khẩn cấp",
    germanTitle: "Gesundheit, Versicherungen & Notruf",
    description: "Bảo hiểm y tế bắt buộc, khám bác sĩ, khám răng Bonusheft, gọi khẩn cấp 112/110/116117 và bảo hiểm trách nhiệm.",
    seoTitle: "Y tế, Bảo hiểm & Khẩn cấp tại Đức – Cẩm nang",
    seoDescription: "Hướng dẫn bảo hiểm y tế bắt buộc (GKV/PKV), đi khám Hausarzt/Facharzt, sổ Bonusheft răng, số khẩn cấp 112/110/116117 và bảo hiểm trách nhiệm cá nhân tại Đức.",
    intro:
      "Tại Đức, bảo hiểm y tế là nghĩa vụ bắt buộc với mọi cư dân theo Bộ luật Xã hội SGB V, trong khi bảo hiểm trách nhiệm cá nhân (Privathaftpflicht) là lá chắn tài chính thiết yếu trước quy định bồi thường không giới hạn của § 823 BGB. Nhóm bài này giúp bạn biết cách chọn Krankenkasse, đặt lịch bác sĩ và gọi đúng số khẩn cấp khi cần.",
  },
  {
    id: "doi-song-nha-o",
    order: 5,
    title: "Nhà ở, Bằng lái & Đời sống",
    germanTitle: "Wohnen, Konto, Führerschein & Alltag",
    description: "Tìm nhà thuê, xử lý hư hỏng & trả nhà, Nebenkosten, hợp đồng điện/gas, phí truyền hình, tài khoản ngân hàng, SCHUFA, hợp đồng mạng và đổi bằng lái.",
    seoTitle: "Nhà ở, Bằng lái & Đời sống tại Đức – Cẩm nang",
    seoDescription: "Cẩm nang sinh sống tại Đức: tìm nhà tránh lừa đảo, kiểm tra Nebenkosten, phí ARD ZDF, mở tài khoản, SCHUFA, hủy hợp đồng mạng, đổi bằng lái Việt Nam sang Đức.",
    intro:
      "Từ tìm nhà thuê và kiểm tra quyết toán Nebenkosten (§ 556 BGB), phí truyền hình Rundfunkbeitrag, mở tài khoản cơ bản/Sperrkonto, điểm tín dụng SCHUFA đến 6 tháng đầu sử dụng bằng lái Việt Nam (§ 29, § 31 FeV), hủy hợp đồng mạng và xử lý thư đòi nợ Inkasso — mọi thủ tục đời sống tại Đức đều được đối chiếu theo luật và quy định chính thức.",
  },
] as const;

/**
 * Trình tự vòng đời thủ tục cho 38 bài cẩm nang (thay cho sắp xếp A–Z).
 * Dùng chung cho danh sách bài, chuyên mục, điều hướng Bài trước/Bài tiếp theo và gom câu hỏi Hỏi đáp.
 */
export const CAM_NANG_ARTICLE_ORDER: readonly string[] = [
  // 1. Cư trú, Visa & Quốc tịch (8): Mới đến → Gia hạn → Đổi mục đích → Gia đình & Đi lại → Định cư → Quốc tịch → Rời Đức
  "anmeldung",
  "verlaengerung",
  "aufenthaltszweck-wechsel",
  "familiennachzug",
  "reisen-ausland",
  "niederlassungserlaubnis",
  "einbuergerung",
  "abmeldung-beitragserstattung",
  // 2. Học tập, Học nghề & Tiếng Đức (6): Ngôn ngữ & Bằng cấp → Tài chính & Làm thêm → Đổi chỗ học → Thi tốt nghiệp
  "deutschkurs-foerderung",
  "anerkennung-abschluss",
  "bab-bafoeg",
  "arbeiten-studium-16b",
  "betriebswechsel-16a",
  "pruefungen-ihk-hwk",
  // 3. Đi làm, Lương, Thuế & Trợ cấp (7): Hợp đồng cơ bản → Lương → Báo ốm → Khai thuế → Thai sản & Con cái → Nghỉ việc
  "arbeitsrechte-grundlagen",
  "lohn",
  "krank",
  "steuererklaerung",
  "mutterschutz",
  "kindergeld",
  "kuendigung",
  // 4. Y tế, Bảo hiểm & Khẩn cấp (5): Bảo hiểm y tế bắt buộc → Khám bệnh → Nha khoa → Cấp cứu → Bảo hiểm trách nhiệm
  "krankenversicherung",
  "arztbesuch",
  "zahnarzt-bonusheft",
  "notruf-nummern",
  "haftpflichtversicherung",
  // 5. Nhà ở, Bằng lái & Đời sống (12): Nhà ở & Sinh hoạt → Điện/Gas → Ngân hàng, Tín dụng & Viễn thông → Bằng lái → Đòi nợ → Tổng hợp thời hạn
  "wohnung",
  "mietrecht-maengel-auszug",
  "nebenkostenabrechnung",
  "strom-gas-vertrag",
  "rundfunkbeitrag",
  "muell",
  "basiskonto-sperrkonto",
  "schufa-auskunft",
  "handy-internetvertrag",
  "fuehrerschein-umschreiben",
  "inkasso-mahnbescheid",
  "fristen-uebersicht",
] as const;

const ARTICLE_ORDER_MAP = new Map<string, number>(CAM_NANG_ARTICLE_ORDER.map((id, i) => [id, i]));

export function camNangArticleOrder(id: string): number {
  return ARTICLE_ORDER_MAP.get(id) ?? 999;
}

export type CamNangVocabItem = {
  term: string;
  article?: "der" | "die" | "das";
  meaning: string;
};

export type CamNangFaqItem = {
  q: string;
  a: string;
};

/** Ô tóm tắt đầu bài: hạn · thời gian · chi phí ("—" = không áp dụng), kèm nhãn ngắn cho thẻ danh mục */
export type CamNangFacts = {
  deadline: string;
  duration: string;
  cost: string;
  short?: string;
};

/** Một bước làm thủ tục (checklist đánh dấu được), kèm căn cứ pháp lý nếu có */
export type CamNangStep = {
  title: string;
  detail: string;
  law?: string;
};

export type CamNangSource = {
  url: string;
  title: string;
  tier?: "law" | "official" | "trusted";
};

export type CamNangLawExcerpt = {
  title: string;
  url: string;
  fetched?: string;
  excerpt: string;
  truncated: boolean;
};

export type CamNangHeading = {
  id: string;
  text: string;
};

export type CamNangSummary = {
  id: string;
  category: CamNangCategoryId;
  title: string;
  seoTitle: string;
  summary: string;
  seoDescription: string;
  updated: string;
  keywords: string[];
  laws: string[];
  factShort?: string;
  readingMinutes: number;
  wordCount: number;
};

export type CamNangArticle = CamNangSummary & {
  facts: CamNangFacts | null;
  steps: CamNangStep[];
  body: string;
  headings: CamNangHeading[];
  vocab: CamNangVocabItem[];
  faq: CamNangFaqItem[];
  sources: CamNangSource[];
  lawExcerpts: CamNangLawExcerpt[];
};

export type PracticeLink = {
  href: string;
  title: string;
  subtitle: string;
  kind: "laixe" | "lid" | "tieng-duc" | "ngu-phap" | "vocab";
};
