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
