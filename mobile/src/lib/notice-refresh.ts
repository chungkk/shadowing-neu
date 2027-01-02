/** Báo cho chuông tải lại hộp thư ngay (vd. bài riêng vừa làm xong lúc đang đứng ở Thư viện) */
const listeners = new Set<() => void>();

export const refreshNotices = () => listeners.forEach((l) => l());

export function onRefreshNotices(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}
