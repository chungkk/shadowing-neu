// Danh bạ nhà cung cấp nói tiếng Việt tại Đức — kiểu dữ liệu & danh mục (dùng được cả server lẫn trình duyệt)
import type { CamNangCategoryId } from "./cam-nang-types";

export type DirCategoryId =
  | "phap-luat-thue"
  | "bao-hiem-tai-chinh"
  | "dich-thuat"
  | "suc-khoe"
  | "hoc-tieng-nghe"
  | "o-to-lai-xe"
  | "nha-o"
  | "tho-xay-dung"
  | "hoi-doan-chua"
  | "cho-an-uong"
  | "dich-vu-khac";

export type DirCategory = {
  id: DirCategoryId;
  title: string;
  germanTitle: string;
  description: string;
  /** Lĩnh vực cẩm nang liên quan → hộp "Nhà cung cấp nói tiếng Việt" cuối bài cẩm nang */
  camNang: CamNangCategoryId[];
};

export const DIR_CATEGORIES: readonly DirCategory[] = [
  {
    id: "phap-luat-thue",
    title: "Pháp luật & Thuế",
    germanTitle: "Recht & Steuern",
    description: "Luật sư, tư vấn thuế, kế toán và hội hỗ trợ khai thuế lương.",
    camNang: ["cu-tru", "lao-dong-tai-chinh", "doi-song-nha-o"],
  },
  {
    id: "bao-hiem-tai-chinh",
    title: "Bảo hiểm & Tài chính",
    germanTitle: "Versicherungen & Finanzen",
    description: "Môi giới bảo hiểm, tư vấn tài chính, hưu trí và vay vốn.",
    camNang: ["y-te-bao-hiem", "lao-dong-tai-chinh"],
  },
  {
    id: "dich-thuat",
    title: "Dịch thuật & Phiên dịch",
    germanTitle: "Übersetzer & Dolmetscher",
    description: "Dịch công chứng giấy tờ, phiên dịch tại cơ quan, toà án, bệnh viện.",
    camNang: ["cu-tru", "hoc-nghe-du-hoc"],
  },
  {
    id: "suc-khoe",
    title: "Sức khỏe",
    germanTitle: "Gesundheit",
    description: "Bác sĩ, nha sĩ, nhà thuốc, trị liệu tâm lý và vật lý trị liệu nói tiếng Việt.",
    camNang: ["y-te-bao-hiem"],
  },
  {
    id: "hoc-tieng-nghe",
    title: "Học tiếng Đức & Học nghề",
    germanTitle: "Sprachschulen & Ausbildung",
    description: "Trường tiếng, lớp hội nhập, luyện thi B1/B2, tư vấn du học và Ausbildung.",
    camNang: ["hoc-nghe-du-hoc"],
  },
  {
    id: "o-to-lai-xe",
    title: "Ô tô & Trường lái",
    germanTitle: "Kfz & Fahrschule",
    description: "Trường dạy lái xe có thầy nói tiếng Việt, xưởng sửa xe, đăng ký xe.",
    camNang: ["doi-song-nha-o"],
  },
  {
    id: "nha-o",
    title: "Nhà ở & Bất động sản",
    germanTitle: "Wohnen & Immobilien",
    description: "Môi giới thuê, mua bán nhà và quản lý nhà.",
    camNang: ["doi-song-nha-o"],
  },
  {
    id: "tho-xay-dung",
    title: "Thợ & Xây dựng",
    germanTitle: "Handwerk & Bau",
    description: "Điện, nước, sưởi, sơn, lát gạch, sửa chữa và hoàn thiện nhà.",
    camNang: ["doi-song-nha-o"],
  },
  {
    id: "hoi-doan-chua",
    title: "Hội đoàn, Chùa & Tư vấn xã hội",
    germanTitle: "Vereine, Pagoden & Beratung",
    description: "Chùa, nhà thờ, hội người Việt, tư vấn di trú (MBE/JMD) và gia đình.",
    camNang: ["cu-tru", "hoc-nghe-du-hoc", "y-te-bao-hiem"],
  },
  {
    id: "cho-an-uong",
    title: "Chợ Á & Ăn uống",
    germanTitle: "Asia-Märkte & Gastronomie",
    description: "Chợ Á, siêu thị Việt và quán ăn Việt.",
    camNang: [],
  },
  {
    id: "dich-vu-khac",
    title: "Dịch vụ khác",
    germanTitle: "Weitere Dienstleistungen",
    description: "Du lịch, chụp ảnh, tin học, làm đẹp và các dịch vụ khác.",
    camNang: [],
  },
];

