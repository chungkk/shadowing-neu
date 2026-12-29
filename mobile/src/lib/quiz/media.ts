import type { ImageSource } from "expo-image";
import { laixeMediaPath } from "@shared/laixe/media";
import { API_URL } from "../api";
import { LAIXE_IMAGES, LID_IMAGES } from "./media-map";

/**
 * Ảnh câu hỏi: dùng bản đóng gói trong app nếu có (scripts/import-quiz-media.mjs);
 * chưa có thì tải URL gốc — expo-image giữ lại trên ổ đĩa, lần sau xem không cần mạng.
 */
export function quizImage(src: string): number | ImageSource {
  const bundled = LAIXE_IMAGES[src] ?? LID_IMAGES[src];
  if (bundled) return bundled;
  return { uri: hallovnMedia(src), cacheKey: src };
}

// Media câu hỏi do chính hallovn.de phục vụ — cùng quy tắc với web (@shared/laixe/media).
// Khoá của ảnh đóng gói (media-map) vẫn là URL gốc nên chỉ đổi lúc tải từ mạng.
export function hallovnMedia(url: string): string {
  const p = laixeMediaPath(url);
  return p.startsWith("/") ? API_URL + p : p;
}
