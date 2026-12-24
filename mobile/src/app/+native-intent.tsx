import { needsWelcome, openWelcome, postponeWelcome } from "@/lib/onboarding";

/**
 * Người mới mở app lần đầu → vào thẳng /welcome, trang chủ không kịp nháy lên. Chỉ đổi khi mở app bình thường (đường dẫn gốc);
 * link chia sẻ bài học, đăng nhập Google… giữ nguyên. Lỗi ở đây làm văng app nên mọi trường hợp lạ đều trả path như cũ.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  try {
    // "/" hoặc "hallovn:///" (createURL("/")), không có host / đường dẫn / tham số
    if (initial && needsWelcome()) {
      if (/^(?:hallovn:)?\/*$/.test(path)) {
        openWelcome();
        return "/welcome";
      }
      postponeWelcome();
    }
  } catch {}
  return path;
}
