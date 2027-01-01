import { Directory, File, Paths } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { useSyncExternalStore } from "react";

/**
 * Đón người mới: màn hỏi trình độ (/welcome, chỉ ở lần mở app đầu tiên), thẻ "Bắt đầu từ đây" ở tab Tiếng Đức và gợi ý trong bài đầu.
 * Người đang dùng app mà cập nhật lên thì không thấy gì cả ("old").
 */
type State = {
  who: "new" | "old";
  /** Lần đầu mở app bằng link chia sẻ: vào thẳng bài (vẫn có gợi ý), lần mở thường kế tiếp mới hỏi */
  pending?: boolean;
  /** Chỉ còn ở máy đã trả lời câu "Bạn muốn học gì?" của bản app cũ; chọn Lái xe / LiD thì không mời học bài tiếng Đức */
  goal?: "de" | "laixe" | "lid";
  level?: string;
  /** Bài đã mở từ thẻ "Bắt đầu từ đây" → giữ nguyên bài đó tới khi xong */
  lessonId?: number;
  /** Đã học xong 1 bài, hoặc tự tắt thẻ */
  cardDone?: boolean;
};

const KEY = "onboarding";
/** Bản app có phần đón người mới ra sau mốc này: thư mục của app tạo trước đó = người đang dùng */
const SINCE = Date.UTC(2026, 11, 24);
// Dấu vết của người đã dùng app. Không tính app-lang: đổi được ngay ở màn /welcome
const OLD_KEYS = ["auth-token", "player-settings", "ds-theme", "yt-hide-video", "review-sound", "deck-study-mode", "daily-reminder"];
const OLD_FILES = ["guest-dictation.json", "quiz-progress.json", "grammar-progress.json", "grammar-done.json", "study-sync.json"];

let state: State | null | undefined; // undefined = chưa đọc · null = chưa có gì
const subs = new Set<() => void>();

/** Đọc lỗi (máy đang khoá…) thì ném ra, nơi gọi tự coi như người cũ */
function load(): State | null {
  if (state !== undefined) return state;
  const raw = SecureStore.getItem(KEY);
  state = raw ? (JSON.parse(raw) as State) : null;
  return state;
}

function read(): State | null {
  try {
    return load();
  } catch {
    return null;
  }
}

function save(next: State) {
  state = next;
  SecureStore.setItemAsync(KEY, JSON.stringify(next)).catch(() => {});
  subs.forEach((f) => f());
}

function usedBefore(): boolean {
  if (OLD_KEYS.some((k) => SecureStore.getItem(k) !== null)) return true;
  if (OLD_FILES.some((f) => new File(Paths.document, f).exists)) return true;
  const born = new Directory(Paths.document).info().creationTime;
  return !!born && born < SINCE;
}

/** Lần mở app đầu tiên của người mới? Phải biết ngay (đồng bộ) trước khi vẽ màn đầu; không chắc thì trả false */
export function needsWelcome(): boolean {
  try {
    const s = load();
    if (s) return !!s.pending;
    if (!usedBefore()) return true;
    save({ who: "old" });
    return false;
  } catch {
    return false;
  }
}

// Mở app thẳng vào /welcome → hoãn form đồng ý quảng cáo tới khi trả lời xong
let opened = false;
export const openWelcome = () => {
  opened = true;
};
export const welcomeOpened = () => opened;
/** Người mới nhưng vào app qua link: ghi lại ngay, vì mở bài học xong sẽ để lại dấu vết như người cũ */
export const postponeWelcome = () => save({ ...read(), who: "new", pending: true });

/** Trả lời xong hoặc bấm Bỏ qua (không có level) */
export function finishWelcome(level?: string) {
  save({ ...read(), who: "new", pending: false, level });
}

const patch = (p: Partial<State>) => {
  const s = read();
  if (s?.who === "new") save({ ...s, ...p });
};
export const pinFirstLesson = (lessonId: number) => patch({ lessonId });
export const closeFirstLesson = () => {
  if (!read()?.cardDone) patch({ cardDone: true });
};

const subscribe = (f: () => void) => {
  subs.add(f);
  return () => {
    subs.delete(f);
  };
};
/** null khi chưa trả lời / người cũ */
export function useNewcomer(): State | null {
  const s = useSyncExternalStore(subscribe, read);
  return s?.who === "new" ? s : null;
}