export const DIR_CATEGORY_IDS = DIR_CATEGORIES.map((c) => c.id);
export const isDirCategory = (raw: string): raw is DirCategoryId => (DIR_CATEGORY_IDS as string[]).includes(raw);
export const getDirCategory = (id: string) => DIR_CATEGORIES.find((c) => c.id === id);

export type ProviderStatus = "published" | "pending" | "hidden";
/** admin = admin tự nhập · submit = nhà cung cấp tự đăng · import = thu thập từ nguồn công khai */
export type ProviderOrigin = "admin" | "submit" | "import";

export type Provider = {
  id: number;
  slug: string;
  name: string;
  category: DirCategoryId;
  description: string;
  services: string[];
  street: string;
  plz: string;
  city: string;
  lat: number | null;
  lon: number | null;
  phone: string;
  email: string;
  website: string;
  whatsapp: string;
  /** Tư vấn được online / qua điện thoại */
  online: boolean;
  /** Có hẹn buổi tối / cuối tuần */
  evening: boolean;
  status: ProviderStatus;
  /** Nhà cung cấp đã tự xác nhận hồ sơ (đăng ký, hoặc nhận quản lý hồ sơ thu thập) */
  confirmed: boolean;
  origin: ProviderOrigin;
  sourceName: string;
  sourceUrl: string;
  sourceLicense: string;
  sourceRef: string;
  submitterEmail: string;
  /** Người liên hệ (tên, chức danh) */
  contactPerson: string;
  /** Giờ mở cửa / nhận hẹn theo thứ trong tuần; ô trống = không ghi */
  hours: OpeningHours;
  facebook: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  /** Bản giới thiệu tiếng Đức (cho đồng nghiệp, đối tác người Đức) */
  descriptionDe: string;
  /** Tài khoản HalloVN đang quản lý hồ sơ (sau khi admin duyệt yêu cầu nhận hồ sơ, hoặc người tự đăng) */
  ownerUserId: number | null;
  /** Admin đã kiểm tra giấy tờ (Gewerbeanmeldung, giấy phép hành nghề…) */
  verified: boolean;
  /** Mốc đổi logo (ms), null = chưa có */
  logoAt: number | null;
  /** Ảnh giới thiệu: mỗi ảnh là một mốc (ms), cũng là tên file */
  photos: number[];
  createdAt: string;
  updatedAt: string;
};

export const WEEKDAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export type OpeningHours = Partial<Record<Weekday, string>>;
export const WEEKDAY_LABEL: Record<Weekday, string> = { mo: "Thứ Hai", tu: "Thứ Ba", we: "Thứ Tư", th: "Thứ Năm", fr: "Thứ Sáu", sa: "Thứ Bảy", su: "Chủ Nhật" };
export const MAX_PHOTOS = 6;
export const hasHours = (h: OpeningHours) => WEEKDAYS.some((d) => !!h[d]?.trim());

/** Ảnh của hồ sơ: `logo` hoặc mốc của ảnh giới thiệu; v = mốc để cache lâu */
export const providerImageUrl = (id: number, file: "logo" | number, v?: number | null) =>
  `/api/v1/danh-ba/anh/${id}/${file}${file === "logo" && v ? `?v=${v}` : ""}`;

