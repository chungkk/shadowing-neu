import { BITTE } from "./bitte-nghia-la-gi";
import { CAM_ON } from "./cam-on-tieng-duc";
import { NAM_MOI } from "./chuc-mung-nam-moi";
import { DAS_IST_MIR_WURST } from "./das-ist-mir-wurst";
import { DOCH } from "./doch-nghia-la-gi";
import { DU_SIE } from "./du-va-sie";
import { KENNEN_WISSEN } from "./phan-biet-kennen-va-wissen";
import { SEIT_VOR } from "./phan-biet-seit-va-vor";
import { SICH_FREUEN } from "./sich-freuen-auf-uber";
import { DOC_GIO } from "./cach-doc-gio-tieng-duc";
import { SINH_NHAT } from "./chuc-mung-sinh-nhat";
import { EIGENTLICH } from "./eigentlich-nghia-la-gi";
import { VIEL_VIELE } from "./phan-biet-viel-va-viele";
import { TAM_BIET } from "./tam-biet-tieng-duc";
import { WEIL_DENN } from "./weil-va-denn";
import { XIN_CHAO } from "./xin-chao-tieng-duc";
import { XIN_LOI } from "./xin-loi-tieng-duc";
import { BESCHEID } from "./bescheid-sagen-la-gi";
import { CUM_NEHMEN } from "./cum-tu-voi-nehmen";
import { ENTSCHEIDUNG } from "./entscheidung-treffen";
import { IN_FRAGE } from "./in-frage-kommen-la-gi";
import { KEINE_AHNUNG } from "./keine-ahnung-nghia-la-gi";
import { NOMEN_VERB } from "./nomen-verb-verbindungen";
import { ZUR_VERFUEGUNG } from "./zur-verfuegung-stehen-stellen";
import { MITGEHEN_LASSEN } from "./mitgehen-lassen-la-gi";
import type { BlogPost } from "./types";

/**
 * Bài có sẵn trong mã nguồn. Bài viết hoặc sửa ở /admin/blog nằm trong bảng blog_posts và thay bài cùng địa chỉ ở đây (lib/blog.ts).
 * Hẹn ngày: published là ngày tương lai thì bài tự hiện từ 0 giờ hôm đó (giờ Đức). Bài chỉ link sang bài đăng trước hoặc cùng ngày.
 * Thêm bài: tạo file cạnh đây rồi ghi vào danh sách. Menu, sitemap, ảnh chia sẻ và trang chủ tự nhận bài mới.
 */
export const BLOG_POSTS: BlogPost[] = [
  DOCH,
  KENNEN_WISSEN,
  DAS_IST_MIR_WURST,
  // Hẹn ngày, 2 bài mỗi ngày — kế hoạch cả tháng: docs/lich-bai-blog.md
  NAM_MOI, CAM_ON, // 28.12
  MITGEHEN_LASSEN, BITTE, SEIT_VOR, // 29.12 (thêm một bài ngoài lịch)
  DU_SIE, XIN_LOI, // 30.12
  SINH_NHAT, SICH_FREUEN, // 31.12
  XIN_CHAO, VIEL_VIELE, // 1.1
  EIGENTLICH, DOC_GIO, // 2.1
  TAM_BIET, WEIL_DENN, // 3.1
  // Loạt cụm danh từ + động từ, mỗi ngày một bài; bài thứ hai của các ngày này chưa viết
  NOMEN_VERB, // 4.1
  KEINE_AHNUNG, // 5.1
  BESCHEID, // 6.1
  ENTSCHEIDUNG, // 7.1
  IN_FRAGE, // 8.1
  ZUR_VERFUEGUNG, // 9.1
  CUM_NEHMEN, // 10.1
];
