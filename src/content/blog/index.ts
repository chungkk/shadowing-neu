import { DAS_IST_MIR_WURST } from "./das-ist-mir-wurst";
import { DOCH } from "./doch-nghia-la-gi";
import { KENNEN_WISSEN } from "./phan-biet-kennen-va-wissen";
import type { BlogPost } from "./types";

/**
 * Bài có sẵn trong mã nguồn. Bài viết hoặc sửa ở /admin/blog nằm trong bảng blog_posts và thay bài cùng địa chỉ ở đây (lib/blog.ts).
 * Thêm bài: tạo file cạnh đây rồi ghi vào danh sách. Menu, sitemap, ảnh chia sẻ và trang chủ tự nhận bài mới.
 */
export const BLOG_POSTS: BlogPost[] = [DOCH, KENNEN_WISSEN, DAS_IST_MIR_WURST];