/** Đường dẫn mạng xã hội: nhận cả @tên lẫn link đầy đủ */
export function socialUrl(kind: "facebook" | "instagram" | "tiktok" | "youtube", raw: string): string {
  const v = raw.trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, "");
  const base = { facebook: "https://www.facebook.com/", instagram: "https://www.instagram.com/", tiktok: "https://www.tiktok.com/@", youtube: "https://www.youtube.com/@" }[kind];
  return /^[\w.\-]{1,100}$/.test(handle) ? base + handle : "";
}

export type ProviderListItem = Provider & {
  distanceKm: number | null;
  ratingAvg: number | null;
  ratingCount: number;
};

export type ReviewStatus = "pending" | "published" | "rejected";
export type Review = {
  id: number;
  providerId: number;
  userId: number;
  userName: string;
  rating: number;
  text: string;
  status: ReviewStatus;
  createdAt: string;
};

export type DirRequestKind = "claim" | "verify" | "remove" | "fix" | "report";
export const DIR_REQUEST_KINDS: readonly DirRequestKind[] = ["claim", "verify", "remove", "fix", "report"];
export const DIR_REQUEST_LABEL: Record<DirRequestKind, string> = {
  claim: "Đây là hồ sơ của tôi",
  verify: "Xin huy hiệu “Đã xác minh”",
  remove: "Yêu cầu xóa hồ sơ",
  fix: "Báo thông tin sai / cũ",
  report: "Báo vi phạm",
};
export type DirRequest = {
  id: number;
  providerId: number | null;
  providerName: string | null;
  providerSlug: string | null;
  kind: DirRequestKind;
  /** Tài khoản đã gửi (nếu đang đăng nhập) — để giao quyền quản lý khi duyệt "nhận hồ sơ" */
  userId: number | null;
  userName: string | null;
  name: string;
  email: string;
  message: string;
  status: "open" | "done";
  createdAt: string;
};

/** Hồ sơ tổng hợp chưa ai xác nhận, mô tả quá ngắn = trang mỏng → không cho Google index (vẫn follow link), không đưa vào sitemap */
export const isThinProvider = (p: Pick<Provider, "confirmed" | "description">) => !p.confirmed && p.description.trim().length < 80;

export const RADIUS_OPTIONS = [10, 25, 50, 100, 250] as const;

export const danhBaPath = "/cam-nang/danh-ba";
export const dirCategoryPath = (id: DirCategoryId) => `${danhBaPath}/nganh/${id}`;
export const providerPath = (slug: string) => `${danhBaPath}/${slug}`;
/** Khu quản lý hồ sơ của chủ hồ sơ */
export const ownerPath = (id?: number) => `${danhBaPath}/quan-ly${id ? `/${id}` : ""}`;
/** Đoạn đường dẫn đã dùng cho trang khác → không được làm slug hồ sơ */
export const RESERVED_PROVIDER_SLUGS = new Set(["nganh", "dang-ky", "quan-ly"]);

/** Chữ thường, bỏ dấu (Việt + Đức) để tìm "Nguyễn" bằng "nguyen", "Düsseldorf" bằng "dusseldorf" */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");
}

const DIR_FILTER_SORT_KEYS = ["q", "o", "r", "online", "toi", "xn", "luu", "sx"] as const;

/** Phân tích query lọc/sắp xếp/phân trang của Danh bạ cho SEO (bỏ qua utm_* để tránh noindex nhầm link chia sẻ) */
export function dirQuerySeoState(sp: Record<string, string | string[] | undefined>) {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const hasFilterOrSort = DIR_FILTER_SORT_KEYS.some((k) => Boolean(one(sp[k]).trim()));
  const page = Math.max(1, Math.floor(Number(one(sp.trang)) || 1));
  return { hasFilterOrSort, page, noindex: hasFilterOrSort || page > 1 };
}
