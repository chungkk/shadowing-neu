// Hộp thư thông báo của chuông (web + app, trạng thái đã thấy / đã đọc lưu trên server: lib/notice-state.ts). Thêm thông báo chung: thêm 1 mục vào NOTICES (id không đổi về sau,
// vì trạng thái đã đọc lưu theo id trên máy người học).

export type NoticeLink = { href: string; label: string; sec?: "de" | "laixe" | "lid" };

export type Notice = {
  id: string;
  /** Thời điểm (ms) — xếp mới nhất lên đầu, hiện "x ngày trước" */
  at: number;
  title: string;
  body: string;
  /** Bấm cả thông báo thì tới đây */
  href?: string;
  /** Các nút nhỏ dưới nội dung */
  links?: NoticeLink[];
  /** Ảnh đại diện: linh vật HalloVN (mặc định) */
  kind?: "welcome" | "news" | "review"; // review: nhắc "Ôn N từ đến hạn" (chuông web tự thêm theo ngày)
};

/** Thông báo chung cho mọi người (mới nhất trước hay sau đều được, sẽ tự xếp) */
const NOTICES: Notice[] = [];

/** created_at của SQLite ("YYYY-MM-DD HH:MM:SS", giờ UTC) → ms */
export const sqliteTime = (s: string) => Date.parse(`${s.replace(" ", "T")}Z`) || 0;

/** Bài riêng đã làm xong (server đọc DB, chuông web nhận qua /api/v1/notices) */
export const OWN_NOTICE = /^own:\d+$/;
export const ownLessonNotice = (l: { id: number; title: string; at: number }, href: string, lang: "vi" | "de" = "vi"): Notice => ({
  id: `own:${l.id}`,
  kind: "news",
  at: l.at,
  title: lang === "de" ? "Deine Lektion ist fertig" : "Bài riêng của bạn đã xong",
  body: l.title,
  href,
  links: [{ href, label: lang === "de" ? "Jetzt lernen" : "Học ngay", sec: "de" }],
});

/** Thông báo của 1 người: lời chào lúc tạo tài khoản + thông báo chung từ sau ngày đó. lang "de": bản tiếng Đức cho app. */
export function noticesFor(user: { name: string; createdAt: number }, lang: "vi" | "de" = "vi"): Notice[] {
  const first = user.name.trim().split(/\s+/).pop() || user.name;
  const de = lang === "de";
  const welcome: Notice = {
    id: "welcome",
    kind: "welcome",
    at: user.createdAt,
    title: de ? `Willkommen bei HalloVN, ${first}!` : `Chào mừng ${first} đến với HalloVN!`,
    body: de
      ? "Deutsch mit echten Videos lernen, Führerschein-Theorie und Leben in Deutschland üben — alles kostenlos. Womit möchtest du anfangen?"
      : "Học tiếng Đức qua video thật, ôn lý thuyết lái xe và Leben in Deutschland — tất cả có tiếng Việt, miễn phí. Bạn muốn bắt đầu từ đâu?",
    links: [
      { href: "/tieng-duc", label: de ? "Deutsch" : "Tiếng Đức", sec: "de" },
      { href: "/lai-xe", label: de ? "Führerschein" : "Lái xe", sec: "laixe" },
      { href: "/leben-in-deutschland", label: "LiD", sec: "lid" },
    ],
  };
  return [welcome, ...NOTICES.filter((n) => n.at >= user.createdAt)].sort((a, b) => b.at - a.at);
}
