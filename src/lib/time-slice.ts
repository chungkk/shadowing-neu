/**
 * Việc nặng chạy trên luồng chính (dựng chỉ mục tìm câu…) → chia lát ngắn, giữa các lát nhường server trả lời yêu cầu khác.
 * Dùng trong vòng lặp: `if (slice.due()) await slice.rest();`
 */
const SLICE_MS = 8;

/** `restMs` > 0: nghỉ thêm chừng ấy sau mỗi lát (việc nền, không gấp); 0 = chỉ nhường lượt rồi làm tiếp ngay */
export function timeSlicer(restMs = 0) {
  let until = performance.now() + SLICE_MS;
  return {
    due: () => performance.now() >= until,
    rest: async () => {
      await new Promise<void>((r) => (restMs ? setTimeout(r, restMs) : setImmediate(r)));
      until = performance.now() + SLICE_MS;
    },
  };
}
