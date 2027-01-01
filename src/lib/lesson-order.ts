type StudyState = { percent: number; completed: boolean; recency: number };

/**
 * Xếp bài để học tiếp: đang dở (recency nhỏ = mới học hơn → trước) → chưa học → đã học xong. Trong nhóm chưa học / đã xong
 * giữ thứ tự gốc. `completed` = đã xong ít nhất 1 lần: đang học lại dở dang thì vẫn là "đang dở".
 */
export function studyOrder<T>(list: T[], stateOf: (item: T) => StudyState): T[] {
  const doing: { item: T; recency: number }[] = [];
  const fresh: T[] = [];
  const done: T[] = [];
  for (const item of list) {
    const s = stateOf(item);
    if (s.percent > 0 && s.percent < 100) doing.push({ item, recency: s.recency });
    else (s.percent >= 100 || s.completed ? done : fresh).push(item);
  }
  return [...doing.sort((a, b) => a.recency - b.recency).map((x) => x.item), ...fresh, ...done];
}

type LibraryState = { started: boolean; finished: boolean; recency: number; addedAt: number };

/**
 * Thứ tự Thư viện của app: đang học (mới học nhất trước) → chưa học (mới thêm nhất trước) → đã học xong (mới học nhất trước).
 * `started` = đã mở học, kể cả mới chỉ luyện nói nên % còn 0.
 */
export function libraryOrder<T>(list: T[], stateOf: (item: T) => LibraryState): T[] {
  const rows = list.map((item) => {
    const s = stateOf(item);
    return { item, ...s, group: s.finished ? 2 : s.started ? 0 : 1 };
  });
  return rows.sort((a, b) => a.group - b.group || (a.group === 1 ? b.addedAt - a.addedAt : a.recency - b.recency)).map((r) => r.item);
}
