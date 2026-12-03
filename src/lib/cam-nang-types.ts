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
};

export const CAM_NANG_CATEGORIES: readonly CamNangCategory[] = [
  {
    id: "cu-tru",
    order: 1,
    title: "Cư trú, Visa & Quốc tịch",
    germanTitle: "Aufenthalt, Anmeldung & Einbürgerung",
    description: "Đăng ký hộ khẩu, gia hạn thẻ cư trú, định cư vĩnh viễn, nhập tịch Đức và đoàn tụ gia đình.",
  },
  {
    id: "hoc-nghe-du-hoc",
    order: 2,
    title: "Học tập, Học nghề & Tiếng Đức",
    germanTitle: "Studium, Ausbildung & Sprachkurse",
    description: "Hỗ trợ học tiếng Đức, quy định làm thêm § 16b, đổi chỗ học nghề § 16a và công nhận bằng cấp.",
  },
  {
    id: "lao-dong-tai-chinh",
    order: 3,
    title: "Đi làm, Lương, Thuế & Trợ cấp",
    germanTitle: "Arbeit, Lohn, Steuern & Kindergeld",
    description: "Quyền lợi lao động, đọc bảng lương, báo ốm đúng luật, khai thuế thu nhập và trợ cấp nuôi con.",
  },
  {
    id: "y-te-bao-hiem",
    order: 4,
    title: "Y tế, Bảo hiểm & Khẩn cấp",
    germanTitle: "Gesundheit & Versicherungen",
    description: "Bảo hiểm y tế bắt buộc, quy trình đi khám bác sĩ, số khẩn cấp và bảo hiểm trách nhiệm cá nhân.",
  },
  {
    id: "doi-song-nha-o",
    order: 5,
    title: "Bằng lái, Nhà ở & Đời sống",
    germanTitle: "Führerschein, Wohnen & Alltag",
    description: "Đổi bằng lái Việt Nam sang bằng Đức, chi phí thuê nhà, phí phát thanh và điểm tín dụng SCHUFA.",
  },
] as const;

export type CamNangVocabItem = {
  term: string;
  article?: "der" | "die" | "das";
  meaning: string;
};

export type CamNangSource = {
  url: string;
  title: string;
  tier?: "law" | "official";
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
  summary: string;
  updated: string;
  keywords: string[];
  laws: string[];
  readingMinutes: number;
};

export type CamNangArticle = CamNangSummary & {
  body: string;
  headings: CamNangHeading[];
  vocab: CamNangVocabItem[];
  sources: CamNangSource[];
  lawExcerpts: CamNangLawExcerpt[];
};

export type PracticeLink = {
  href: string;
  title: string;
  subtitle: string;
  kind: "laixe" | "lid" | "tieng-duc" | "ngu-phap" | "vocab";
};
