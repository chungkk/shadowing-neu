import { dbConn } from "./db";

/**
 * Trạng thái hộp thư thông báo theo tài khoản (dùng chung web + app):
 * có dòng = đã thấy (mở chuông thì tắt số đỏ), read = 1 khi đã mở đọc / đánh dấu đã đọc, deleted = 1 khi đã xoá khỏi hộp thư.
 */
const db = dbConn;

export type NoticeState = { seen: string[]; read: string[]; deleted: string[] };
export type NoticePatch = Partial<NoticeState> & { restored?: string[] };

export function getNoticeState(userId: number): NoticeState {
  const rows = db().prepare("SELECT notice_id, read, deleted FROM notice_state WHERE user_id = ?").all(userId) as {
    notice_id: string;
    read: number;
    deleted: number;
  }[];
  return {
    seen: rows.map((r) => r.notice_id),
    read: rows.filter((r) => r.read).map((r) => r.notice_id),
    deleted: rows.filter((r) => r.deleted).map((r) => r.notice_id),
  };
}

/** Đã thấy / đã đọc chỉ ghi thêm, không bỏ. Đã đọc hay đã xoá thì cũng là đã thấy. restored: hoàn tác xoá. */
export function markNotices(userId: number, { seen = [], read = [], deleted = [], restored = [] }: NoticePatch): NoticeState {
  const d = db();
  const now = Date.now();
  const seenStmt = d.prepare("INSERT OR IGNORE INTO notice_state (user_id, notice_id, read, at) VALUES (?, ?, 0, ?)");
  const readStmt = d.prepare(
    "INSERT INTO notice_state (user_id, notice_id, read, at) VALUES (?, ?, 1, ?) ON CONFLICT (user_id, notice_id) DO UPDATE SET read = 1, at = excluded.at",
  );
  const deleteStmt = d.prepare(
    "INSERT INTO notice_state (user_id, notice_id, deleted, at) VALUES (?, ?, 1, ?) ON CONFLICT (user_id, notice_id) DO UPDATE SET deleted = 1, at = excluded.at",
  );
  const restoreStmt = d.prepare("UPDATE notice_state SET deleted = 0, at = ? WHERE user_id = ? AND notice_id = ?");
  d.exec("BEGIN");
  try {
    for (const id of seen) seenStmt.run(userId, id, now);
    for (const id of read) readStmt.run(userId, id, now);
    for (const id of deleted) deleteStmt.run(userId, id, now);
    for (const id of restored) restoreStmt.run(now, userId, id);
    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
  return getNoticeState(userId);
}
