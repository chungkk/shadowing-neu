// Hộp thư thông báo của chuông trên web. Thêm thông báo chung: thêm 1 mục vào NOTICES (id không đổi về sau,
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
  kind?: "welcome" | "news";
};

/** Thông báo chung cho mọi người (mới nhất trước hay sau đều được, sẽ tự xếp) */
const NOTICES: Notice[] = [];

/** created_at của SQLite ("YYYY-MM-DD HH:MM:SS", giờ UTC) → ms */
export const sqliteTime = (s: string) => Date.parse(`${s.replace(" ", "T")}Z`) || 0;

/** Thông báo của 1 người: lời chào lúc tạo tài khoản + thông báo chung từ sau ngày đó */
export function noticesFor(user: { name: string; createdAt: number }): Notice[] {
  const first = user.name.trim().split(/\s+/).pop() || user.name;
  const welcome: Notice = {
    id: "welcome",
    kind: "welcome",
    at: user.createdAt,
    title: `Chào mừng ${first} đến với HalloVN!`,
    body: "Học tiếng Đức qua video thật, ôn lý thuyết lái xe và Leben in Deutschland — tất cả có tiếng Việt, miễn phí. Bạn muốn bắt đầu từ đâu?",
    links: [
      { href: "/tieng-duc", label: "Tiếng Đức", sec: "de" },
      { href: "/lai-xe", label: "Lái xe", sec: "laixe" },
      { href: "/leben-in-deutschland", label: "LiD", sec: "lid" },
    ],
  };
  return [welcome, ...NOTICES.filter((n) => n.at >= user.createdAt)].sort((a, b) => b.at - a.at);
}
