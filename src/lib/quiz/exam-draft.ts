import type { DrivingQ } from "../laixe/rules";

/**
 * Bài thi (lái xe, LiD) đang làm dở, lưu trong trình duyệt: lỡ tải lại trang / đóng tab / rời trang thì vào lại làm tiếp được.
 * Đề ngẫu nhiên do server bốc mới mỗi lần mở → phải lưu cả câu hỏi (kèm thứ tự lựa chọn), không chỉ đáp án.
 * Mỗi tài khoản + loại đề một bản nháp. Lưu thời gian ĐÃ LÀM chứ không lưu giờ bắt đầu: lúc đóng trang đồng hồ dừng.
 */
export type ExamDraft = {
  questions: DrivingQ[];
  picked: Record<string, string[]>;
  idx: number;
  videos: Record<string, { count: number; answering: boolean; replay?: boolean }>;
  elapsedMs: number;
  savedAt: number;
};

const KEEP_MS = 24 * 3600_000;
type Exam = { kind: string; ref: string; minutes: number };
const keyOf = (userId: number, e: Exam) => `exam-draft:u${userId}:${e.kind}:${e.ref}`;

export function readDraft(userId: number, exam: Exam): ExamDraft | null {
  try {
    const d = JSON.parse(localStorage.getItem(keyOf(userId, exam)) ?? "null") as ExamDraft | null;
    if (!d) return null;
    if (Array.isArray(d.questions) && d.questions.length && d.picked && Date.now() - d.savedAt < KEEP_MS && d.elapsedMs < exam.minutes * 60_000) return d;
    clearDraft(userId, exam);
  } catch {}
  return null;
}

export function writeDraft(userId: number, exam: Exam, d: Omit<ExamDraft, "savedAt">) {
  try {
    localStorage.setItem(keyOf(userId, exam), JSON.stringify({ ...d, savedAt: Date.now() }));
  } catch {}
}

export function clearDraft(userId: number, exam: Exam) {
  try {
    localStorage.removeItem(keyOf(userId, exam));
  } catch {}
}
