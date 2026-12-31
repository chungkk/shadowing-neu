import { File, Paths } from "expo-file-system";
import { API_URL, type LessonSummary, type ProgressSummary } from "./api";

/**
 * Danh sách bài + tiến độ của lần tải gần nhất, giữ trên máy: mở app là thấy ngay thư viện đầy đủ trong lúc tải bản mới.
 * Chỉ một tài khoản (hoặc khách) gần nhất; nằm trong thư mục cache nên máy đầy thì iOS được phép xoá.
 */
export type SavedLibrary = { user: number | null; lessons: LessonSummary[]; own: LessonSummary[]; progress: ProgressSummary[] | null };

const FILE = new File(Paths.cache, "library.json");
let memo: SavedLibrary | null | undefined; // undefined = chưa đọc file

export function readSavedLibrary(user: number | null): SavedLibrary | null {
  if (memo === undefined) {
    memo = null;
    try {
      if (FILE.exists) {
        const d = JSON.parse(FILE.textSync()) as SavedLibrary & { server?: string };
        if (d.server === API_URL && Array.isArray(d.lessons) && Array.isArray(d.own)) memo = d;
      }
    } catch {
      // File hỏng → coi như chưa có
    }
  }
  return memo && memo.user === user ? memo : null;
}

export function saveLibrary({ user, lessons, own, progress }: SavedLibrary) {
  memo = { user, lessons, own, progress };
  try {
    FILE.writeSync(JSON.stringify({ ...memo, server: API_URL }));
  } catch {
    // Không ghi được → lần mở sau chờ tải như thường
  }
}

/** Đăng xuất / xoá tài khoản */
export function clearSavedLibrary() {
  memo = null;
  try {
    if (FILE.exists) FILE.delete();
  } catch {}
}
