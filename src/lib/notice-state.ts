import { dbConn } from "./db";

/**
 * Trạng thái hộp thư thông báo theo tài khoản (dùng chung web + app):
 * có dòng = đã thấy (mở chuông thì tắt số đỏ), read = 1 khi đã bấm vào / đánh dấu đã đọc.
 */
const db = dbConn;

export type NoticeState = { seen: string[]; read: string[] };

export function getNoticeState(userId: number): NoticeState {
  const rows = db().prepare("SELECT notice_id, read FROM notice_state WHERE user_id = ?").all(userId) as {
    notice_id: string;
    read: number;
  }[];
  return { seen: rows.map((r) => r.notice_id), read: rows.filter((r) => r.read).map((r) => r.notice_id) };
}

/** Ghi thêm (không bao giờ bỏ) trạng thái đã thấy / đã đọc. Đã đọc thì cũng là đã thấy. */
export function markNotices(userId: number, seen: string[], read: string[]): NoticeState {
  const d = db();
  const now = Date.now();
  const seenStmt = d.prepare("INSERT OR IGNORE INTO notice_state (user_id, notice_id, read, at) VALUES (?, ?, 0, ?)");
  const readStmt = d.prepare(
    "INSERT INTO notice_state (user_id, notice_id, read, at) VALUES (?, ?, 1, ?) ON CONFLICT (user_id, notice_id) DO UPDATE SET read = 1, at = excluded.at",
  );
  d.exec("BEGIN");
  try {
    for (const id of seen) seenStmt.run(userId, id, now);
    for (const id of read) readStmt.run(userId, id, now);
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
  return getNoticeState(userId);
}
